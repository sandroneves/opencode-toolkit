import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { test } from "vitest"
import {
  aggregateSessionUsage,
  filterModelUsage,
  hasModelConsumption,
  parseStoredMessage,
  periodBounds,
  processedTokens,
  sessionContextIDs,
  type AnalyticsModel,
} from "../src/provider-usage/analytics"
import { readAnalyticsFromDatabase } from "../src/provider-usage/analytics-reader"

test("periodBounds handles local calendar ranges, rolling 24h, and all-time", () => {
  const now = new Date(2026, 11, 9, 15, 30).getTime()
  assert.deepEqual(periodBounds("today", now), {
    from: new Date(2026, 11, 9, 0, 0).getTime(),
    to: now,
  })
  assert.deepEqual(periodBounds("7d", now), {
    from: new Date(2026, 11, 3, 0, 0).getTime(),
    to: now,
  })
  assert.deepEqual(periodBounds("30d", now), {
    from: new Date(2026, 10, 10, 0, 0).getTime(),
    to: now,
  })
  assert.deepEqual(periodBounds("90d", now), {
    from: new Date(2026, 8, 11, 0, 0).getTime(),
    to: now,
  })
  assert.deepEqual(periodBounds("24h", now), { from: now - 86_400_000, to: now })
  assert.deepEqual(periodBounds("all", now), {})
})

test("stored message parsing restores type and session context includes descendants", () => {
  assert.deepEqual(parseStoredMessage('{"time":{"created":1}}', "assistant"), {
    time: { created: 1 },
    type: "assistant",
  })
  assert.throws(() => parseStoredMessage("{", "assistant"))
  assert.deepEqual(
    sessionContextIDs([
      { id: "root" },
      { id: "child", parentID: "root" },
      { id: "grandchild", parentID: "child" },
      { id: "unrelated" },
    ], "root"),
    ["root", "child", "grandchild"],
  )
})

test("model helpers filter providers and count every token bucket", () => {
  const models: AnalyticsModel[] = [
    {
      model: { providerID: "openai", id: "gpt-test" },
      steps: 1,
      cost: 0,
      tokens: { input: 10, output: 20, reasoning: 5, cache: { read: 30, write: 4 } },
    },
    {
      model: { providerID: "anthropic", id: "claude" },
      steps: 0,
      cost: 0,
      tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
    },
  ]
  assert.deepEqual(filterModelUsage(models, "all"), models)
  assert.deepEqual(filterModelUsage(models, "openai"), [models[0]])
  assert.equal(processedTokens(models[0].tokens), 69)
  assert.equal(hasModelConsumption(models[1]), false)
  assert.equal(hasModelConsumption({ ...models[1], unpricedTokens: 1 }), true)
})

test("aggregation counts assistant usage, unpriced tokens, providers, sessions, and model-days", () => {
  const stats = aggregateSessionUsage([
    {
      info: { id: "session-a", title: " Focused session " },
      messages: [
        {
          type: "assistant",
          time: { created: Date.parse("2026-12-08T10:00:00Z") },
          model: { providerID: "openai", id: "gpt-5" },
          cost: 0.25,
          tokens: { input: 10, output: 5, reasoning: 2, cache: { read: 4, write: 1 } },
        },
        {
          type: "assistant",
          time: { created: Date.parse("2026-12-08T11:00:00Z") },
          model: { providerID: "openai", id: "gpt-5" },
          tokens: { input: 20, output: 10, cache: { read: 5 } },
        },
        {
          type: "user",
          time: { created: Date.parse("2026-12-08T12:00:00Z") },
          model: { providerID: "openai", id: "gpt-5" },
          cost: 100,
        },
      ],
    },
    {
      info: { id: "session-b" },
      messages: [{
        type: "assistant",
        time: { created: Date.parse("2026-12-09T08:00:00Z") },
        model: { providerID: "anthropic", id: "claude" },
        cost: 1,
        tokens: { input: 100, output: 50, reasoning: 10, cache: { read: 20, write: 5 } },
      }],
    },
  ], "all", Date.parse("2026-12-10T00:00:00Z"))

  assert.equal(stats.sessions, 2)
  assert.deepEqual(stats.providerSessions, { openai: 1, anthropic: 1 })
  assert.equal(stats.cost, 1.25)
  assert.deepEqual(stats.tokens, {
    input: 130, output: 65, reasoning: 12, cache: { read: 29, write: 6 },
  })
  const openai = stats.models.find((item) => item.model.providerID === "openai")
  assert.equal(openai?.steps, 2)
  assert.equal(openai?.unpricedTokens, 35)
  assert.deepEqual(stats.activity, [{ date: "2026-12-08", steps: 2 }, { date: "2026-12-09", steps: 1 }])
  assert.deepEqual(stats.sessionOptions, [
    { id: "session-a", title: "Focused session" },
    { id: "session-b", title: "Sessão ession-b" },
  ])
  assert.equal(stats.modelDays?.length, 2)
})

