import { describe, expect, it } from "vitest"
import {
  accountQuotaState,
  decideProviderFailover,
} from "../src/provider-usage/failover-decision"
import {
  normalizeProviderFailoverPolicy,
  type ProviderFailoverPolicy,
} from "../src/provider-usage/failover-policy"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"

const NOW = 1_900_000_000

function account(overrides: Partial<ProviderUsageAccount> = {}): ProviderUsageAccount {
  return {
    id: "acct-a",
    providerID: "openai",
    label: "A",
    email: "",
    active: true,
    ok: true,
    planType: "plus",
    limitReached: false,
    authStatus: "ok",
    fetchedAt: NOW - 5,
    windows: [{ remainingPercent: 50, resetAt: NOW + 3_600 }],
    ...overrides,
  }
}

const exhausted = (overrides: Partial<ProviderUsageAccount> = {}) => account({
  limitReached: true,
  windows: [{ remainingPercent: 40, resetAt: NOW + 7_200 }, { remainingPercent: 0, resetAt: NOW + 3_600 }],
  ...overrides,
})

const available = (id: string, overrides: Partial<ProviderUsageAccount> = {}) => account({
  id,
  active: false,
  windows: [{ remainingPercent: 80, resetAt: NOW + 3_600 }],
  ...overrides,
})

function policy(overrides: Partial<ProviderFailoverPolicy> = {}): ProviderFailoverPolicy {
  return normalizeProviderFailoverPolicy({
    version: 1,
    providerID: "openai",
    accountSwitchEnabled: false,
    accountOrder: [],
    pauseScheduledPrompts: false,
    fallbackMode: "stop",
    ...overrides,
  })
}

describe("accountQuotaState", () => {
  it("marks exhausted only from fresh ok data with limitReached or a zero window", () => {
    expect(accountQuotaState(exhausted(), NOW)).toBe("exhausted")
    expect(accountQuotaState(account({
      windows: [{ remainingPercent: 20 }, { remainingPercent: 0 }],
    }), NOW)).toBe("exhausted")
    expect(accountQuotaState(account({
      primary: { remainingPercent: 0 },
      windows: undefined,
    }), NOW)).toBe("exhausted")
  })

  it("marks available only with a known positive window and no zero window", () => {
    expect(accountQuotaState(account(), NOW)).toBe("available")
    expect(accountQuotaState(account({
      windows: [{ remainingPercent: 10 }],
      primary: { remainingPercent: 90 },
    }), NOW)).toBe("available")
  })

  it("is unknown for missing windows or remaining values", () => {
    expect(accountQuotaState(account({ windows: [] }), NOW)).toBe("unknown")
    expect(accountQuotaState(account({ windows: [{}] }), NOW)).toBe("unknown")
    expect(accountQuotaState(account({ windows: undefined, primary: undefined, secondary: undefined }), NOW)).toBe("unknown")
    expect(accountQuotaState(undefined, NOW)).toBe("unknown")
  })

  it("is unknown for stale, future, missing fetchedAt, failed reads and expired auth", () => {
    expect(accountQuotaState(exhausted({ fetchedAt: NOW - 16 }), NOW)).toBe("unknown")
    expect(accountQuotaState(exhausted({ fetchedAt: NOW - 15 }), NOW)).toBe("exhausted")
    expect(accountQuotaState(exhausted({ fetchedAt: NOW + 1 }), NOW)).toBe("unknown")
    expect(accountQuotaState(exhausted({ fetchedAt: undefined }), NOW)).toBe("unknown")
    expect(accountQuotaState(exhausted({ ok: false }), NOW)).toBe("unknown")
    expect(accountQuotaState(exhausted({ authStatus: "expired" }), NOW)).toBe("unknown")
    expect(accountQuotaState(exhausted({ authStatus: "required" }), NOW)).toBe("unknown")
    expect(accountQuotaState(exhausted({ authStatus: "unknown" }), NOW)).toBe("unknown")
  })

  it("honors a custom max age", () => {
    const stale = available("acct-b", { fetchedAt: NOW - 60 })
    expect(accountQuotaState(stale, NOW)).toBe("unknown")
    expect(accountQuotaState(stale, NOW, 60)).toBe("available")
    expect(accountQuotaState(stale, NOW, 61)).toBe("available")
  })
})

