import { describe, expect, it } from "vitest"
import type { TaskForExecution } from "../src/scheduled-prompts/types"
import {
  appendRun,
  canEvaluate,
  collectPages,
  collectSessionIDs,
  createTaskRunner,
  dispatchTask,
  filterScheduledTasks,
  intervalDueAt,
  listScheduledTaskTags,
  normalizeTask,
  preservedTaskSession,
  recoverTasks,
  runTask,
} from "../src/scheduled-prompts/core"

describe("scheduled-prompt schedule rules", () => {
  it("accepts interval bounds and rejects values outside them", () => {
    expect(normalizeTask({ title: "x", prompt: "p", serverID: "local", targetSessionID: "s", schedule: { type: "interval", minutes: 1 } }).schedule)
      .toEqual({ type: "interval", minutes: 1 })
    expect(normalizeTask({ title: "x", prompt: "p", serverID: "local", targetSessionID: "s", schedule: { type: "interval", minutes: 43_200 } }).schedule)
      .toEqual({ type: "interval", minutes: 43_200 })
    for (const minutes of [0, 43_201, 1.5]) {
      expect(() => normalizeTask({ title: "x", prompt: "p", serverID: "local", targetSessionID: "s", schedule: { type: "interval", minutes } }))
        .toThrow(/interval/)
    }
  })

  it("validates required fields, policies and normalizes new task defaults", () => {
  const base = { title: " task ", prompt: " continue ", serverID: "local", targetSessionID: "s", schedule: { type: "interval" as const, minutes: 5 } }
    expect(normalizeTask(base, 1_000)).toMatchObject({
      title: "task", prompt: "continue", status: "active", destination: "target",
      busyPolicy: "queue", nextDueAt: 301_000,
    })
    expect(() => normalizeTask({ ...base, title: "" })).toThrow(/title/)
    expect(() => normalizeTask({ ...base, prompt: "" })).toThrow(/prompt/)
    expect(() => normalizeTask({ ...base, targetSessionID: "" })).toThrow(/target session/)
    expect(() => normalizeTask({ ...base, destination: "elsewhere" })).toThrow(/destination/)
    expect(() => normalizeTask({ ...base, busyPolicy: "maybe" })).toThrow(/busy policy/)
    expect(normalizeTask({ ...base, destination: "new", busyPolicy: "idle-only", status: "done" }))
      .toMatchObject({ destination: "new", busyPolicy: "idle-only", status: "done" })
  })

  it("rejects an unsupported stored status instead of restoring it as active", () => {
    expect(() => normalizeTask({
      title: "future", prompt: "p", serverID: "local", targetSessionID: "s",
      schedule: { type: "interval", minutes: 5 }, status: "future",
    }, 1_000, "restore")).toThrow(/status/)
  })

  it("validates one-time instants and uses them as the due time", () => {
    const task = normalizeTask({
      title: "once", prompt: "p", serverID: "local", targetSessionID: "s",
      schedule: { type: "once", at: "2026-12-09T12:00:00.000Z" },
    }, 0)
    expect(task.schedule).toEqual({ type: "once", at: Date.parse("2026-12-09T12:00:00.000Z") })
    expect(task.nextDueAt).toBe((task.schedule as { type: "once"; at: number }).at)
    expect(() => normalizeTask({
      title: "late", prompt: "p", serverID: "local", targetSessionID: "s",
      schedule: { type: "once", at: "2026-12-09T11:00:00.000Z" },
    }, Date.parse("2026-12-09T12:00:00.000Z"))).toThrow(/schedule/)
  })

  it("calculates the next interval strictly after now", () => {
    expect(intervalDueAt(0, 300_000, 950_000)).toBe(1_200_000)
    expect(intervalDueAt(500, 300, 400)).toBe(500)
    expect(() => intervalDueAt(0, 0, 1)).toThrow(/interval/)
  })

  it("recovers missed one-time and interval runs while leaving paused tasks alone", () => {
    const tasks = [
      { id: "once", status: "active", schedule: { type: "once" }, nextDueAt: 100, history: [] },
      { id: "repeat", status: "active", schedule: { type: "interval", minutes: 5 }, nextDueAt: 100, history: [] },
      { id: "paused", status: "paused", schedule: { type: "once" }, nextDueAt: 100, history: [] },
    ]
    expect(recoverTasks(tasks, 950_000)).toBe(tasks)
    expect(tasks[0]).toMatchObject({ status: "done", history: [{ reason: "missed-while-offline" }] })
    expect(tasks[1]).toMatchObject({ status: "active", nextDueAt: 1_200_100 })
    expect(tasks[2]).toMatchObject({ status: "paused", nextDueAt: 100 })
  })

  it("does not run paused tasks and marks one-time attempts done", async () => {
    const paused = { id: "paused", status: "paused", schedule: { type: "interval", minutes: 5 }, nextDueAt: 0 }
    const once = { id: "once", status: "active", schedule: { type: "once" }, nextDueAt: 0 }
    let calls = 0
    const runner = createTaskRunner({
      read: () => [paused, once], write: () => {},
      execute: async () => { calls++; return { status: "skipped" } }, notify: () => {},
    })
    await runner.tick(1)
    expect(calls).toBe(1)
    expect(paused.status).toBe("paused")
    expect(once.status).toBe("done")
  })

  it("releases due tasks and restores their schedule when the initial tick write fails", async () => {
    const task = { id: "retry", status: "active", schedule: { type: "interval", minutes: 5 }, nextDueAt: 100 }
    let failNextWrite = true
    let calls = 0
    const runner = createTaskRunner({
      read: () => [task],
      write: () => {
        if (failNextWrite) {
          failNextWrite = false
          throw new Error("storage unavailable")
        }
      },
      execute: async () => { calls++; return { status: "queued" } },
      notify: () => {},
    })

    await expect(runner.tick(200)).rejects.toThrow("storage unavailable")
    expect(runner.isBusy()).toBe(false)
    expect(task.nextDueAt).toBe(100)
    expect(calls).toBe(0)

    await runner.tick(200)
    expect(calls).toBe(1)
    expect(task.nextDueAt).toBe(300_100)
  })

  it("prevents overlapping ticks from executing a due task twice", async () => {
    const task = { id: "t", status: "active", schedule: { type: "interval", minutes: 5 }, nextDueAt: 100 }
    let calls = 0
    let release: (() => void) | undefined
    const runner = createTaskRunner({
      read: () => [task], write: () => {},
      execute: async () => { calls++; await new Promise<void>((resolve) => { release = resolve }); return { status: "queued" } },
      notify: () => {},
    })
    const first = runner.tick(200)
    await Promise.resolve()
    await runner.tick(200)
    release?.()
    await first
    expect(calls).toBe(1)
    expect(task.nextDueAt).toBe(300_100)
  })
})

