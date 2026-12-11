import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"
import { findResetEvents, parseResetSnapshot, resetLabel, resetSnapshot } from "../src/provider-usage/reset-events"

const account = (overrides: Partial<ProviderUsageAccount> = {}): ProviderUsageAccount => ({
  id: "account-a",
  label: "Account A",
  email: "person@example.com",
  active: false,
  ok: true,
  planType: "plus",
  limitReached: false,
  authStatus: "ok",
  fetchedAt: 1_800_000_000,
  primary: { resetAt: 1_800_000_000 },
  secondary: { resetAt: 1_900_000_000 },
  ...overrides,
})

describe("provider usage reset events", () => {
  const previous = { "account-a": { primary: 1_800_000_000, secondary: 1_900_000_000 } }

  it("does not alert on initial data, unchanged or future reset changes, or failed accounts", () => {
    expect(findResetEvents({}, [account()])).toEqual([])
    expect(findResetEvents(previous, [account()])).toEqual([])
    expect(findResetEvents(previous, [account({
      primary: { resetAt: 1_800_030_000 },
      fetchedAt: 1_800_000_000,
    })])).toEqual([])
    expect(findResetEvents(previous, [account({
      ok: false,
      primary: { resetAt: 1_800_018_000 },
      fetchedAt: 1_800_000_001,
    })])).toEqual([])
  })

  it("alerts only after the old timestamp passed and a later timestamp is reported", () => {
    expect(findResetEvents(previous, [account({
      fetchedAt: 1_800_000_001,
      primary: { resetAt: 1_800_018_000 },
    })])).toEqual([{ accountID: "account-a", window: "primary" }])
  })

  it("preserves known timestamps when an account or quota window is unavailable", () => {
    expect(resetSnapshot([account({
      ok: false,
      primary: undefined,
      secondary: undefined,
    })], previous)).toEqual(previous)
    expect(resetSnapshot([account({ primary: undefined })], previous)).toEqual({
      "account-a": { primary: 1_800_000_000, secondary: 1_900_000_000 },
    })
  })

  it("stores only account IDs and finite reset timestamps, and parses malformed storage defensively", () => {
    expect(resetSnapshot([account()])).toEqual({
      "account-a": { primary: 1_800_000_000, secondary: 1_900_000_000 },
    })
    expect(parseResetSnapshot(JSON.stringify({
      "account-a": { primary: 123, secondary: "invalid", credential: "secret" },
      broken: "not-a-window",
      __proto__: { primary: 3 },
    }))).toEqual({ "account-a": { primary: 123 } })
    expect(parseResetSnapshot("{")).toEqual({})
    expect(parseResetSnapshot(null)).toEqual({})
  })

  it("retains the source reset labels and resilient local-storage refresh wiring", () => {
    expect(resetLabel("primary")).toBe("janela de 5 horas")
    expect(resetLabel("secondary")).toBe("janela semanal")
    const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
    expect(gui).toContain("parseResetSnapshot")
    expect(gui).toContain("findResetEvents(previous, result.accounts)")
    expect(gui).toContain("localStorage.setItem")
  })
})
