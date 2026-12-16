import { describe, expect, it, vi } from "vitest"
import { Schema } from "effect"
import {
  applyQuotaPause,
  normalizeTask,
  resumeQuotaPause,
} from "../src/scheduled-prompts/core"
import { ScheduledTaskSchema } from "../src/scheduled-prompts/contract"
import { createScheduledPromptsMain, createScheduledQuotaGuard } from "../src/scheduled-prompts/main"
import { ProviderUsage } from "../src/provider-usage/rpc"
import type { ScheduledTask } from "../src/scheduled-prompts/types"

const baseInput = {
  title: "Task",
  prompt: "hello",
  serverID: "server",
  targetSessionID: "target",
  schedule: { type: "interval" as const, minutes: 5 },
}

function task(overrides: Record<string, unknown> = {}): ScheduledTask {
  return normalizeTask({ ...baseInput, id: "task-1", nextDueAt: 100_000, ...overrides }, 0, "restore")
}

function quotaPausedTask(overrides: Record<string, unknown> = {}): ScheduledTask {
  const value = task({
    status: "active",
    ...overrides,
  })
  applyQuotaPause(value, { providerID: " OpenAI ", now: 50_000 })
  return value
}

describe("quota pause plumbing in core", () => {
  it("applies a quota pause only to active tasks and is idempotent", () => {
    const value = task()
    expect(applyQuotaPause(value, { providerID: " OpenAI ", now: 50_000 })).toBe(true)
    expect(value).toMatchObject({
      status: "paused",
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
      pausedAt: 50_000,
    })

    expect(applyQuotaPause(value, { providerID: "anthropic", now: 60_000 })).toBe(false)
    expect(value).toMatchObject({
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
      pausedAt: 50_000,
    })

    const done = task({ status: "done" })
    expect(applyQuotaPause(done, { providerID: "openai", now: 1 })).toBe(false)
    expect(done.status).toBe("done")

    const manualPaused = task({ status: "paused" })
    expect(applyQuotaPause(manualPaused, { providerID: "openai", now: 1 })).toBe(false)
    expect(manualPaused.pauseReason).toBeUndefined()
  })

  it("rejects malformed apply inputs without changing the task", () => {
    const value = task()
    expect(applyQuotaPause(value, { providerID: "  ", now: 1 })).toBe(false)
    expect(applyQuotaPause(value, { providerID: "x".repeat(129), now: 1 })).toBe(false)
    expect(applyQuotaPause(value, { providerID: "openai", now: Number.NaN })).toBe(false)
    expect(value.status).toBe("active")
  })

  it("resumes an interval quota pause at the next future due time without catch-up", () => {
    const value = quotaPausedTask()
    expect(resumeQuotaPause(value, 950_000)).toBe(true)
    expect(value.status).toBe("active")
    expect(value.pauseReason).toBeUndefined()
    expect(value.pauseProviderID).toBeUndefined()
    expect(value.pausedAt).toBeUndefined()
    expect(value.nextDueAt).toBe(1_000_000)
    expect(resumeQuotaPause(value, 950_000)).toBe(false)
  })

  it("keeps a future interval due time on quota resume", () => {
    const value = quotaPausedTask({ nextDueAt: 2_000_000 })
    expect(resumeQuotaPause(value, 950_000)).toBe(true)
    expect(value.nextDueAt).toBe(2_000_000)
  })

  it("makes a resumed once task due now", () => {
    const value = task({ schedule: { type: "once", at: 900_000 }, nextDueAt: 900_000 })
    expect(applyQuotaPause(value, { providerID: "openai", now: 100_000 })).toBe(true)
    expect(resumeQuotaPause(value, 950_000)).toBe(true)
    expect(value).toMatchObject({ status: "active", nextDueAt: 950_000 })
    expect(value.pauseReason).toBeUndefined()
  })

  it("does not resume manual pauses, active tasks or completed tasks", () => {
    const manual = task({ status: "paused", nextDueAt: 100_000 })
    expect(resumeQuotaPause(manual, 950_000)).toBe(false)
    expect(manual).toMatchObject({ status: "paused", nextDueAt: 100_000 })

    const active = task()
    expect(resumeQuotaPause(active, 950_000)).toBe(false)
    expect(active.status).toBe("active")
  })
})

