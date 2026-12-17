import { describe, expect, it, vi } from "vitest"
import { Schema } from "effect"
import { ScheduledTaskSchema } from "../src/scheduled-prompts/contract"
import {
  applyPromptRefPause,
  normalizeTask,
  resolveTaskPrompt,
  resumePromptRefPause,
  runTask,
} from "../src/scheduled-prompts/core"
import { createScheduledPromptsMain, scheduledTaskStorage, type ScheduledPromptLibrary } from "../src/scheduled-prompts/main"
import type { PromptRecord } from "../src/reusable-prompts/types"
import type { ScheduledTask, TaskForExecution } from "../src/scheduled-prompts/types"

const legacyFixture = {
  id: "legacy",
  title: "Legacy task",
  prompt: "Embedded text",
  serverID: "server",
  targetSessionID: "target",
  destination: "target",
  busyPolicy: "queue",
  schedule: { type: "interval", minutes: 5 },
  status: "active",
  nextDueAt: 9_000,
  history: [],
}

function fakeLibrary(initial: PromptRecord[] = []): ScheduledPromptLibrary & {
  prompts: PromptRecord[]
  createDrafts: Array<{ title: string; tags: readonly string[]; body: string }>
} {
  const prompts = [...initial]
  const createDrafts: Array<{ title: string; tags: readonly string[]; body: string }> = []
  let sequence = prompts.length
  return {
    prompts,
    createDrafts,
    list: async () => ({ prompts: [...prompts] }),
    create: async (draft) => {
      createDrafts.push(draft)
      const record: PromptRecord = {
        id: `00000000-0000-4000-8000-${String(++sequence).padStart(12, "0")}`,
        title: draft.title,
        tags: [...draft.tags],
        body: draft.body,
        useHistory: [],
        revision: `sha256:rev-${sequence}`,
      }
      prompts.push(record)
      return record
    },
  }
}

function fakeClient(sent: string[]) {
  return {
    session: {
      get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
      active: async () => ({}),
      list: async () => ({ data: [], cursor: {} }),
      inbox: { list: async () => [] },
      fork: async () => ({ id: "child" }),
      prompt: async ({ text }: { text: string }) => {
        sent.push(text)
        return {}
      },
      message: { list: async () => [] },
    },
  }
}

function mainService(options: {
  library?: ScheduledPromptLibrary
  quotaGuard?: (task: ScheduledTask) => Promise<{ pause?: boolean; providerID?: string } | undefined>
  prompts?: PromptLookupArg
} = {}) {
  const sent: string[] = []
  const storage = {
    value: [] as ScheduledTask[],
    set(tasks: ScheduledTask[]) { this.value = tasks },
  }
  const service = createScheduledPromptsMain({
    storage,
    endpoints: new Map([["server", fakeClient(sent)]]) as never,
    timers: { setInterval: () => 1, clearInterval: () => {} },
    now: () => 8_000,
    promptLibrary: options.library,
    promptLookup: options.prompts,
    quotaGuard: options.quotaGuard,
  })
  return { service, sent, storage }
}

type PromptLookupArg = (promptId: string) => Promise<PromptRecord | null>