describe("scheduled-prompt tags and filters", () => {
  const base = {
    id: "task",
    title: "Daily report",
    prompt: "Summarize invoices for the finance team",
    serverID: "local",
    targetSessionID: "s",
    schedule: { type: "interval" as const, minutes: 5 },
    status: "active" as const,
    nextDueAt: 10_000,
    history: [],
  }

  it("defaults absent or malformed stored tags to an empty array without rejecting a task", () => {
    expect(normalizeTask(base, 1_000, "restore")).toMatchObject({ tags: [], status: "active" })
    expect(normalizeTask({ ...base, tags: "not-an-array" }, 1_000, "restore"))
      .toMatchObject({ tags: [], status: "active" })
    expect(normalizeTask({ ...base, tags: ["finance", 42] }, 1_000, "restore"))
      .toMatchObject({ tags: [], status: "active" })
  })

  it("normalizes valid tags and filters by title or prompt plus one exact tag", () => {
    const report = normalizeTask({ ...base, tags: [" Finance ", "finance", "Ops"] }, 1_000, "restore")
    const followUp = normalizeTask({
      ...base, id: "follow-up", title: "Follow up", prompt: "Email the project owner",
      tags: ["Ops"],
    }, 1_000, "restore")
    const tasks = [report, followUp]

    expect(report.tags).toEqual(["Finance", "Ops"])
    expect(filterScheduledTasks(tasks, "DAILY")).toEqual([report])
    expect(filterScheduledTasks(tasks, "PROJECT OWNER")).toEqual([followUp])
    expect(filterScheduledTasks(tasks, "", "finance")).toEqual([report])
    expect(filterScheduledTasks(tasks, "invoice", "ops")).toEqual([report])
    expect(filterScheduledTasks(tasks, "", "fin")).toEqual([])
    expect(filterScheduledTasks(tasks, "", "")).toEqual(tasks)
    expect(listScheduledTaskTags(tasks)).toEqual(["Finance", "Ops"])
  })
})