describe("normalizeTask quota fields", () => {
  it("round-trips a valid quota pause with a normalized provider id", () => {
    const restored = normalizeTask({
      ...baseInput,
      id: "task-1",
      status: "paused",
      pauseReason: "quota-exhausted",
      pauseProviderID: " OpenAI ",
      pausedAt: 50_000,
      nextDueAt: 100_000,
    }, 0, "restore")
    expect(restored).toMatchObject({
      status: "paused",
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
      pausedAt: 50_000,
    })
    expect(Schema.decodeUnknownSync(ScheduledTaskSchema)(restored)).toMatchObject({
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
      pausedAt: 50_000,
    })
  })

  it("drops quota fields unless the task is paused for quota exhaustion", () => {
    const active = normalizeTask({
      ...baseInput,
      status: "active",
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
      pausedAt: 50_000,
    }, 0, "restore")
    expect(active.pauseReason).toBeUndefined()
    expect(active.pauseProviderID).toBeUndefined()
    expect(active.pausedAt).toBeUndefined()

    const otherReason = normalizeTask({
      ...baseInput,
      status: "paused",
      pauseReason: "manual",
      pauseProviderID: "openai",
      pausedAt: 50_000,
    }, 0, "restore")
    expect(otherReason.pauseReason).toBeUndefined()
    expect(otherReason.pauseProviderID).toBeUndefined()
    expect(otherReason.pausedAt).toBeUndefined()

    const done = normalizeTask({
      ...baseInput,
      status: "done",
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
      pausedAt: 50_000,
    }, 0, "restore")
    expect(done.pauseReason).toBeUndefined()
  })

  it("drops malformed provider and pausedAt values", () => {
    const restored = normalizeTask({
      ...baseInput,
      status: "paused",
      pauseReason: "quota-exhausted",
      pauseProviderID: "x".repeat(129),
      pausedAt: -1,
    }, 0, "restore")
    expect(restored.pauseProviderID).toBeUndefined()
    expect(restored.pausedAt).toBeUndefined()

    const wrongTypes = normalizeTask({
      ...baseInput,
      status: "paused",
      pauseReason: "quota-exhausted",
      pauseProviderID: 42,
      pausedAt: "soon",
    } as never, 0, "restore")
    expect(wrongTypes.pauseProviderID).toBeUndefined()
    expect(wrongTypes.pausedAt).toBeUndefined()
  })
})

