import { promises as nodeFs } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { describe, expect, it, vi } from "vitest"
import { Schema } from "effect"
import { ScheduledTaskSchema, ScheduledTasksStorageSchema } from "../src/scheduled-prompts/contract"
import type { ScheduledTask } from "../src/scheduled-prompts/types"
import { normalizeTask } from "../src/scheduled-prompts/core"
import {
  createLazyScheduledPromptLibrary,
  createScheduledPromptsMain,
  loadScheduledPromptLibrary,
  resolveServerClient,
  scheduledTaskStorage,
  type ScheduledPromptLibrary,
} from "../src/scheduled-prompts/main"
import { createPromptStore } from "../src/reusable-prompts/store"
import { reusablePromptsDirectory } from "../src/reusable-prompts/main"

describe("scheduled prompt main lifecycle", () => {
  const editorInput = {
    title: "Test", prompt: "Synthetic", serverID: "server", targetSessionID: "target",
    schedule: { type: "interval", minutes: 1 }, destination: "target", busyPolicy: "idle-only",
  }
  const createEditorService = (storage: { value: ScheduledTask[]; set(tasks: ScheduledTask[]): void }) =>
    createScheduledPromptsMain({
      storage,
      endpoints: new Map([["server", { session: { get: async () => ({ id: "target" }) } }]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })

  it("retries failed saved-prompt library initialization and coalesces concurrent reads", async () => {
    let rejectFirst!: (reason?: unknown) => void
    const firstLoad = new Promise<ScheduledPromptLibrary>((_resolve, reject) => {
      rejectFirst = reject
    })
    const prompts: ScheduledPromptLibrary = {
      list: async () => ({ prompts: [] }),
      create: async (draft) => ({
        id: "prompt-1",
        ...draft,
        tags: [...draft.tags],
        useHistory: [],
        revision: "sha256:r1",
      }),
    }
    const loadLibrary = vi.fn<() => Promise<ScheduledPromptLibrary>>()
      .mockImplementationOnce(() => firstLoad)
      .mockResolvedValueOnce(prompts)
    const library = createLazyScheduledPromptLibrary(loadLibrary)
    const initializationError = Object.assign(new Error("temporary initialization failure"), { code: "EACCES" })

    const firstRead = library.list()
    const overlappingRead = library.list()
    expect(loadLibrary).toHaveBeenCalledTimes(1)

    rejectFirst(initializationError)
    await expect(firstRead).rejects.toBe(initializationError)
    await expect(overlappingRead).rejects.toBe(initializationError)
    await expect(library.list()).resolves.toEqual({ prompts: [] })
    expect(loadLibrary).toHaveBeenCalledTimes(2)
  })

  it("lists a real saved prompt from the shared userData store through the scheduled service", async () => {
    const userData = await nodeFs.mkdtemp(path.join(tmpdir(), "scheduled-prompts-library-"))
    try {
      const reusableLibrary = createPromptStore({
        root: reusablePromptsDirectory(userData),
        boundary: userData,
      })
      const saved = await reusableLibrary.create({
        title: "Desktop validation prompt",
        tags: ["Ops"],
        body: "Hello {{name}}",
      })
      const promptLibrary = createLazyScheduledPromptLibrary(() => loadScheduledPromptLibrary(undefined, async () => ({
        app: { getPath: () => userData },
        createPromptStore,
        reusablePromptsDirectory,
      })))
      const service = createScheduledPromptsMain({
        storage: { value: [], set: () => {} },
        endpoints: new Map(),
        timers: { setInterval: () => 1, clearInterval: () => {} },
        now: () => 8_000,
        promptLibrary,
      })

      await expect(service.savedPrompts()).resolves.toEqual([
        {
          id: saved.id,
          title: saved.title,
          tags: saved.tags,
          variables: ["name"],
          revision: saved.revision,
        },
      ])
      service.dispose()
    } finally {
      await nodeFs.rm(userData, { recursive: true, force: true })
    }
  })

  it("logs only a safe error code and preserves saved-prompt library initialization failures", async () => {
    const log = { write: vi.fn() }
    const error = Object.assign(new Error("failed at C:\\Users\\private\\prompts"), { code: "EACCES" })

    await expect(loadScheduledPromptLibrary(log, async () => {
      throw error
    })).rejects.toBe(error)

    expect(log.write).toHaveBeenCalledWith(
      "warn",
      "scheduled prompt library initialization failed",
      { code: "EACCES" },
    )
    expect(JSON.stringify(log.write.mock.calls)).not.toContain("private")
  })

  it("logs a safe error code when the saved-prompt store cannot list files", async () => {
    const log = { write: vi.fn() }
    const error = Object.assign(new Error("failed reading C:\\Users\\private\\prompts"), { code: "read-failed" })
    const library = await loadScheduledPromptLibrary(log, async () => ({
      app: { getPath: () => "C:\\Users\\private\\userData" },
      createPromptStore: () => ({
        list: async () => { throw error },
        create: async (draft) => ({
          id: "prompt-1",
          title: draft.title,
          tags: [...draft.tags],
          body: draft.body,
          useHistory: [],
          revision: "sha256:r1",
        }),
      }),
      reusablePromptsDirectory: () => "C:\\Users\\private\\prompts",
    }))

    await expect(library.list()).rejects.toBe(error)
    expect(log.write).toHaveBeenCalledWith(
      "warn",
      "scheduled prompt library listing failed",
      { code: "read-failed" },
    )
    expect(JSON.stringify(log.write.mock.calls)).not.toContain("private")
  })

  it("keeps completed, missed, paused and recurring records across plugin reloads without replay", async () => {
    const once = normalizeTask({ ...editorInput, id: "missed", schedule: { type: "once", at: 2_000 } }, 1_000)
    const done = { ...once, id: "done", status: "done" as const, history: [{ at: 2_000, status: "completed", reason: "ok" }] }
    const paused = { ...once, id: "paused", status: "paused" as const }
    const recurring = normalizeTask({ ...editorInput, id: "interval", nextDueAt: 5_000 }, 1_000)
    const storage = {
      value: [once, done, paused, recurring],
      set(tasks: ScheduledTask[]) { this.value = structuredClone(tasks) },
    }
    for (let reload = 0; reload < 2; reload++) {
      const service = createEditorService(storage)
      await service.tick(8_000)
      expect(service.list()).toEqual([
        expect.objectContaining({ id: "missed", status: "done", history: [expect.objectContaining({ reason: "missed-while-offline" })] }),
        done, paused, { ...recurring, nextDueAt: 65_000 },
      ])
      await expect(service.add({ ...editorInput, schedule: once.schedule })).rejects.toThrow("schedule")
      service.dispose()
    }
  })

  it("does not overwrite an empty or incompatible store on startup, or drop unknown records on the next save", async () => {
    const unknown = { id: "unsupported", schedule: { type: "future" } }
    const store = { value: { tasks: [unknown] }, set: vi.fn() }
    const service = createEditorService(scheduledTaskStorage(store))
    expect(service.list()).toEqual([])
    expect(store.set).not.toHaveBeenCalled()
    const created = await service.add(editorInput)
    expect(store.set).toHaveBeenCalledWith({ tasks: [created, unknown] })
    service.dispose()
  })

  it("excludes an unsupported task status from execution and preserves its raw record on save", async () => {
    const future = {
      id: "future-status", title: "Future status", prompt: "Synthetic", serverID: "server", targetSessionID: "target",
      schedule: { type: "once", at: 1_000 }, status: "future", nextDueAt: 1_000,
      destination: "target", busyPolicy: "queue", history: [],
    }
    const store = {
      value: { tasks: [future] as readonly unknown[] },
      set(value: { tasks: unknown[] }) { this.value = value },
    }
    const write = vi.spyOn(store, "set")
    const service = createEditorService(scheduledTaskStorage(store))
    expect(service.list()).toEqual([])
    await service.tick(8_000)
    expect(write).not.toHaveBeenCalled()

    const created = await service.add(editorInput)
    expect(store.value.tasks).toEqual([created, future])
    service.dispose()
  })

  it("round-trips creation and edits without a child chat through the Desktop JSON codec", async () => {
    const codec = Schema.toCodecJson(ScheduledTasksStorageSchema)
    const storage = {
      value: { tasks: [] as readonly unknown[] },
      set(value: { tasks: unknown[] }) {
        const json = Schema.encodeSync(codec)(value)
        this.value = Schema.decodeUnknownSync(codec)(json)
      },
    }
    const service = createEditorService(scheduledTaskStorage(storage))
    const { id } = await service.add(editorInput)
    await service.update({ ...editorInput, id, prompt: "Edited" })
    service.dispose()
    const reopened = createEditorService(scheduledTaskStorage(storage))
    expect(reopened.list()).toEqual([expect.objectContaining({ ...editorInput, id, prompt: "Edited", nextDueAt: 68_000 })])
    reopened.dispose()
  })

  it("keeps legacy and malformed-tag tasks schedulable and persists tags on add and update", async () => {
    const legacy = {
      id: "legacy", title: "Legacy", prompt: "hello", serverID: "server", targetSessionID: "target",
      destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 5 },
      status: "active", nextDueAt: 9_000, history: [],
    }
    const malformed = { ...legacy, id: "malformed", tags: "not-an-array" }
    const storage = {
      value: { tasks: [legacy, malformed] as unknown[] },
      set(value: { tasks: unknown[] }) { this.value = value },
    }
    const sent: string[] = []
    const client = {
      session: {
        get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
        active: async () => ({}),
        list: async () => ({ data: [], cursor: {} }),
        inbox: { list: async () => [] },
        prompt: async ({ sessionID }: { sessionID: string }) => { sent.push(sessionID); return {} },
      },
    }
    const service = createScheduledPromptsMain({
      storage: scheduledTaskStorage(storage),
      endpoints: new Map([["server", client]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })

    expect(service.list()).toMatchObject([
      { id: "legacy", tags: [], status: "active" },
      { id: "malformed", tags: [], status: "active" },
    ])
    await service.tick(9_000)
    expect(sent).toEqual(["target", "target"])
    expect(service.list()).toHaveLength(2)

    const added = await service.add({ ...editorInput, tags: [" Planning ", "review"] })
    expect(added.tags).toEqual(["Planning", "review"])
    await service.update({ ...editorInput, id: added.id, tags: ["Next"] })
    expect(service.list().find((task) => task.id === added.id)?.tags).toEqual(["Next"])

    const taskCodec = Schema.toCodecJson(ScheduledTaskSchema)
    expect(Schema.decodeUnknownSync(taskCodec)(legacy)).toMatchObject(legacy)
    expect(storage.value.tasks).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: added.id, tags: ["Next"] }),
    ]))
    service.dispose()
  })

  it("does not schedule a failed creation or replace a saved task after a failed edit", async () => {
    const storage = { value: [], set: vi.fn() }
    const service = createEditorService(storage)
    const rejectWrite = () => { throw new Error("write failed") }
    storage.set.mockImplementationOnce(rejectWrite)
    await expect(service.add(editorInput)).rejects.toThrow("write failed")
    expect(service.list()).toEqual([])
    const saved = await service.add(editorInput)
    storage.set.mockImplementationOnce(rejectWrite)
    await expect(service.update({ ...editorInput, id: saved.id, title: "Unsaved" })).rejects.toThrow("write failed")
    expect(service.list()).toEqual([saved])
    service.dispose()
  })

  const runIdleOnlyTask = async (options: {
    running?: Record<string, unknown>
    children?: Record<string, string[]>
    inboxes?: Record<string, unknown[]>
    formSession?: string
    permissionSession?: string
    laterPageActivity?: "form" | "permission" | "inbox" | "running"
    malformedPagination?: "array" | "missing-cursor"
    malformedSession?: boolean
    failCheck?: boolean
  } = {}) => {
    const storage = { value: [] as any[], set(next: any[]) { this.value = next } }
    const sent: string[] = []
    const client = {
      permission: { list: async ({ sessionID }: { sessionID: string }) => {
        if (options.failCheck) throw new Error("unavailable")
        return sessionID === options.permissionSession || (options.laterPageActivity === "permission" && sessionID === "descendant") ? [{}] : []
      } },
      session: {
        form: { list: async ({ sessionID }: { sessionID: string }) =>
          sessionID === options.formSession || (options.laterPageActivity === "form" && sessionID === "descendant") ? [{}] : [] },
        get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
        active: async () => options.running ?? (options.laterPageActivity === "running" ? { descendant: { type: "running" } } : {}),
        list: async ({ parentID, cursor }: { parentID?: string; cursor?: string } = {}) => {
          if (options.malformedSession && parentID === "target") return { data: [{}], cursor: {} }
          if (options.malformedPagination === "array" && parentID === "target") return []
          if (options.malformedPagination === "missing-cursor" && parentID === "target") return { data: [] }
          if (options.laterPageActivity && parentID === "target") {
            if (!cursor) return { data: [], cursor: { next: "later" } }
            if (cursor === "later") return { data: [{ id: "descendant" }], cursor: { next: null } }
          }
          return {
            data: (options.children?.[parentID ?? ""] ?? []).map((id) => ({ id })),
            cursor: {},
          }
        },
        inbox: { list: async ({ sessionID }: { sessionID: string }) =>
          options.laterPageActivity === "inbox" && sessionID === "descendant"
            ? [{ delivery: "queue" }]
            : options.inboxes?.[sessionID] ?? [] },
        fork: async () => ({ id: "child" }),
        prompt: async ({ sessionID }: { sessionID: string }) => { sent.push(sessionID); return {} },
        message: { list: async () => [] },
      },
    }
    const provider = createScheduledPromptsMain({
      storage,
      endpoints: new Map([["selected-server", client]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })
    await provider.add({
      id: "idle-task", title: "Idle task", prompt: "hello", serverID: "selected-server",
      targetSessionID: "target", schedule: { type: "interval", minutes: 60 },
      nextDueAt: 7_000, status: "active", destination: "target", busyPolicy: "idle-only", history: [],
    })
    await provider.tick(8_000)
    const task = provider.list()[0]
    provider.dispose()
    return { sent, task }
  }

  it("sends idle-only tasks when every session on the selected endpoint is idle", async () => {
    const { sent, task } = await runIdleOnlyTask()
    expect(sent).toEqual(["target"])
    expect(task.history.at(-1)).toMatchObject({ status: "queued" })
  })

  it.each([
    { formSession: "target" },
    { permissionSession: "descendant" },
    { inboxes: { target: [{ delivery: "steer" }] } },
  ])("skips direct idle-only delivery when input or a message is pending: %o", async (options) => {
    const { sent, task } = await runIdleOnlyTask({ ...options, children: { target: ["descendant"] } })
    expect(sent).toEqual([])
    expect(task.history.at(-1)?.status).toBe("skipped")
  })

  it.each(["form", "permission", "inbox", "running"] as const)(
    "does not send idle-only work when a descendant with %s activity is on a later page",
    async (laterPageActivity) => {
      const { sent, task } = await runIdleOnlyTask({ laterPageActivity })
      expect(sent).toEqual([])
      expect(task.history.at(-1)).toMatchObject({ status: "skipped", reason: "session-not-idle" })
    },
  )

  it("fails closed when a paginated session response omits its cursor metadata", async () => {
    const { sent, task } = await runIdleOnlyTask({ malformedPagination: "missing-cursor" })
    expect(sent).toEqual([])
    expect(task.history.at(-1)?.status).toBe("failed")
  })

  it("fails closed when a session endpoint returns a page without pagination metadata", async () => {
    const { sent, task } = await runIdleOnlyTask({ malformedPagination: "array" })
    expect(sent).toEqual([])
    expect(task.history.at(-1)?.status).toBe("failed")
  })

  it("fails closed when a session page contains an entry without an ID", async () => {
    const { sent, task } = await runIdleOnlyTask({ malformedSession: true })
    expect(sent).toEqual([])
    expect(task.history.at(-1)?.status).toBe("failed")
  })

  it("never sends an idle-only prompt if the pending request check fails", async () => {
    const { sent, task } = await runIdleOnlyTask({ failCheck: true })
    expect(sent).toEqual([])
    expect(task.history.at(-1)?.status).toBe("failed")
  })

  it.each(["target", "descendant"])("skips idle-only tasks when the %s session is running", async (runningID) => {
    const { sent, task } = await runIdleOnlyTask({
      children: { target: ["descendant"] },
      running: { [runningID]: { type: "running" } },
    })
    expect(sent).toEqual([])
    expect(task.history.at(-1)).toMatchObject({ status: "skipped", reason: "session-not-idle" })
  })

  it("fails closed when an active-map key has an unknown status shape", async () => {
    const { sent, task } = await runIdleOnlyTask({ running: { target: { type: "unknown" } } })
    expect(sent).toEqual([])
    expect(task.history.at(-1)).toMatchObject({ status: "failed" })
  })

  it("reschedules interval runNow, completes one-time runNow, and notifies outcomes once", async () => {
    const tasks = [
      {
        id: "interval", title: "Interval", prompt: "hello", serverID: "server", targetSessionID: "s",
        destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 10 },
        status: "active", nextDueAt: 1_000, history: [],
      },
      {
        id: "once", title: "Once", prompt: "hello", serverID: "server", targetSessionID: "s",
        destination: "target", busyPolicy: "queue", schedule: { type: "once", at: 9_000 },
        status: "active", nextDueAt: 9_000, history: [],
      },
      {
        id: "failed", title: "Failed", prompt: "hello", serverID: "server", targetSessionID: "s",
        destination: "target", busyPolicy: "queue", schedule: { type: "once", at: 9_000 },
        status: "active", nextDueAt: 9_000, history: [],
      },
    ] as any[]
    const storage = { value: tasks, set(next: any[]) { this.value = next } }
    const events: Array<{
      taskID: string; title: string; status: string; reason: string; sessionID?: string
    }> = []
    let promptCount = 0
    const client = {
      session: {
        get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
        active: async () => ({}), list: async () => ({ data: [], cursor: {} }),
        inbox: { list: async () => [] },
        fork: async () => ({ id: "child" }),
        prompt: async () => {
          if (++promptCount === 3) throw new Error("dispatch failed")
          return {}
        },
        message: { list: async () => [] },
      },
    }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map([["server", client]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
      onRun: (event) => events.push(event),
    })
    await provider.runNow({ id: "interval" })
    await provider.runNow({ id: "once" })
    await provider.runNow({ id: "failed" })
    expect(provider.list().find((task) => task.id === "interval")?.nextDueAt).toBe(608_000)
    expect(provider.list().find((task) => task.id === "once")?.status).toBe("done")
    expect(events).toEqual([
      { taskID: "interval", title: "Interval", status: "queued", reason: "accepted-by-session", sessionID: "s" },
      { taskID: "once", title: "Once", status: "queued", reason: "accepted-by-session", sessionID: "s" },
      { taskID: "failed", title: "Failed", status: "failed", reason: "execution-error", sessionID: "s" },
    ])
    expect(JSON.stringify(events)).not.toMatch(/prompt|transcript/i)
    provider.dispose()
  })

  it("rejects runNow while the same task has an in-progress scheduled execution", async () => {
    const storage = { value: [{
      id: "overlap", title: "Overlap", prompt: "hello", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 10 },
      status: "active", nextDueAt: 8_000, history: [],
    }] as any[], set(next: any[]) { this.value = next } }
    let enteredPrompt!: () => void
    let resolvePrompt!: (value: unknown) => void
    const entered = new Promise<void>((resolve) => { enteredPrompt = resolve })
    const client = {
      session: {
        get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
        active: async () => ({}), list: async () => ({ data: [], cursor: {} }),
        inbox: { list: async () => [] }, fork: async () => ({ id: "child" }),
        prompt: async () => {
          enteredPrompt()
          return new Promise((resolve) => { resolvePrompt = resolve })
        },
        message: { list: async () => [] },
      },
    }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map([["server", client]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 0,
    })
    const scheduled = provider.tick(8_000)
    await entered
    await expect(provider.runNow({ id: "overlap" })).rejects.toThrow()
    resolvePrompt({})
    await scheduled
    provider.dispose()
  })

  it("updates the original queued history entry only after the endpoint wait resolves", async () => {
    const storage = { value: [{
      id: "completion", title: "Completion", prompt: "hello", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "once", at: 9_000 },
      status: "active", nextDueAt: 9_000, history: [],
    }] as any[], set(next: any[]) { this.value = next } }
    let resolveWait!: () => void
    let waitStarted!: () => void
    const started = new Promise<void>((resolve) => { waitStarted = resolve })
    const events: Array<{
      taskID: string; title: string; status: string; reason: string; sessionID?: string
    }> = []
    const client = {
      session: {
        get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
        active: async () => ({}), list: async () => ({ data: [], cursor: {} }),
        inbox: { list: async () => [] }, fork: async () => ({ id: "child" }),
        prompt: async () => ({}), message: { list: async () => [] },
      },
      experimental: {
        session: {
          wait: async ({ sessionID }: { sessionID: string }) => {
            expect(sessionID).toBe("s")
            waitStarted()
            await new Promise<void>((resolve) => { resolveWait = resolve })
          },
        },
      },
    }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map([["server", client]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
      onRun: (event) => events.push(event),
    })
    await provider.runNow({ id: "completion" })
    await started
    expect(provider.list()[0].history).toHaveLength(1)
    expect(provider.list()[0].history[0].status).toBe("queued")
    expect(events).toEqual([{
      taskID: "completion", title: "Completion", status: "queued",
      reason: "accepted-by-session", sessionID: "s",
    }])
    resolveWait()
    await vi.waitFor(() => expect(provider.list()[0].history[0]).toMatchObject({
      status: "completed", reason: "session-completed",
    }))
    expect(provider.list()[0].history).toHaveLength(1)
    expect(events).toEqual([
      {
        taskID: "completion", title: "Completion", status: "queued",
        reason: "accepted-by-session", sessionID: "s",
      },
      {
        taskID: "completion", title: "Completion", status: "completed",
        reason: "session-completed", sessionID: "s",
      },
    ])
    provider.dispose()
  })

  it("keeps a paused task paused when editing it", async () => {
    const storage = { value: [{
      id: "paused", title: "Paused", prompt: "hello", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 10 },
      status: "paused", nextDueAt: 9_000, history: [],
    }] as any[], set(next: any[]) { this.value = next } }
    const client = { session: { get: async () => ({ id: "s" }) } }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map([["server", client]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
    })
    await provider.update({
      id: "paused", title: "Edited", prompt: "hello", serverID: "server", targetSessionID: "s",
      schedule: { type: "interval", minutes: 10 },
    })
    expect(provider.list()[0]).toMatchObject({ title: "Edited", status: "paused", nextDueAt: 9_000 })
    provider.dispose()
  })

  it("rejects edits, removal, pause and runNow while a task is in flight", async () => {
    const storage = { value: [{
      id: "locked", title: "Locked", prompt: "hello", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 10 },
      status: "active", nextDueAt: 9_000, history: [],
    }] as any[], set(next: any[]) { this.value = next } }
    let enteredPrompt!: () => void
    let releasePrompt!: (value: unknown) => void
    const entered = new Promise<void>((resolve) => { enteredPrompt = resolve })
    const client = {
      session: {
        get: async () => ({ id: "s" }), active: async () => ({}), list: async () => ({ data: [], cursor: {} }),
        inbox: { list: async () => [] }, fork: async () => ({ id: "child" }),
        prompt: async () => {
          enteredPrompt()
          return new Promise((resolve) => { releasePrompt = resolve })
        },
      },
    }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map([["server", client]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
    })
    const running = provider.runNow({ id: "locked" })
    await entered
    const changed = {
      id: "locked", title: "Changed", prompt: "hello", serverID: "server",
      targetSessionID: "s", schedule: { type: "interval", minutes: 10 },
    }
    await expect(provider.add(changed)).rejects.toThrow(/in flight/)
    await expect(provider.update(changed)).rejects.toThrow(/in flight/)
    expect(() => provider.remove({ id: "locked" })).toThrow(/in flight/)
    expect(() => provider.pause({ id: "locked", paused: true })).toThrow(/in flight/)
    await expect(provider.runNow({ id: "locked" })).rejects.toThrow(/in flight/)
    releasePrompt({})
    await running
    provider.dispose()
  })

  it.each(["remove", "pause"] as const)("keeps provider and storage state unchanged when %s persistence fails", (action) => {
    const original = {
      id: "write-failure", title: "Write failure", prompt: "hello", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 10 },
      status: "active", nextDueAt: 9_000, history: [],
    }
    const storage = {
      value: [original] as any[],
      set: vi.fn(() => { throw new Error("write failed") }),
    }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map() as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
    })
    const beforeList = provider.list()
    const beforeStorage = structuredClone(storage.value)
    if (action === "remove") {
      expect(() => provider.remove({ id: original.id })).toThrow("write failed")
    } else {
      expect(() => provider.pause({ id: original.id, paused: true })).toThrow("write failed")
    }
    expect(provider.list()).toEqual(beforeList)
    expect(storage.value).toEqual(beforeStorage)
    provider.dispose()
  })

  it("does not change provider or storage state or dispatch runNow when persistence fails", async () => {
    const original = {
      id: "run-write-failure", title: "Run write failure", prompt: "hello", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 10 },
      status: "active", nextDueAt: 9_000, history: [],
    }
    const storage = {
      value: [original] as any[],
      set: vi.fn(() => { throw new Error("write failed") }),
    }
    let promptCount = 0
    const provider = createScheduledPromptsMain({
      storage,
      endpoints: new Map([["server", {
        session: {
          get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
          active: async () => ({}), list: async () => ({ data: [], cursor: {} }),
          inbox: { list: async () => [] }, fork: async () => ({ id: "child" }),
          prompt: async () => { promptCount++; return {} },
          message: { list: async () => [] },
        },
      }]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
    })
    const beforeList = provider.list()
    const beforeStorage = structuredClone(storage.value)
    await expect(provider.runNow({ id: original.id })).rejects.toThrow("write failed")
    expect(provider.list()).toEqual(beforeList)
    expect(storage.value).toEqual(beforeStorage)
    expect(promptCount).toBe(0)
    provider.dispose()
  })

  it.each(["paused", "done"])("rejects runNow for a %s task", async (status) => {
    const storage = { value: [{
      id: status, title: status, prompt: "hello", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 10 },
      status, nextDueAt: 9_000, history: [],
    }] as any[], set(next: any[]) { this.value = next } }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map() as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
    })
    await expect(provider.runNow({ id: status })).rejects.toThrow(/active task/)
    provider.dispose()
  })

  it("rejects adding an ID that already belongs to a stored task", async () => {
    const existing = {
      id: "duplicate", title: "Original", prompt: "original prompt", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "interval", minutes: 10 },
      status: "active", nextDueAt: 9_000, history: [],
    }
    const storage = { value: [existing] as any[], set(next: any[]) { this.value = next } }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map([["server", { session: { get: async () => ({ id: "s" }) } }]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
    })
    await expect(provider.add({
      ...existing, title: "Replacement", prompt: "replacement prompt",
    })).rejects.toThrow(/already exists/)
    expect(provider.list()).toHaveLength(1)
    expect(provider.list()[0].title).toBe("Original")
    provider.dispose()
  })

  it("does not resume a completed task", () => {
    const storage = { value: [{
      id: "done", title: "Done", prompt: "hello", serverID: "server", targetSessionID: "s",
      destination: "target", busyPolicy: "queue", schedule: { type: "once", at: 9_000 },
      status: "done", nextDueAt: 9_000, history: [],
    }] as any[], set(next: any[]) { this.value = next } }
    const provider = createScheduledPromptsMain({
      storage, endpoints: new Map() as never,
      timers: { setInterval: () => 1, clearInterval: () => {} }, now: () => 8_000,
    })
    expect(() => provider.pause({ id: "done", paused: false })).toThrow(/completed task/)
    expect(provider.list()[0].status).toBe("done")
    provider.dispose()
  })

  it("resolves the current endpoint reference for each client request", () => {
    let current = { url: "http://first", headers: { authorization: "first-secret" } }
    const created: string[] = []
    const resolve = () => resolveServerClient("remote", () => current, (endpoint) => {
      created.push(endpoint.url)
      return { url: endpoint.url }
    })
    expect(resolve()).toEqual({ url: "http://first" })
    current = { url: "http://replaced", headers: { authorization: "second-secret" } }
    expect(resolve()).toEqual({ url: "http://replaced" })
    expect(created).toEqual(["http://first", "http://replaced"])
  })

  it("requires and preserves the endpoint id when normalizing a task", () => {
    const task = normalizeTask({
      id: "task-1",
      title: "Daily",
      prompt: "hello",
      targetSessionID: "session-1",
      serverID: "remote",
      schedule: { type: "interval", minutes: 30 },
    }, 1)
    expect(task.serverID).toBe("remote")
    expect(() => normalizeTask({
      title: "Daily",
      prompt: "hello",
      targetSessionID: "session-1",
      schedule: { type: "interval", minutes: 30 },
    }, 1)).toThrow()
    expect(() => normalizeTask({
      title: "Daily",
      prompt: "hello",
      targetSessionID: "session-1",
      serverID: "x".repeat(257),
      schedule: { type: "interval", minutes: 30 },
    }, 1)).toThrow()
  })

  it("dispatches and inspects through the task's endpoint and clears its timer on disposal", async () => {
    const storage = { value: [] as any[], set(next: any[]) { this.value = next } }
    const calls: string[] = []
    const client = (serverID: string) => ({
      session: {
        get: async ({ sessionID }: { sessionID: string }) => {
          calls.push(`${serverID}:get:${sessionID}`)
          return { id: sessionID }
        },
        active: async () => ({}),
        inbox: { list: async () => [] },
        list: async () => ({ data: [], cursor: {} }),
        fork: async () => ({ id: "child" }),
        message: { list: async () => [] },
        messages: async () => ({ data: [] }),
        children: async () => ({ data: [] }),
        prompt: async ({ sessionID }: { sessionID: string }) => {
          calls.push(`${serverID}:prompt:${sessionID}`)
          return { info: { id: "response" } }
        },
      },
      event: { subscribe: async function* () {} },
    })
    const timers = { setInterval: vi.fn(() => 42), clearInterval: vi.fn() }
    const provider = createScheduledPromptsMain({
      storage,
      endpoints: new Map([["remote", client("remote")], ["local", client("local")]]) as never,
      timers,
      now: () => 8_000,
    })
    await provider.add({
      id: "task-1", title: "Daily", prompt: "secret prompt", targetSessionID: "s1",
      serverID: "remote", destination: "target", busyPolicy: "queue",
      schedule: { type: "once", at: 9_000 }, status: "active", nextDueAt: 9_000, history: [],
    })
    await provider.tick(10_000)
    expect(calls).toContain("remote:get:s1")
    expect(calls).toContain("remote:prompt:s1")
    expect(calls.some((call) => call.startsWith("local:"))).toBe(false)
    expect(JSON.stringify(storage.value[0].history)).not.toContain("secret prompt")
    provider.dispose()
    expect(timers.clearInterval).toHaveBeenCalledWith(42)
  })
})
