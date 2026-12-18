import { createRequire } from "node:module"
import { describe, expect, it } from "vitest"

const require = createRequire(import.meta.url)
const runtime = require("../gui/runtime/scheduled-prompts/main.js")

describe("scheduled prompt import integration", () => {
  it("pauses imported active tasks without session validation and preserves malformed rows", () => {
    const existingMalformed = { id: "future", schedule: { type: "future" } }
    const store = {
      value: { tasks: [existingMalformed] as unknown[] },
      set(value: { tasks: unknown[] }) { this.value = value },
    }
    const endpointCalls: string[] = []
    const service = runtime.createScheduledPromptsMain({
      storage: runtime.scheduledTaskStorage(store),
      endpoints: new Map([["server", {
        session: {
          get: async ({ sessionID }: { sessionID: string }) => {
            endpointCalls.push(sessionID)
            throw new Error("must not validate imported tasks")
          },
        },
      }]]),
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })
    const imported = {
      id: "imported-task",
      title: "Imported task",
      promptRef: { promptId: "saved-prompt", variables: { name: "Ada" } },
      serverID: "server",
      targetSessionID: "missing-but-not-validated",
      destination: "task",
      busyPolicy: "idle-only",
      schedule: { type: "interval", minutes: 30 },
      status: "active",
      nextDueAt: 90_000,
      createdAt: 42,
      taskSessionID: "task-session",
      history: [{ at: 1_000, status: "completed", reason: "legacy-run", sessionID: "old-session" }],
    }
    const malformed = { id: "malformed-import", title: "No prompt", status: "active" }
    const duplicate = { ...imported, title: "Duplicate import" }

    expect(service.importTasks([imported, malformed, duplicate])).toEqual({
      imported: 1,
      preserved: 2,
      paused: 1,
    })
    expect(service.list()).toEqual([expect.objectContaining({
      id: "imported-task",
      status: "paused",
      promptRef: imported.promptRef,
      targetSessionID: imported.targetSessionID,
      taskSessionID: "task-session",
      history: imported.history,
      nextDueAt: 90_000,
    })])
    expect(store.value.tasks).toEqual([
      expect.objectContaining({ id: "imported-task", status: "paused" }),
      existingMalformed,
      { ...malformed, status: "paused" },
      { ...duplicate, status: "paused" },
    ])
    expect(endpointCalls).toEqual([])
    service.dispose()

    const reopened = runtime.createScheduledPromptsMain({
      storage: runtime.scheduledTaskStorage(store),
      endpoints: new Map(),
      timers: { setInterval: () => 2, clearInterval: () => {} },
      now: () => 8_000,
    })
    expect(reopened.list()).toHaveLength(1)
    expect(reopened.list()[0]).toMatchObject({ id: "imported-task", status: "paused" })
    reopened.dispose()
  })

  it("does not let recovery validation bypass an unrecognized task ID collision", () => {
    const store = {
      value: { tasks: [{ id: "imported-task", title: "Unrecognized legacy row" }] as unknown[] },
      set(value: { tasks: unknown[] }) { this.value = value },
    }
    const service = runtime.createScheduledPromptsMain({
      storage: runtime.scheduledTaskStorage(store),
      endpoints: new Map(),
      timers: { setInterval: () => 1, clearInterval: () => {} },
      now: () => 8_000,
    })
    const imported = {
      id: "imported-task",
      title: "Imported task",
      promptRef: { promptId: "saved-prompt" },
      serverID: "server",
      targetSessionID: "session",
      schedule: { type: "interval", minutes: 30 },
    }

    expect(() => service.validateImportTasks([imported], { allowExisting: true }))
      .toThrow("invalid imported task")
    service.dispose()
  })
})