describe("scheduled prompt main quota pause handling", () => {
  const createService = (
    stored: ScheduledTask[],
    prompt: () => void,
    options: {
      quotaGuard?: (task: ScheduledTask) => Promise<{ pause?: boolean; action?: string; reason?: string; providerID?: string } | undefined>
      onRun?: (event: { taskID: string; title: string; status: string; reason: string; sessionID?: string }) => void
    } = {},
  ) => {
    const storage = {
      value: stored,
      set(tasks: ScheduledTask[]) { this.value = tasks },
    }
    const client = {
      session: {
        get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
        active: async () => ({}),
        list: async () => ({ data: [], cursor: {} }),
        inbox: { list: async () => [] },
        fork: async () => ({ id: "child" }),
        prompt: async () => { prompt(); return {} },
        message: { list: async () => [] },
      },
    }
    const service = createScheduledPromptsMain({
      storage: storage as never,
      endpoints: new Map([["server", client]]) as never,
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 950_000,
      quotaGuard: options.quotaGuard,
      onRun: options.onRun,
    })
    return { service, storage }
  }

  it("manually resumes a quota-paused interval task without replaying missed runs", () => {
    const { service } = createService([quotaPausedTask()], () => {})
    service.pause({ id: "task-1", paused: false })
    const resumed = service.list()[0]
    expect(resumed.status).toBe("active")
    expect(resumed.pauseReason).toBeUndefined()
    expect(resumed.pauseProviderID).toBeUndefined()
    expect(resumed.pausedAt).toBeUndefined()
    expect(resumed.nextDueAt).toBe(1_000_000)
    service.dispose()
  })

  it("manually pausing a quota-paused task clears the quota fields", () => {
    const { service } = createService([quotaPausedTask()], () => {})
    service.pause({ id: "task-1", paused: true })
    const paused = service.list()[0]
    expect(paused.status).toBe("paused")
    expect(paused.pauseReason).toBeUndefined()
    expect(paused.pauseProviderID).toBeUndefined()
    expect(paused.pausedAt).toBeUndefined()
    service.dispose()
  })

  it("rejects runNow for a quota-paused task with zero prompt sends", async () => {
    let prompts = 0
    const { service } = createService([quotaPausedTask()], () => { prompts++ })
    await expect(service.runNow({ id: "task-1" })).rejects.toThrow(/only active tasks/)
    expect(prompts).toBe(0)
    expect(service.list()[0]).toMatchObject({
      status: "paused",
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
    })
    service.dispose()
  })

  it("pauses a due task on tick before dispatch and does not duplicate the pause on duplicate ticks", async () => {
    let prompts = 0
    const events: Array<{ taskID: string; title: string; status: string; reason: string; sessionID?: string }> = []
    const quotaGuard = vi.fn(async () => ({
      pause: true, action: "pause", reason: "quota-exhausted", providerID: "openai",
    }))
    const { service } = createService(
      [task({ nextDueAt: 1_000_000 })],
      () => { prompts++ },
      { quotaGuard, onRun: (event) => events.push(event) },
    )
    await Promise.all([service.tick(1_000_000), service.tick(1_000_000)])
    await service.tick(1_000_000)
    expect(prompts).toBe(0)
    expect(quotaGuard).toHaveBeenCalledTimes(1)
    expect(events).toEqual([{
      taskID: "task-1", title: "Task", status: "paused", reason: "quota-exhausted", sessionID: "target",
    }])
    expect(service.list()[0]).toMatchObject({
      status: "paused",
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
      pausedAt: 1_000_000,
    })
    service.dispose()
  })

  it("pauses runNow before any cadence change and sends zero prompts", async () => {
    let prompts = 0
    const events: Array<{ taskID: string; title: string; status: string; reason: string; sessionID?: string }> = []
    const { service } = createService(
      [task({ nextDueAt: 2_000_000 })],
      () => { prompts++ },
      {
        quotaGuard: async () => ({ pause: true, action: "pause", reason: "quota-exhausted", providerID: "openai" }),
        onRun: (event) => events.push(event),
      },
    )
    await expect(service.runNow({ id: "task-1" })).resolves.toEqual({
      status: "paused", reason: "quota-exhausted",
    })
    expect(prompts).toBe(0)
    expect(events).toEqual([{
      taskID: "task-1", title: "Task", status: "paused", reason: "quota-exhausted", sessionID: "target",
    }])
    expect(service.list()[0]).toMatchObject({
      status: "paused",
      pauseReason: "quota-exhausted",
      pauseProviderID: "openai",
      pausedAt: 950_000,
      nextDueAt: 2_000_000,
    })
    service.dispose()
  })

  it("allows dispatch when the quota guard returns undefined on tick", async () => {
    let prompts = 0
    const { service } = createService(
      [task({ nextDueAt: 1_000_000 })],
      () => { prompts++ },
      { quotaGuard: async () => undefined },
    )
    await service.tick(1_000_000)
    expect(prompts).toBe(1)
    expect(service.list()[0].status).toBe("active")
    service.dispose()
  })

  it("allows dispatch when the quota guard throws on runNow", async () => {
    let prompts = 0
    const { service } = createService(
      [task({ nextDueAt: 2_000_000 })],
      () => { prompts++ },
      { quotaGuard: async () => { throw new Error("guard unavailable") } },
    )
    await expect(service.runNow({ id: "task-1" })).resolves.toMatchObject({ status: "queued" })
    expect(prompts).toBe(1)
    service.dispose()
  })

  it("proceeds to dispatch once when the guard reports an activation", async () => {
    let prompts = 0
    const { service } = createService(
      [task({ nextDueAt: 2_000_000 })],
      () => { prompts++ },
      {
        quotaGuard: async () => ({
          pause: false, action: "activate", reason: "eligible-account", providerID: "openai",
        }),
      },
    )
    await expect(service.runNow({ id: "task-1" })).resolves.toMatchObject({ status: "queued" })
    expect(prompts).toBe(1)
    expect(service.list()[0].status).toBe("active")
    service.dispose()
  })

  it("does not evaluate the quota guard for tasks that are not due on tick", async () => {
    let prompts = 0
    const quotaGuard = vi.fn(async () => ({ pause: true, providerID: "openai" }))
    const { service } = createService(
      [task({ nextDueAt: 2_000_000 })],
      () => { prompts++ },
      { quotaGuard },
    )
    await service.tick(1_000_000)
    expect(quotaGuard).not.toHaveBeenCalled()
    expect(prompts).toBe(0)
    expect(service.list()[0].status).toBe("active")
    service.dispose()
  })
})

