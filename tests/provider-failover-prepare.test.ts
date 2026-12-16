import { describe, expect, it, vi } from "vitest"
import { createProviderUsageHandlers } from "../src/provider-usage/server"
import { normalizeProviderFailoverPolicy, type ProviderFailoverPolicy } from "../src/provider-usage/failover-policy"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"

const nowSec = () => Math.floor(Date.now() / 1000)

function account(id: string, providerID = "openai", overrides: Partial<ProviderUsageAccount> = {}): ProviderUsageAccount {
  return {
    id,
    providerID,
    providerName: providerID,
    label: id,
    email: "",
    active: false,
    ok: true,
    planType: "",
    limitReached: false,
    authStatus: "ok",
    fetchedAt: nowSec() - 5,
    windows: [{ remainingPercent: 50, resetAt: nowSec() + 3_600 }],
    ...overrides,
  }
}

function exhaustedAccount(id: string, providerID = "openai", overrides: Partial<ProviderUsageAccount> = {}): ProviderUsageAccount {
  const resetAt = nowSec() + 3_600
  return account(id, providerID, {
    active: true,
    limitReached: true,
    windows: [
      { remainingPercent: 40, resetAt: nowSec() + 7_200 },
      { remainingPercent: 0, resetAt },
    ],
    ...overrides,
  })
}

function availableAccount(id: string, providerID = "openai", remainingPercent = 80, overrides: Partial<ProviderUsageAccount> = {}): ProviderUsageAccount {
  return account(id, providerID, {
    windows: [{ remainingPercent, resetAt: nowSec() + 3_600 }],
    ...overrides,
  })
}

function policy(providerID: string, overrides: Partial<ProviderFailoverPolicy> = {}): ProviderFailoverPolicy {
  return normalizeProviderFailoverPolicy({
    version: 1,
    providerID,
    accountSwitchEnabled: false,
    accountOrder: [],
    pauseScheduledPrompts: false,
    fallbackMode: "stop",
    ...overrides,
  })
}

function createHandlers(options: {
  accounts?: ProviderUsageAccount[]
  policies?: ProviderFailoverPolicy[]
  activate?: (input: { credentialID: string }) => Promise<unknown>
  readQuotaAccounts?: () => Promise<ProviderUsageAccount[]>
  integrationApi?: unknown
}) {
  const store = new Map<string, unknown>()
  if (options.policies?.length) {
    store.set("failover-policy.v1", { version: 1, policies: options.policies })
  }
  const get = vi.fn(async () => ({ data: { connections: [] } }))
  const api = options.integrationApi ?? {
    get,
    connection: {
      active: async () => ({ type: "credential" as const, id: "", method: "oauth" as const }),
      resolve: async () => ({ type: "oauth" as const, access: "token", metadata: {} }),
    },
  }
  const readQuotaAccounts = vi.fn(async () => options.accounts ?? [])
  const activate = vi.fn(options.activate ?? (async () => {}))
  const handlers = createProviderUsageHandlers({
    integration: api as never,
    activate: activate as never,
    readQuotaAccounts: (options.readQuotaAccounts ?? readQuotaAccounts) as never,
    storage: {
      get: async (key: string) => store.get(key),
      set: async (key: string, value: unknown) => { store.set(key, value) },
    },
  })
  return { handlers, activate, readQuotaAccounts, get }
}

