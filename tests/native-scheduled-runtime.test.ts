import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { describe, expect, it, vi } from "vitest"

const require = createRequire(import.meta.url)

describe("native scheduled runtime", () => {
  it("loads the checked-in CommonJS domain modules without the legacy GUI SDK", () => {
    const runtimePackage = require("../gui/runtime/package.json")
    const main = require("../gui/runtime/scheduled-prompts/main.js")
    const core = require("../gui/runtime/scheduled-prompts/core.js")
    const promptCore = require("../gui/runtime/reusable-prompts/core.js")
    const providerUsage = require("../gui/runtime/provider-usage/rpc.js")
    const mainSource = readFileSync(new URL("../gui/runtime/scheduled-prompts/main.js", import.meta.url), "utf8")

    expect(runtimePackage.type).toBe("commonjs")
    expect(main.createScheduledPromptsMain).toEqual(expect.any(Function))
    expect(main.createScheduledQuotaGuard).toEqual(expect.any(Function))
    expect(core.normalizeTask).toEqual(expect.any(Function))
    expect(promptCore.renderPrompt).toEqual(expect.any(Function))
    expect(providerUsage.ProviderUsage).toBeDefined()
    expect(mainSource).not.toContain("@opencode/plugin/gui")
    expect(mainSource).not.toContain("scheduledPromptsMain")
  })

  it("runs the quota guard against a synthetic endpoint and RPC client", async () => {
    const main = require("../gui/runtime/scheduled-prompts/main.js")
    const providerUsage = require("../gui/runtime/provider-usage/rpc.js")
    const sessionGet = vi.fn(async () => ({ model: { providerID: " OpenAI " } }))
    const prepare = vi.fn(async () => ({
      pause: true,
      action: "pause",
      providerID: "openai",
      reason: "quota-exhausted",
    }))
    const guard = main.createScheduledQuotaGuard(() => ({
      session: { get: sessionGet },
      rpc: (contract: unknown) => {
        expect(contract).toBe(providerUsage.ProviderUsage)
        return { failoverPrepareScheduled: prepare }
      },
    }))

    await expect(guard({
      id: "quota-task",
      serverID: "server",
      targetSessionID: "target",
      taskSessionID: "task-session",
    })).resolves.toEqual({
      pause: true,
      action: "pause",
      reason: "quota-exhausted",
      providerID: "openai",
    })
    expect(sessionGet).toHaveBeenCalledWith({ sessionID: "task-session" })
    expect(prepare).toHaveBeenCalledWith({ providerID: "OpenAI" })
  })

  it("restores paused tasks without making them runnable", async () => {
    const storage = {
      value: [{
        id: "paused-task",
        title: "Paused task",
        prompt: "synthetic prompt",
        serverID: "server",
        targetSessionID: "target",
        destination: "target",
        busyPolicy: "queue",
        schedule: { type: "interval", minutes: 5 },
        status: "paused",
        nextDueAt: 1,
        history: [],
      }],
      set: vi.fn(),
    }
    const service = require("../gui/runtime/scheduled-prompts/main.js").createScheduledPromptsMain({
      storage,
      endpoints: new Map(),
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })

    expect(service.list()[0]).toMatchObject({ id: "paused-task", status: "paused" })
    await service.tick(10_000)
    expect(service.list()[0].status).toBe("paused")
    expect(storage.set).not.toHaveBeenCalled()
    service.dispose()
  })

  it("executes and persists a due task through a synthetic endpoint", async () => {
    const storage = {
      value: [{
        id: "due-task",
        title: "Due task",
        prompt: "synthetic prompt",
        serverID: "server",
        targetSessionID: "target",
        destination: "target",
        busyPolicy: "queue",
        schedule: { type: "once", at: 9_000 },
        status: "active",
        nextDueAt: 9_000,
        history: [],
      }],
      writes: [] as any[],
      set(tasks: any[]) {
        this.value = structuredClone(tasks)
        this.writes.push(structuredClone(tasks))
      },
    }
    const sent: Array<{ sessionID: string; text: string; delivery: string }> = []
    const endpoint = {
      session: {
        get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
        list: async () => ({ data: [], cursor: {} }),
        active: async () => ({}),
        inbox: { list: async () => [] },
        prompt: async (input: { sessionID: string; text: string; delivery: string }) => {
          sent.push(input)
          return {}
        },
      },
    }
    const service = require("../gui/runtime/scheduled-prompts/main.js").createScheduledPromptsMain({
      storage,
      endpoints: new Map([["server", endpoint]]),
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })

    await service.tick(9_000)

    expect(sent).toEqual([{ sessionID: "target", text: "synthetic prompt", delivery: "steer" }])
    expect(service.list()[0]).toMatchObject({
      status: "done",
      history: [{ status: "queued", reason: "accepted-by-session", sessionID: "target" }],
    })
    expect(storage.writes.at(-1)?.[0]).toMatchObject({ status: "done", history: [{ status: "queued" }] })
    service.dispose()
  })

  it("persists exact per-task saved-prompt variable values", async () => {
    const storage = {
      value: [] as any[],
      set(tasks: any[]) {
        this.value = structuredClone(tasks)
      },
    }
    const service = require("../gui/runtime/scheduled-prompts/main.js").createScheduledPromptsMain({
      storage,
      endpoints: new Map([["server", {
        session: { get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }) },
      }]]),
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })
    const variables = {
      name: "  Ada\nLovelace  ",
      context: "  keep surrounding whitespace  ",
    }

    await service.add({
      title: "Exact variable values",
      promptRef: { promptId: "saved-prompt", variables },
      serverID: "server",
      targetSessionID: "target",
      destination: "target",
      busyPolicy: "queue",
      schedule: { type: "interval", minutes: 5 },
    })

    expect(storage.value[0].promptRef.variables).toEqual(variables)
    service.dispose()
  })

  it("converts an embedded legacy task without losing its identity, tags, schedule, or history", async () => {
    const task = {
      id: "legacy-conversion",
      title: "Legacy task",
      prompt: "Keep this embedded prompt",
      serverID: "server",
      targetSessionID: "target",
      destination: "task",
      busyPolicy: "idle-only",
      schedule: { type: "interval", minutes: 30 },
      status: "paused",
      nextDueAt: 90_000,
      createdAt: 42,
      taskSessionID: "task-session",
      tags: ["work", "important"],
      history: [{
        at: 1_000,
        status: "queued",
        reason: "accepted-by-session",
        sessionID: "task-session",
      }],
    }
    const storage = {
      value: [task],
      set(value: any[]) { this.value = structuredClone(value) },
    }
    const create = vi.fn(async () => ({
      id: "converted-prompt",
      title: task.title,
      tags: task.tags,
      body: task.prompt,
      revision: "revision-1",
    }))
    const service = require("../gui/runtime/scheduled-prompts/main.js").createScheduledPromptsMain({
      storage,
      endpoints: new Map(),
      promptLibrary: { list: async () => ({ prompts: [] }), create },
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })

    await service.convertLegacy({ id: task.id })

    expect(create).toHaveBeenCalledWith({
      title: task.title,
      tags: task.tags,
      body: task.prompt,
    })
    expect(service.list()[0]).toMatchObject({
      id: task.id,
      title: task.title,
      promptRef: { promptId: "converted-prompt" },
      serverID: task.serverID,
      targetSessionID: task.targetSessionID,
      destination: task.destination,
      busyPolicy: task.busyPolicy,
      schedule: task.schedule,
      status: task.status,
      nextDueAt: task.nextDueAt,
      createdAt: task.createdAt,
      taskSessionID: task.taskSessionID,
      tags: task.tags,
      history: task.history,
    })
    expect(service.list()[0]).not.toHaveProperty("prompt")
    service.dispose()
  })

  it("clears its timer on disposal and does not execute later ticks", async () => {
    const clearInterval = vi.fn()
    const endpointCall = vi.fn()
    const service = require("../gui/runtime/scheduled-prompts/main.js").createScheduledPromptsMain({
      storage: { value: [], set: vi.fn() },
      endpoints: new Map([["server", { session: { list: endpointCall } }]]),
      timers: { setInterval: () => 42, clearInterval },
      now: () => 8_000,
    })

    service.dispose()
    await service.tick(9_000)

    expect(clearInterval).toHaveBeenCalledWith(42)
    expect(endpointCall).not.toHaveBeenCalled()
  })
})
