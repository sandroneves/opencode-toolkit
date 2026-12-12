import assert from "node:assert/strict"
import { test } from "vitest"
import type { AnalyticsStats } from "../src/provider-usage/analytics"
import { ProviderUsage } from "../src/provider-usage/rpc"
import { createProviderUsageHandlers } from "../src/provider-usage/server"

const stats: AnalyticsStats = {
  range: { from: 1, to: 2 },
  sessions: 1,
  tokens: { input: 3, output: 4, reasoning: 0, cache: { read: 0, write: 0 } },
  cost: 0.5,
  activity: [{ date: "2026-12-01", steps: 1 }],
  models: [],
}

function handlers(readAnalytics: (range: string, sessionID?: string) => Promise<AnalyticsStats>) {
  const integration = {
    get: async () => ({ data: { connections: [] } }),
    connection: { active: async () => undefined, resolve: async () => undefined },
  }
  return createProviderUsageHandlers({
    integration,
    activate: async () => {},
    readAnalytics: readAnalytics as never,
  })
}

test("analytics RPC schema avoids blocked JSON Schema patterns", () => {
  const sessionID = ProviderUsage.methods.analytics.input.properties.sessionID

  assert.ok(sessionID)
  assert.equal("pattern" in sessionID, false)
})

test("analytics handler calls the injected reader with a valid range and optional session", async () => {
  const calls: unknown[][] = []
  const result = await handlers(async (...args) => {
    calls.push(args)
    return stats
  }).analytics({ range: "7d", sessionID: "session-123" })

  assert.deepEqual(calls, [["7d", "session-123"]])
  assert.deepEqual(result, stats)
})

test("analytics handler accepts every supported range and omits an absent session", async () => {
  const calls: unknown[][] = []
  const handler = handlers(async (...args) => {
    calls.push(args)
    return stats
  })
  for (const range of ["today", "24h", "7d", "30d", "90d", "all"]) {
    await handler.analytics({ range })
  }
  assert.deepEqual(calls, [["today", undefined], ["24h", undefined], ["7d", undefined],
    ["30d", undefined], ["90d", undefined], ["all", undefined]])
})

test("analytics rejects invalid ranges and unsafe or oversized session IDs before reading", async () => {
  let reads = 0
  const handler = handlers(async () => {
    reads += 1
    return stats
  })
  await assert.rejects(handler.analytics({ range: "forever" }))
  await assert.rejects(handler.analytics({ range: "all", sessionID: "bad\nsession" }))
  await assert.rejects(handler.analytics({ range: "all", sessionID: "x".repeat(257) }))
  assert.equal(reads, 0)
})