describe("decideProviderFailover quota gating", () => {
  it("does nothing for unknown quota (missing, stale or auth-expired)", () => {
    const unknownSource = account({ windows: undefined, fetchedAt: undefined })
    expect(decideProviderFailover({
      policy: policy({ accountSwitchEnabled: true, accountOrder: ["acct-b"] }),
      accounts: [unknownSource, available("acct-b")],
      nowSec: NOW,
    })).toEqual({ action: "none", providerID: "openai", reason: "unknown-quota" })

    const staleSource = exhausted({ fetchedAt: NOW - 120 })
    expect(decideProviderFailover({
      accounts: [staleSource, available("acct-b")],
      nowSec: NOW,
    })).toMatchObject({ action: "none", reason: "unknown-quota" })

    const expiredSource = exhausted({ authStatus: "expired" })
    expect(decideProviderFailover({
      accounts: [expiredSource, available("acct-b")],
      nowSec: NOW,
    })).toMatchObject({ action: "none", reason: "unknown-quota" })
  })

  it("does nothing when the source account still has quota", () => {
    expect(decideProviderFailover({
      policy: policy({ accountSwitchEnabled: true, accountOrder: ["acct-b"] }),
      accounts: [account(), available("acct-b")],
      nowSec: NOW,
    })).toEqual({ action: "none", providerID: "openai", reason: "source-available" })
  })

  it("does nothing when there is no source account", () => {
    expect(decideProviderFailover({
      policy: policy(),
      accounts: [available("acct-b")],
      nowSec: NOW,
    })).toEqual({ action: "none", providerID: "openai", reason: "unknown-quota" })
  })

  it("resolves the source by id before the active account", () => {
    const activeOther = available("acct-x", { active: true })
    const namedSource = exhausted({ id: "acct-a", active: false })
    expect(decideProviderFailover({
      accounts: [activeOther, namedSource],
      sourceAccountID: "acct-a",
      nowSec: NOW,
    })).toMatchObject({ action: "stop", providerID: "openai", reason: "no-policy" })
  })
})

describe("decideProviderFailover same-account candidates", () => {
  it("picks the first available account in configured order, unsupported by default", () => {
    const decision = decideProviderFailover({
      policy: policy({ accountSwitchEnabled: true, accountOrder: ["acct-b", "acct-c"] }),
      accounts: [exhausted(), available("acct-b"), available("acct-c")],
      nowSec: NOW,
    })
    expect(decision).toEqual({
      action: "same-account",
      providerID: "openai",
      accountID: "acct-b",
      supported: false,
      reason: "eligible-account",
    })
  })

  it("prioritizes a Plus candidate over a Free candidate listed earlier", () => {
    const decision = decideProviderFailover({
      policy: policy({ accountSwitchEnabled: true, accountOrder: ["acct-free", "acct-plus"] }),
      accounts: [
        exhausted(),
        available("acct-free", { planType: "free", windows: [{ remainingPercent: 95 }] }),
        available("acct-plus", { planType: "plus", windows: [{ remainingPercent: 10 }] }),
      ],
      nowSec: NOW,
    })
    expect(decision).toMatchObject({ action: "same-account", accountID: "acct-plus", supported: false })
  })

  it("reports supported only when binding capability is explicitly true", () => {
    const decision = decideProviderFailover({
      policy: policy({ accountSwitchEnabled: true, accountOrder: ["acct-b"] }),
      accounts: [exhausted(), available("acct-b")],
      sameProviderAccountBinding: true,
      nowSec: NOW,
    })
    expect(decision).toMatchObject({ action: "same-account", accountID: "acct-b", supported: true })
  })

  it("skips exhausted, stale, auth-expired and source accounts in order", () => {
    const decision = decideProviderFailover({
      policy: policy({
        accountSwitchEnabled: true,
        accountOrder: ["acct-a", "acct-b", "acct-c", "acct-d", "acct-e"],
      }),
      accounts: [
        exhausted(),
        exhausted({ id: "acct-b", active: false }),
        available("acct-c", { fetchedAt: NOW - 120 }),
        available("acct-d", { authStatus: "expired" }),
        available("acct-e"),
      ],
      nowSec: NOW,
    })
    expect(decision).toMatchObject({ action: "same-account", accountID: "acct-e", supported: false })
  })

  it("does not consider same-account switching when it is disabled", () => {
    const decision = decideProviderFailover({
      policy: policy({ accountSwitchEnabled: false, accountOrder: ["acct-b"] }),
      accounts: [exhausted(), available("acct-b")],
      nowSec: NOW,
    })
    expect(decision).toMatchObject({ action: "stop", reason: "account-switch-disabled" })
  })
})