describe("015-21 scheduled task prompt reference model", () => {
  it("keeps legacy embedded-text tasks normalizing and executable unchanged", () => {
    const restored = normalizeTask({ ...legacyFixture }, 1_000, "restore")
    expect(restored).toMatchObject({ prompt: "Embedded text", status: "active" })
    expect(restored.promptRef).toBeUndefined()
  })

  it("round-trips reference tasks with variables and rejects garbage references", () => {
    const task = normalizeTask({
      title: "Referenced",
      promptRef: { promptId: "prompt-1", variables: { name: " Ada ", empty: "  " } },
      serverID: "server",
      targetSessionID: "target",
      schedule: { type: "interval", minutes: 5 },
    }, 1_000)
    expect(task.prompt).toBeUndefined()
    expect(task.promptRef).toEqual({ promptId: "prompt-1", variables: { name: "Ada" } })

    expect(() => normalizeTask({
      title: "Bad", promptRef: { promptId: " " }, serverID: "server", targetSessionID: "target",
      schedule: { type: "interval", minutes: 5 },
    }, 1_000)).toThrow(/prompt/)
    expect(() => normalizeTask({
      title: "Bad", promptRef: { promptId: "p", variables: { name: 3 } }, serverID: "server",
      targetSessionID: "target", schedule: { type: "interval", minutes: 5 },
    }, 1_000)).toThrow(/prompt/)
    expect(() => normalizeTask({
      title: "Bad", serverID: "server", targetSessionID: "target",
      schedule: { type: "interval", minutes: 5 },
    }, 1_000)).toThrow(/prompt/)
  })

  it("preserves prompt pause reasons on restore and round-trips through storage with garbage kept off-schedule", () => {
    const paused = normalizeTask({
      ...legacyFixture, prompt: undefined, promptRef: { promptId: "gone" },
      status: "paused", pauseReason: "prompt-ref-missing", pausedAt: 5_000,
    }, 1_000, "restore")
    expect(paused).toMatchObject({ status: "paused", pauseReason: "prompt-ref-missing", pausedAt: 5_000 })

    const unknown = { id: "unsupported", schedule: { type: "future" } }
    const store = { value: { tasks: [paused, unknown] as unknown[] }, set: vi.fn() }
    const restored = scheduledTaskStorage(store)
    expect(restored.value).toHaveLength(1)
    expect(restored.value[0].promptRef).toEqual({ promptId: "gone" })
    restored.set(restored.value)
    expect(store.set).toHaveBeenCalledWith({ tasks: [expect.objectContaining({ id: "legacy" }), unknown] })
  })

  it("exposes reference tasks and legacy tasks through the IPC schema codec", () => {
    const codec = Schema.toCodecJson(ScheduledTaskSchema)
    const referenced = {
      ...legacyFixture, prompt: undefined,
      destination: "target" as const, busyPolicy: "queue" as const,
      schedule: { type: "interval" as const, minutes: 5 }, status: "active" as const,
      promptRef: { promptId: "prompt-1", variables: { name: "Ada" } },
      history: [{ at: 1, status: "queued", reason: "accepted-by-session", promptId: "prompt-1", revision: "sha256:abc" }],
    }
    const { prompt: _dropped, ...referencedWithoutPrompt } = referenced
    expect(Schema.decodeUnknownSync(codec)(referencedWithoutPrompt)).toMatchObject({
      promptRef: { promptId: "prompt-1", variables: { name: "Ada" } },
      history: [expect.objectContaining({ promptId: "prompt-1", revision: "sha256:abc" })],
    })
    expect(Schema.decodeUnknownSync(codec)(legacyFixture)).toMatchObject({ prompt: "Embedded text" })
    expect(JSON.stringify(Schema.encodeSync(codec)(referencedWithoutPrompt))).toContain("prompt-1")
  })
})