describe("scheduled-prompt dispatch and eligibility", () => {
  it("requires explicit verified idle activity", () => {
    expect(canEvaluate({ active: true, background: [], pending: false, activityVerified: true })).toBe(false)
    expect(canEvaluate({ active: false, background: ["shell"], pending: false, activityVerified: true })).toBe(false)
    expect(canEvaluate({ active: false, background: [], pending: true, activityVerified: true })).toBe(false)
    expect(canEvaluate({ active: false, background: [], pending: false, activityVerified: true })).toBe(true)
    expect(canEvaluate({ active: false, background: [], pending: false })).toBe(false)
    expect(canEvaluate({ active: false, pending: false, activityVerified: true })).toBe(false)
  })

  it("queues busy work or skips idle-only work, and fails closed on unverifiable activity", async () => {
    const observed: string[] = []
    const task = { id: "queue", serverID: "local", targetSessionID: "s", prompt: "hello", history: [] as import("../src/scheduled-prompts/types").RunRecord[] }
    const busyDeps = {
      inspect: async () => ({ active: true, background: [], pending: false, activityVerified: true }),
      send: async (_task: TaskForExecution, _message: string, options: { delivery: string }) => {
        observed.push(options.delivery)
        return { sessionID: "s" }
      },
      persist: async () => {},
    }
    expect(await runTask(task, busyDeps, { busyPolicy: "queue" })).toMatchObject({ status: "queued" })
    expect(await runTask(task, busyDeps, { busyPolicy: "idle-only" })).toMatchObject({ status: "skipped-busy" })
    const failed = await runTask(task, {
      ...busyDeps, inspect: async () => ({ active: false, background: [], pending: false }),
    })
    expect(failed).toMatchObject({ status: "failed", reason: "activity-unverifiable" })
    expect(observed).toEqual(["queue"])
  })

  it("records accepted dispatch as queued and fails before sending when target is unavailable", async () => {
    const task = { id: "t", serverID: "local", targetSessionID: "target", prompt: "prompt", history: [] }
    const deps = {
      inspect: async () => ({ active: false, background: [], pending: false, activityVerified: true }),
      send: async () => ({ sessionID: "child" }), persist: async () => {},
    }
    expect(await runTask(task, deps)).toMatchObject({ status: "queued", sessionID: "child" })
    expect(task.history.at(-1)).toMatchObject({ status: "queued", sessionID: "child" })
    let sends = 0
    expect(await runTask(task, {
      ...deps, validateTarget: async () => false, send: async () => { sends++; return {} },
    })).toMatchObject({ status: "failed", reason: "session-unavailable" })
    expect(sends).toBe(0)
  })

  it("dispatches to target, reuses a persistent child, or forks a new child", async () => {
    const calls: unknown[][] = []
    let child = 0
    const api = { session: {
      fork: async ({ sessionID }: { sessionID: string }) => { calls.push(["fork", sessionID]); return { id: `child-${++child}` } },
      prompt: async (input: { sessionID: string; text: string; delivery: string }) => {
        calls.push(["prompt", input.sessionID, input.text, input.delivery])
        return { id: "inbox" }
      },
    } }
    const task: { targetSessionID: string; taskSessionID?: string } = { targetSessionID: "selected" }
    await dispatchTask(api, task, "message", { destination: "target", delivery: "steer" })
    expect(calls.splice(0)).toEqual([["prompt", "selected", "message", "steer"]])
    await dispatchTask(api, task, "message", { destination: "task", delivery: "queue" })
    expect(calls.splice(0)).toEqual([["fork", "selected"], ["prompt", "child-1", "message", "queue"]])
    await dispatchTask(api, task, "message", { destination: "task", delivery: "steer" })
    expect(calls.splice(0)).toEqual([["prompt", "child-1", "message", "steer"]])
    await dispatchTask(api, task, "message", { destination: "new", delivery: "steer" })
    expect(calls.splice(0)).toEqual([["fork", "selected"], ["prompt", "child-2", "message", "steer"]])
  })

  it("preserves persistent child only for the same endpoint and target session", () => {
    const existing = { serverID: "server-a", targetSessionID: "old", taskSessionID: "child" }
    expect(preservedTaskSession(existing, "server-a", "old")).toBe("child")
    expect(preservedTaskSession(existing, "server-a", "new")).toBeUndefined()
    expect(preservedTaskSession(existing, "server-b", "old")).toBeUndefined()
    expect(preservedTaskSession(undefined, "server-a", "new")).toBeUndefined()
  })

  it("stores bounded run metadata without prompt or transcript content", () => {
    const task = { history: [] as import("../src/scheduled-prompts/types").RunRecord[] }
    for (let index = 0; index < 101; index++) {
      appendRun(task, { at: index, status: "skipped", reason: "no-response", responseID: `r${index}`, transcript: "PRIVATE", prompt: "PRIVATE PROMPT" })
    }
    expect(task.history).toHaveLength(100)
    expect(task.history[0]).toMatchObject({ responseID: "r1" })
    expect(JSON.stringify(task.history)).not.toContain("PRIVATE")
    expect(JSON.stringify(task.history)).not.toContain("PRIVATE PROMPT")
  })

  it("traverses descendants cycle-safely and enforces the traversal limit", async () => {
    const tree: Record<string, { id: string }[]> = {
      root: [{ id: "child" }], child: [{ id: "grandchild" }, { id: "root" }], grandchild: [],
    }
    expect(await collectSessionIDs("root", async (id) => tree[id] ?? []))
      .toEqual(["root", "child", "grandchild"])
    await expect(collectSessionIDs("root", async () => [{ id: "child" }], 1)).rejects.toThrow(/too many/)
  })

  it("collects paginated results and fails instead of truncating at the page limit", async () => {
    const requests: (string | undefined)[] = []
    const result = await collectPages(async (cursor) => {
      requests.push(cursor)
      return cursor ? { data: [{ id: "two" }], cursor: {} } : { data: [{ id: "one" }], cursor: { next: "page-2" } }
    })
    expect(result).toEqual([{ id: "one" }, { id: "two" }])
    expect(requests).toEqual([undefined, "page-2"])
    await expect(collectPages(async () => ({ data: [], cursor: { next: "more" } }), 2)).rejects.toThrow(/page limit/)
  })

  it("fails closed when pagination metadata is malformed", async () => {
    await expect(collectPages(async () => ({
      data: [],
      cursor: { next: 42 },
    }))).rejects.toThrow(/cursor/)
  })
})