describe("failoverPrepareScheduled", () => {
  it("returns setting-disabled without reading accounts or activating when both settings are off", async () => {
    const { handlers, activate, readQuotaAccounts, get } = createHandlers({
      accounts: [exhaustedAccount("acct-a"), availableAccount("acct-b")],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: " OpenAI " })).resolves.toEqual({
      pause: false, action: "none", providerID: "openai", reason: "setting-disabled",
    })
    expect(readQuotaAccounts).not.toHaveBeenCalled()
    expect(get).not.toHaveBeenCalled()
    expect(activate).not.toHaveBeenCalled()
  })

  it("returns unknown-attribution for an invalid provider without reading accounts", async () => {
    const { handlers, activate, readQuotaAccounts } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true })],
      accounts: [exhaustedAccount("acct-a")],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "  " })).resolves.toEqual({
      pause: false, action: "none", providerID: "", reason: "unknown-attribution",
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: 123 as never })).resolves.toMatchObject({
      pause: false, action: "none", reason: "unknown-attribution",
    })
    expect(readQuotaAccounts).not.toHaveBeenCalled()
    expect(activate).not.toHaveBeenCalled()
  })

  it("activates the first eligible account in configured order for a supported provider", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", {
        accountSwitchEnabled: true,
        accountOrder: ["acct-c", "acct-b"],
        pauseScheduledPrompts: true,
      })],
      accounts: [
        exhaustedAccount("acct-a"),
        availableAccount("acct-b", "openai", 95),
        availableAccount("acct-c", "openai", 10),
      ],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toEqual({
      pause: false, action: "activate", providerID: "openai", accountID: "acct-c", reason: "eligible-account",
    })
    expect(activate).toHaveBeenCalledTimes(1)
    expect(activate).toHaveBeenCalledWith({ credentialID: "acct-c" })
  })

  it("activates the available account with the most remaining quota when no order is configured", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true })],
      accounts: [
        exhaustedAccount("acct-a"),
        availableAccount("acct-b", "openai", 30),
        availableAccount("acct-c", "openai", 90),
      ],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toMatchObject({
      pause: false, action: "activate", accountID: "acct-c", reason: "eligible-account",
    })
    expect(activate).toHaveBeenCalledTimes(1)
  })

  it("prioritizes a Plus candidate over a Free candidate listed earlier in the configured order", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", {
        accountSwitchEnabled: true,
        accountOrder: ["acct-free", "acct-plus"],
      })],
      accounts: [
        exhaustedAccount("acct-a"),
        availableAccount("acct-free", "openai", 95, { planType: "free" }),
        availableAccount("acct-plus", "openai", 10, { planType: "plus" }),
      ],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toMatchObject({
      pause: false, action: "activate", accountID: "acct-plus", reason: "eligible-account",
    })
    expect(activate).toHaveBeenCalledWith({ credentialID: "acct-plus" })
  })

  it("prioritizes a Plus account over a Free account with more remaining quota when no order is configured", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true })],
      accounts: [
        exhaustedAccount("acct-a"),
        availableAccount("acct-free", "openai", 95, { planType: "free" }),
        availableAccount("acct-plus", "openai", 10, { planType: "plus" }),
      ],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toMatchObject({
      pause: false, action: "activate", accountID: "acct-plus", reason: "eligible-account",
    })
    expect(activate).toHaveBeenCalledTimes(1)
    expect(activate).toHaveBeenCalledWith({ credentialID: "acct-plus" })
  })

  it("clears the usage cache after a successful automatic activation", async () => {
    const originalFetch = globalThis.fetch
    let fetchCount = 0
    globalThis.fetch = (async (_input: unknown, init?: { headers?: Record<string, string> }) => {
      fetchCount++
      const authorization = init?.headers?.Authorization ?? ""
      const exhausted = authorization.includes("acct-a")
      return Response.json({
        plan_type: "plus",
        email: "",
        rate_limit: {
          limit_reached: exhausted,
          primary_window: {
            used_percent: exhausted ? 100 : 20,
            limit_window_seconds: 18_000,
            reset_at: nowSec() + 3_600,
          },
        },
      })
    }) as typeof fetch
    try {
      const connections = [
        { type: "credential" as const, id: "acct-a", label: "a@example.com", method: "oauth" as const },
        { type: "credential" as const, id: "acct-b", label: "b@example.com", method: "oauth" as const },
      ]
      const api = {
        get: async () => ({ data: { connections } }),
        connection: {
          active: async () => ({ type: "credential" as const, id: "acct-a", method: "oauth" as const }),
          resolve: async (connection: { id: string }) => ({
            type: "oauth" as const,
            access: `token-${connection.id}`,
            metadata: {},
          }),
        },
      }
      const activate = vi.fn(async () => {})
      const store = new Map<string, unknown>()
      store.set("failover-policy.v1", {
        version: 1,
        policies: [policy("openai", { accountSwitchEnabled: true })],
      })
      const handlers = createProviderUsageHandlers({
        integration: api as never,
        activate: activate as never,
        readQuotaAccounts: async () => [],
        storage: {
          get: async (key: string) => store.get(key),
          set: async (key: string, value: unknown) => { store.set(key, value) },
        },
      })
      await handlers.read()
      const fetchesAfterFirstRead = fetchCount
      expect(fetchesAfterFirstRead).toBeGreaterThan(0)
      await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toMatchObject({
        action: "activate", accountID: "acct-b",
      })
      expect(activate).toHaveBeenCalledTimes(1)
      expect(fetchCount).toBe(fetchesAfterFirstRead)
      await handlers.read()
      expect(fetchCount).toBeGreaterThan(fetchesAfterFirstRead)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("pauses with the earliest future reset when no eligible account remains and pause is enabled", async () => {
    const source = exhaustedAccount("acct-a")
    const earliestReset = source.windows![1].resetAt
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", {
        accountSwitchEnabled: true,
        accountOrder: ["acct-b"],
        pauseScheduledPrompts: true,
      })],
      accounts: [source, exhaustedAccount("acct-b", "openai", { active: false })],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toEqual({
      pause: true, action: "pause", providerID: "openai", reason: "quota-exhausted", resetAt: earliestReset,
    })
    expect(activate).not.toHaveBeenCalled()
  })

  it("returns no-eligible-account when no eligible account remains and pause is disabled", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true, accountOrder: ["acct-b"] })],
      accounts: [exhaustedAccount("acct-a"), exhaustedAccount("acct-b", "openai", { active: false })],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toEqual({
      pause: false, action: "none", providerID: "openai", reason: "no-eligible-account",
    })
    expect(activate).not.toHaveBeenCalled()
  })

  it("does nothing for a source with available quota", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true, pauseScheduledPrompts: true })],
      accounts: [availableAccount("acct-a", "openai", 50, { active: true }), availableAccount("acct-b")],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toEqual({
      pause: false, action: "none", providerID: "openai", reason: "source-available",
    })
    expect(activate).not.toHaveBeenCalled()
  })

  it("returns unknown-quota for stale quota after one fresh read", async () => {
    const stale = exhaustedAccount("acct-a", "openai", { fetchedAt: nowSec() - 120 })
    const { handlers, activate, readQuotaAccounts } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true, pauseScheduledPrompts: true })],
      accounts: [stale, availableAccount("acct-b", "openai", 80, { fetchedAt: nowSec() - 120 })],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toEqual({
      pause: false, action: "none", providerID: "openai", reason: "unknown-quota",
    })
    expect(readQuotaAccounts).toHaveBeenCalledTimes(2)
    expect(activate).not.toHaveBeenCalled()
  })

  it("returns unknown-quota when quota reads fail after one fresh read", async () => {
    const readQuotaAccounts = vi.fn(async () => { throw new Error("unavailable") })
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true, pauseScheduledPrompts: true })],
      readQuotaAccounts: readQuotaAccounts as never,
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toMatchObject({
      pause: false, action: "none", reason: "unknown-quota",
    })
    expect(readQuotaAccounts).toHaveBeenCalledTimes(2)
    expect(activate).not.toHaveBeenCalled()
  })

  it("returns unknown-attribution when a named account is not among the provider accounts", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true, pauseScheduledPrompts: true })],
      accounts: [exhaustedAccount("acct-a"), availableAccount("acct-b")],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai", accountID: "missing" })).resolves.toEqual({
      pause: false, action: "none", providerID: "openai", reason: "unknown-attribution",
    })
    expect(activate).not.toHaveBeenCalled()
  })

  it("pauses when every provider account is exhausted and there is no active account", async () => {
    const first = exhaustedAccount("acct-a", "openai", { active: false })
    const resetAt = first.windows![1].resetAt
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true, pauseScheduledPrompts: true })],
      accounts: [first, exhaustedAccount("acct-b", "openai", { active: false })],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toEqual({
      pause: true, action: "pause", providerID: "openai", reason: "quota-exhausted", resetAt,
    })
    expect(activate).not.toHaveBeenCalled()
  })

  it("pauses an unsupported provider with an eligible account when pause is enabled", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("anthropic", { accountSwitchEnabled: true, pauseScheduledPrompts: true })],
      accounts: [
        exhaustedAccount("acct-a", "anthropic"),
        availableAccount("acct-b", "anthropic"),
      ],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "anthropic" })).resolves.toMatchObject({
      pause: true, action: "pause", providerID: "anthropic", reason: "quota-exhausted",
    })
    expect(activate).not.toHaveBeenCalled()
  })

  it("returns account-switch-unsupported for an unsupported provider when pause is disabled", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("anthropic", { accountSwitchEnabled: true })],
      accounts: [
        exhaustedAccount("acct-a", "anthropic"),
        availableAccount("acct-b", "anthropic"),
      ],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "anthropic" })).resolves.toEqual({
      pause: false, action: "none", providerID: "anthropic", reason: "account-switch-unsupported",
    })
    expect(activate).not.toHaveBeenCalled()
  })

  it("pauses when activation fails and pause is enabled", async () => {
    const source = exhaustedAccount("acct-a")
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true, pauseScheduledPrompts: true })],
      accounts: [source, availableAccount("acct-b")],
      activate: async () => { throw new Error("activation failed") },
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toEqual({
      pause: true, action: "pause", providerID: "openai", reason: "quota-exhausted",
      resetAt: source.windows![1].resetAt,
    })
    expect(activate).toHaveBeenCalledTimes(1)
  })

  it("returns activation-failed when activation fails and pause is disabled", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openai", { accountSwitchEnabled: true })],
      accounts: [exhaustedAccount("acct-a"), availableAccount("acct-b")],
      activate: async () => { throw new Error("activation failed") },
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openai" })).resolves.toEqual({
      pause: false, action: "none", providerID: "openai", reason: "activation-failed",
    })
    expect(activate).toHaveBeenCalledTimes(1)
  })

  it("supports automatic activation for openrouter as well as openai", async () => {
    const { handlers, activate } = createHandlers({
      policies: [policy("openrouter", { accountSwitchEnabled: true })],
      accounts: [
        exhaustedAccount("acct-a", "openrouter"),
        availableAccount("acct-b", "openrouter"),
      ],
    })
    await expect(handlers.failoverPrepareScheduled({ providerID: "openrouter" })).resolves.toMatchObject({
      pause: false, action: "activate", providerID: "openrouter", accountID: "acct-b",
    })
    expect(activate).toHaveBeenCalledWith({ credentialID: "acct-b" })
  })
})