describe("015-22 dispatch resolution and snapshot", () => {
  it("resolves referenced prompts with variable substitution and handles dangling or unrenderable references", async () => {
    const lookup = async (promptId: string) =>
      promptId === "prompt-1"
        ? { id: "prompt-1", body: "Hello {{name}}, literal \\{{name}}", revision: "sha256:r1" }
        : null
    await expect(resolveTaskPrompt(
      { promptRef: { promptId: "prompt-1", variables: { name: "Ada" } } }, lookup,
    )).resolves.toEqual({
      ok: true, message: "Hello Ada, literal {{name}}", promptId: "prompt-1", revision: "sha256:r1",
    })
    await expect(resolveTaskPrompt({ promptRef: { promptId: "gone" } }, lookup))
      .resolves.toEqual({ ok: false, reason: "prompt-ref-missing", promptId: "gone" })
    await expect(resolveTaskPrompt({ promptRef: { promptId: "prompt-1" } }, undefined))
      .resolves.toEqual({ ok: false, reason: "prompt-ref-missing", promptId: "prompt-1" })
    await expect(resolveTaskPrompt({ promptRef: { promptId: "prompt-1" } }, lookup))
      .resolves.toEqual({ ok: false, reason: "prompt-variable-missing", promptId: "prompt-1" })
    await expect(resolveTaskPrompt({ prompt: "legacy text" }, undefined))
      .resolves.toEqual({ ok: true, message: "legacy text" })
  })

  it("records the resolved snapshot in the run record and sends the substituted text", async () => {
    const sent: string[] = []
    const task: TaskForExecution = {
      id: "t", serverID: "server", targetSessionID: "target",
      promptRef: { promptId: "prompt-1", variables: { name: "Ada" } }, history: [],
    }
    const result = await runTask(task, {
      inspect: async () => ({ active: false, background: [], pending: false, activityVerified: true }),
      lookupPrompt: async () => ({ id: "prompt-1", body: "Hello {{name}}", revision: "sha256:r1" }),
      send: async (_task, message) => { sent.push(message); return { sessionID: "target" } },
      persist: async () => {},
    }, { now: 100 })
    expect(result).toMatchObject({ status: "queued", promptId: "prompt-1", revision: "sha256:r1" })
    expect(sent).toEqual(["Hello Ada"])
    expect(task.history?.at(-1)).toMatchObject({
      status: "queued", promptId: "prompt-1", revision: "sha256:r1",
    })
  })

  it("does not dispatch a dangling reference and records the pause reason", async () => {
    let sends = 0
    const task: TaskForExecution = {
      id: "t", serverID: "server", targetSessionID: "target",
      promptRef: { promptId: "gone" }, history: [],
    }
    const result = await runTask(task, {
      inspect: async () => ({ active: false, background: [], pending: false, activityVerified: true }),
      lookupPrompt: async () => null,
      send: async () => { sends++; return {} },
      persist: async () => {},
    }, { now: 100 })
    expect(result).toMatchObject({ status: "paused", reason: "prompt-ref-missing" })
    expect(sends).toBe(0)
    expect(task.history?.at(-1)).toMatchObject({
      status: "paused", reason: "prompt-ref-missing", promptId: "gone",
    })
  })

  it("applies and resumes prompt pauses without replaying missed interval runs", () => {
    const task = normalizeTask({ ...legacyFixture, prompt: undefined, promptRef: { promptId: "gone" } }, 1_000)
    expect(applyPromptRefPause(task, { now: 2_000 })).toBe(true)
    expect(task).toMatchObject({ status: "paused", pauseReason: "prompt-ref-missing", pausedAt: 2_000 })
    expect(applyPromptRefPause(task, { now: 3_000 })).toBe(false)
    expect(resumePromptRefPause(task, 950_000)).toBe(true)
    expect(task.status).toBe("active")
    expect(task.pauseReason).toBeUndefined()
    expect(task.nextDueAt).toBe(1_209_000)
  })

  it("sends the edited library text on the next run with the new revision snapshot", async () => {
    const record: PromptRecord = {
      id: "prompt-1", title: "Greeting", tags: [], body: "Hello {{name}}",
      useHistory: [], revision: "sha256:r1",
    }
    const library = fakeLibrary([record])
    const { service, sent } = mainService({ library })
    await service.add({
      id: "ref-task", title: "Greeting", promptRef: { promptId: "prompt-1", variables: { name: "Ada" } },
      serverID: "server", targetSessionID: "target", schedule: { type: "interval", minutes: 1 },
      nextDueAt: 8_000, destination: "target", busyPolicy: "queue",
    })
    await service.tick(8_000)
    expect(sent).toEqual(["Hello Ada"])

    record.body = "Hi {{name}}"
    record.revision = "sha256:r2"
    await service.tick(68_000)
    expect(sent).toEqual(["Hello Ada", "Hi Ada"])
    expect(service.list()[0].history.at(-1)).toMatchObject({ promptId: "prompt-1", revision: "sha256:r2" })
    service.dispose()
  })

  it("pauses a dangling one-time task instead of marking it done, then resumes after editor repair", async () => {
    const record: PromptRecord = {
      id: "prompt-1", title: "Greeting", tags: [], body: "Hello",
      useHistory: [], revision: "sha256:r1",
    }
    const library = fakeLibrary([record])
    const { service, sent } = mainService({ library })
    await service.add({
      id: "once-task", title: "Once", promptRef: { promptId: "gone" },
      serverID: "server", targetSessionID: "target", schedule: { type: "once", at: 9_000 },
      destination: "target", busyPolicy: "queue",
    })
    await service.tick(10_000)
    expect(sent).toEqual([])
    expect(service.list()[0]).toMatchObject({ status: "paused", pauseReason: "prompt-ref-missing" })

    await service.update({
      id: "once-task", title: "Once", promptRef: { promptId: "prompt-1" },
      serverID: "server", targetSessionID: "target", schedule: { type: "once", at: 9_000 },
      destination: "target", busyPolicy: "queue",
    })
    expect(service.list()[0].status).toBe("active")
    expect(service.list()[0].pauseReason).toBeUndefined()
    await service.tick(10_001)
    expect(sent).toEqual(["Hello"])
    expect(service.list()[0].status).toBe("done")
    service.dispose()
  })

  it("keeps quota guard ahead of prompt resolution for reference tasks", async () => {
    const record: PromptRecord = {
      id: "prompt-1", title: "Greeting", tags: [], body: "Hello",
      useHistory: [], revision: "sha256:r1",
    }
    const library = fakeLibrary([record])
    const list = vi.spyOn(library, "list")
    const { service, sent } = mainService({
      library,
      quotaGuard: async () => ({ pause: true, providerID: "openai" }),
    })
    await service.add({
      id: "ref-task", title: "Greeting", promptRef: { promptId: "prompt-1" },
      serverID: "server", targetSessionID: "target", schedule: { type: "interval", minutes: 1 },
      nextDueAt: 8_000, destination: "target", busyPolicy: "queue",
    })
    await service.tick(8_000)
    expect(service.list()[0]).toMatchObject({ status: "paused", pauseReason: "quota-exhausted" })
    expect(sent).toEqual([])
    expect(list).not.toHaveBeenCalled()
    service.dispose()
  })
})