describe("decideProviderFailover fallback", () => {
  const presetDestination = { providerID: "anthropic", modelID: "claude-x", variant: "high" }

  it("uses the exact preset destination when available", () => {
    const decision = decideProviderFailover({
      policy: policy({ fallbackMode: "preset", destination: presetDestination }),
      accounts: [exhausted()],
      nowSec: NOW,
    })
    expect(decision).toMatchObject({ action: "preset", destination: presetDestination })
    if (decision.action === "preset") {
      expect(decision.destination).not.toBe(presetDestination)
      decision.destination.modelID = "mutated"
      expect(presetDestination.modelID).toBe("claude-x")
    }
  })

  it("uses the preset after account switching finds no eligible account", () => {
    expect(decideProviderFailover({
      policy: policy({
        accountSwitchEnabled: true,
        accountOrder: ["acct-b"],
        fallbackMode: "preset",
        destination: presetDestination,
      }),
      accounts: [exhausted(), exhausted({ id: "acct-b", active: false })],
      nowSec: NOW,
    })).toMatchObject({ action: "preset", destination: presetDestination })
  })

  it("asks when the preset is unavailable or missing", () => {
    expect(decideProviderFailover({
      policy: policy({ fallbackMode: "preset", destination: presetDestination }),
      accounts: [exhausted()],
      destinationAvailable: false,
      nowSec: NOW,
    })).toEqual({ action: "ask", providerID: "openai", reason: "preset-unavailable" })

    const missingDestination = {
      ...policy(),
      fallbackMode: "preset" as const,
      destination: undefined,
    } as ProviderFailoverPolicy
    expect(decideProviderFailover({
      policy: missingDestination,
      accounts: [exhausted()],
      nowSec: NOW,
    })).toEqual({ action: "ask", providerID: "openai", reason: "preset-unavailable" })
  })

  it("asks in ask mode", () => {
    expect(decideProviderFailover({
      policy: policy({ fallbackMode: "ask" }),
      accounts: [exhausted()],
      nowSec: NOW,
    })).toMatchObject({ action: "ask", providerID: "openai" })
  })

  it("stops with no-policy and the earliest future source reset", () => {
    expect(decideProviderFailover({
      accounts: [exhausted()],
      nowSec: NOW,
    })).toEqual({
      action: "stop",
      providerID: "openai",
      reason: "no-policy",
      resetAt: NOW + 3_600,
    })
  })

  it("stops with account-switch-disabled when switching is off", () => {
    expect(decideProviderFailover({
      policy: policy({ accountSwitchEnabled: false, fallbackMode: "stop" }),
      accounts: [exhausted()],
      nowSec: NOW,
    })).toMatchObject({ action: "stop", reason: "account-switch-disabled", resetAt: NOW + 3_600 })
  })

  it("stops with no-eligible-account when switching is on but none qualify", () => {
    expect(decideProviderFailover({
      policy: policy({
        accountSwitchEnabled: true,
        accountOrder: ["acct-b"],
        fallbackMode: "stop",
      }),
      accounts: [exhausted(), available("acct-b", { fetchedAt: NOW - 120 })],
      nowSec: NOW,
    })).toMatchObject({ action: "stop", reason: "no-eligible-account", resetAt: NOW + 3_600 })
  })

  it("omits resetAt when no source window has a future reset", () => {
    const decision = decideProviderFailover({
      accounts: [account({
        limitReached: true,
        windows: [{ remainingPercent: 0, resetAt: NOW - 10 }],
      })],
      nowSec: NOW,
    })
    expect(decision).toEqual({ action: "stop", providerID: "openai", reason: "no-policy" })
    expect("resetAt" in decision).toBe(false)
  })

  it("does not mutate its inputs", () => {
    const inputPolicy = policy({
      accountSwitchEnabled: true,
      accountOrder: ["acct-b"],
      fallbackMode: "preset",
      destination: presetDestination,
    })
    const accounts = [exhausted(), available("acct-b")]
    const policySnapshot = structuredClone(inputPolicy)
    const accountsSnapshot = structuredClone(accounts)
    decideProviderFailover({ policy: inputPolicy, accounts, nowSec: NOW })
    expect(inputPolicy).toEqual(policySnapshot)
    expect(accounts).toEqual(accountsSnapshot)
  })
})