test("SQLite reader is read-only, ignores malformed JSON, and scopes to session descendants", async () => {
  const directory = mkdtempSync(join(tmpdir(), "provider-usage-analytics-"))
  const path = join(directory, "fixture.db")
  const originalDatabase = process.env.OPENCODE_DB
  const db = new DatabaseSync(path)
  db.exec(`
    CREATE TABLE session_v2 (id TEXT, title TEXT, parent_id TEXT, time_updated INTEGER);
    CREATE TABLE session_message (id TEXT, session_id TEXT, type TEXT, data TEXT, time_created INTEGER);
    INSERT INTO session_v2 VALUES
      ('root', 'Root session', NULL, 3),
      ('child', 'Child session', 'root', 2),
      ('other', 'Other session', NULL, 1);
    INSERT INTO session_message VALUES
      (1, 'root', 'assistant', '{"time":{"created":1800000000000},"model":{"providerID":"openai","id":"gpt-5"},"tokens":{"input":4}}', 1800000000000),
      (2, 'child', 'assistant', '{malformed', 1800000000000),
      (3, 'child', 'assistant', '{"time":{"created":1800000000000},"model":{"providerID":"openai","id":"gpt-5"},"cost":0.5,"tokens":{"output":6}}', 1800000000000),
      (4, 'other', 'assistant', '{"time":{"created":1800000000000},"model":{"providerID":"anthropic","id":"claude"},"cost":10}', 1800000000000),
      (5, 'root', 'user', '{"time":{"created":1800000000000},"model":{"providerID":"openai","id":"ignored"},"cost":100}', 1800000000000);
  `)
  db.close()
  process.env.OPENCODE_DB = path

  try {
    const stats = await readAnalyticsFromDatabase("all", "root", 1_800_000_000_000)
    assert.equal(stats.sessions, 2)
    assert.equal(stats.cost, 0.5)
    assert.equal(stats.models.length, 1)
    assert.equal(stats.models[0].steps, 2)
    assert.deepEqual(stats.sessionOptions, [
      { id: "child", title: "Child session" },
      { id: "other", title: "Other session" },
      { id: "root", title: "Root session" },
    ])

    const readOnly = new DatabaseSync(path, { readOnly: true })
    assert.throws(() => readOnly.exec("INSERT INTO session_v2 VALUES ('blocked', '', NULL, 0)"))
    readOnly.close()
    const verify = new DatabaseSync(path, { readOnly: true })
    assert.equal(verify.prepare("SELECT COUNT(*) AS count FROM session_v2").get()?.count, 3)
    verify.close()
  } finally {
    if (originalDatabase === undefined) delete process.env.OPENCODE_DB
    else process.env.OPENCODE_DB = originalDatabase
    rmSync(directory, { recursive: true, force: true })
  }
})

test("SQLite reader returns empty stats for missing databases and applies date range bounds", async () => {
  const originalDatabase = process.env.OPENCODE_DB
  const directory = mkdtempSync(join(tmpdir(), "provider-usage-analytics-missing-"))
  try {
    process.env.OPENCODE_DB = join(directory, "missing.db")
    assert.equal((await readAnalyticsFromDatabase("all", undefined, 1_800_000_000_000)).sessions, 0)
  } finally {
    if (originalDatabase === undefined) delete process.env.OPENCODE_DB
    else process.env.OPENCODE_DB = originalDatabase
    rmSync(directory, { recursive: true, force: true })
  }
})