describe("015-23 library listing and legacy conversion (main seam)", () => {
  it("lists saved prompt summaries with their variables for the editor picker", async () => {
    const library = fakeLibrary([{
      id: "prompt-1", title: "Greeting", tags: ["ops"], body: "Hello {{name}} \\{{literal}} {{other}}",
      useHistory: [], revision: "sha256:r1",
    }])
    const { service } = mainService({ library })
    await expect(service.savedPrompts()).resolves.toEqual([
      { id: "prompt-1", title: "Greeting", tags: ["ops"], variables: ["name", "other"], revision: "sha256:r1" },
    ])
    service.dispose()
  })

  it("distinguishes an empty saved-prompt library from an unavailable library", async () => {
    const empty = mainService({ library: fakeLibrary() })
    await expect(empty.service.savedPrompts()).resolves.toEqual([])
    empty.service.dispose()

    const unavailable = mainService()
    await expect(unavailable.service.savedPrompts())
      .rejects.toThrow(/saved prompt library unavailable/i)
    unavailable.service.dispose()
  })

  it("convertLegacy saves the embedded text as a library prompt and switches the task preserving its settings", async () => {
    const library = fakeLibrary()
    const { service, sent } = mainService({ library })
    await service.add({
      ...legacyFixture, id: "legacy-task", title: "Daily report", tags: ["Ops"],
      destination: "target", busyPolicy: "queue", nextDueAt: 8_000,
    })
    const converted = await service.convertLegacy({ id: "legacy-task" })
    expect(library.createDrafts).toEqual([
      { title: "Daily report", tags: ["Ops"], body: "Embedded text" },
    ])
    expect(converted.prompt).toBeUndefined()
    expect(converted.promptRef?.promptId).toBe(library.prompts[0].id)
    expect(converted).toMatchObject({
      schedule: { type: "interval", minutes: 5 }, destination: "target", tags: ["Ops"],
    })
    await service.tick(8_000)
    expect(sent).toEqual(["Embedded text"])
    await expect(service.convertLegacy({ id: "legacy-task" })).rejects.toThrow(/already references/)
    service.dispose()
  })
})