describe("createScheduledQuotaGuard", () => {
  const guardTask = {
    serverID: "server",
    targetSessionID: "target",
    taskSessionID: "task-session",
  } as ScheduledTask

  it("reads the provider from the task session model and calls the prepare RPC", async () => {
    const prepare = vi.fn(async () => ({
      pause: true, action: "pause", providerID: "openai", reason: "quota-exhausted",
    }))
    const rpc = vi.fn((contract: unknown) => {
      expect(contract).toBe(ProviderUsage)
      return { failoverPrepareScheduled: prepare }
    })
    const get = vi.fn(async () => ({ model: { providerID: "openai", id: "gpt-x" } }))
    const clientFor = vi.fn(() => ({ session: { get }, rpc }))
    const guard = createScheduledQuotaGuard(clientFor as never)
    await expect(guard(guardTask)).resolves.toEqual({
      pause: true, action: "pause", reason: "quota-exhausted", providerID: "openai",
    })
    expect(clientFor).toHaveBeenCalledWith("server")
    expect(get).toHaveBeenCalledWith({ sessionID: "task-session" })
    expect(prepare).toHaveBeenCalledWith({ providerID: "openai" })
  })

  it("falls back to the nested session data model and the target session", async () => {
    const prepare = vi.fn(async () => ({ pause: false, action: "none", reason: "source-available" }))
    const get = vi.fn(async () => ({ data: { model: { providerID: "anthropic" } } }))
    const guard = createScheduledQuotaGuard((() => ({
      session: { get },
      rpc: () => ({ failoverPrepareScheduled: prepare }),
    })) as never)
    const result = await guard({ ...guardTask, taskSessionID: undefined } as ScheduledTask)
    expect(get).toHaveBeenCalledWith({ sessionID: "target" })
    expect(prepare).toHaveBeenCalledWith({ providerID: "anthropic" })
    await expect(result).toEqual({
      pause: false, action: "none", reason: "source-available", providerID: "anthropic",
    })
  })

  it("returns undefined without a usable provider attribution", async () => {
    const rpc = vi.fn(() => ({ failoverPrepareScheduled: vi.fn(async () => ({})) }))
    for (const session of [{}, { model: {} }, { model: { providerID: "  " } }, { model: { providerID: 42 } }, null]) {
      const guard = createScheduledQuotaGuard((() => ({
        session: { get: async () => session },
        rpc,
      })) as never)
      await expect(guard(guardTask)).resolves.toBeUndefined()
    }
    expect(rpc).not.toHaveBeenCalled()
  })

  it("returns undefined when rpc is missing or throws", async () => {
    const session = { model: { providerID: "openai" } }
    const missingRpc = createScheduledQuotaGuard((() => ({
      session: { get: async () => session },
    })) as never)
    await expect(missingRpc(guardTask)).resolves.toBeUndefined()

    const throwingRpc = createScheduledQuotaGuard((() => ({
      session: { get: async () => session },
      rpc: () => { throw new Error("rpc unavailable") },
    })) as never)
    await expect(throwingRpc(guardTask)).resolves.toBeUndefined()

    const throwingPrepare = createScheduledQuotaGuard((() => ({
      session: { get: async () => session },
      rpc: () => ({
        failoverPrepareScheduled: async () => { throw new Error("prepare unavailable") },
      }),
    })) as never)
    await expect(throwingPrepare(guardTask)).resolves.toBeUndefined()
  })
})
