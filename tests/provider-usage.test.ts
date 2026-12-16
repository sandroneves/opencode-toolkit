import assert from "node:assert/strict"
import { test } from "vitest"
import { createProviderUsageHandlers, setupProviderUsage } from "../src/provider-usage/server"
import { ProviderUsage } from "../src/provider-usage/rpc"
import { defaultProviderFailoverPolicy } from "../src/provider-usage/failover-policy"

function integration(connections = [{ type: "credential" as const, id: "openai-one", label: "person@example.com", method: "oauth" as const }]) {
  let activeID = "openai-one"
  const calls: string[] = []
  const api = {
    get: async ({ integrationID }: { integrationID: string }) => {
      calls.push(integrationID)
      return { data: { connections: integrationID === "openai" ? connections : [] } }
    },
    connection: {
      active: async () => ({ type: "credential" as const, id: activeID, method: "oauth" as const }),
      resolve: async () => ({ type: "oauth" as const, access: "secret-token", metadata: { accountID: "acct-1" } }),
    },
  }
  return { api, calls, setActive: (value: string) => { activeID = value } }
}

test("provider read combines OpenAI usage and quota accounts, preserving account status", async () => {
  const originalFetch = globalThis.fetch
  const { api, calls } = integration()
  globalThis.fetch = async (_input, init) => {
    assert.equal(new Headers(init?.headers).get("authorization"), "Bearer secret-token")
    return Response.json({
      plan_type: "plus",
      email: "person@example.com",
      rate_limit: {
        limit_reached: false,
        primary_window: { used_percent: 25, limit_window_seconds: 18000, reset_at: 1_900_000_000 },
      },
    })
  }
  try {
    const handlers = createProviderUsageHandlers({ integration: api, activate: async () => {} })
    const result = await handlers.read({ fresh: true })
    assert.equal(result.ok, true)
    const openai = result.accounts.find((account) => account.providerID === "openai")
    assert.equal(openai?.ok, true)
    assert.equal(openai?.planType, "plus")
    assert.equal(openai?.primary?.remainingPercent, 75)
    assert.equal(openai?.primary?.windowSeconds, 18000)
    assert.ok(calls.includes("openai"))
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("OpenAI authentication errors report expired auth without exposing credentials", async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response("unauthorized", { status: 401 })
  try {
    const { api } = integration()
    const result = await createProviderUsageHandlers({ integration: api, activate: async () => {} }).read({ fresh: true })
    const account = result.accounts.find((item) => item.providerID === "openai")
    assert.equal(account?.authStatus, "expired")
    assert.equal(account?.error, "Autenticação expirada")
    assert.equal(JSON.stringify(result).includes("secret-token"), false)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("Google quota failures retain only sanitized diagnostics in the public result", async () => {
  const accounts = [
    ["google-gemini-cli", "ID do projeto Google indisponível"],
    ["google-agy", "Consulta de cotas falhou (HTTP 503)"],
    ["google-gemini-cli", "upstream echoed google-access-secret"],
    ["openrouter", "private provider diagnostic"],
  ] as const
  const handlers = createProviderUsageHandlers({
    integration: integration([]).api,
    activate: async () => {},
    readQuotaAccounts: async () => accounts.map(([providerID, error], index) => ({
      id: `${providerID}-${index}`,
      providerID,
      providerName: providerID,
      label: providerID,
      email: "",
      active: false,
      ok: false,
      authStatus: "unknown" as const,
      planType: "",
      limitReached: false,
      fetchedAt: 1,
      windows: [],
      error,
    })),
  })

  const result = await handlers.read({ fresh: true })
  assert.equal(result.accounts[0]?.error, "ID do projeto Google indisponível")
  assert.equal(result.accounts[1]?.error, "Consulta de cotas falhou (HTTP 503)")
  assert.equal(result.accounts[2]?.error, "Falha ao consultar Gemini CLI")
  assert.equal(result.accounts[3]?.error, "Falha ao consultar o provedor")
  assert.equal(JSON.stringify(result).includes("google-access-secret"), false)
  assert.equal(JSON.stringify(result).includes("private provider diagnostic"), false)
})

test("activation clears cached usage and returns a safe failure result", async () => {
  const { api } = integration()
  let activations = 0
  const handlers = createProviderUsageHandlers({
    integration: api,
    activate: async () => {
      activations += 1
      throw new Error("Não foi possível trocar a conta")
    },
  })
  assert.deepEqual(await handlers.activate({ credentialID: "openai-two" }), {
    ok: false,
    error: "Não foi possível trocar a conta",
  })
  assert.equal(activations, 1)
})

test("server setup awaits RPC registration and returns its disposer", async () => {
  const { api } = integration()
  let disposed = 0
  const context = {
    integration: api,
    credential: { activate: async () => {} },
    rpc: {
      register: async () => ({ dispose: async () => { disposed += 1 } }),
    },
  }
  const cleanup = await setupProviderUsage(context as never)
  assert.equal(disposed, 0)
  await cleanup()
  assert.equal(disposed, 1)
})

test("failover handlers persist policies through fake storage and expose Phase A capabilities", async () => {
  const { api } = integration([])
  const store = new Map<string, unknown>()
  const handlers = createProviderUsageHandlers({
    integration: api,
    activate: async () => {},
    readQuotaAccounts: async () => [],
    storage: {
      get: async (key) => store.get(key),
      set: async (key, value) => { store.set(key, value) },
    },
  })

  assert.deepEqual(await handlers.failoverRead(), {
    ok: true,
    policies: [],
    capabilities: {
      sameProviderAccountBinding: false,
      automaticCrossProvider: true,
      manualSessionModelRecovery: true,
      scheduledPauseAttribution: true,
    },
  })

  const policy = defaultProviderFailoverPolicy("openai")
  const written = await handlers.failoverWrite({ policy })
  assert.equal(written.ok, true)
  assert.deepEqual(written.policies, [policy])
  assert.deepEqual(store.get("failover-policy.v1"), { version: 1, policies: [policy] })
  assert.deepEqual((await handlers.failoverRead()).policies, [policy])

  const unrelated = defaultProviderFailoverPolicy("anthropic")
  assert.deepEqual(
    (await handlers.failoverWrite({ policy: unrelated })).policies.map((entry) => entry.providerID),
    ["anthropic", "openai"],
  )
})

test("failover write rejects invalid policies without persisting and keeps current policies", async () => {
  const { api } = integration([])
  const stored = { version: 1, policies: [defaultProviderFailoverPolicy("openai")] }
  let saves = 0
  const handlers = createProviderUsageHandlers({
    integration: api,
    activate: async () => {},
    readQuotaAccounts: async () => [],
    storage: {
      get: async () => stored,
      set: async () => { saves++ },
    },
  })

  const result = await handlers.failoverWrite({
    policy: { ...defaultProviderFailoverPolicy("openai"), accountSwitchEnabled: "yes" },
  })
  assert.equal(result.ok, false)
  assert.deepEqual(result.policies, [defaultProviderFailoverPolicy("openai")])
  assert.equal(result.error, "Política de alternância inválida")
  assert.equal(saves, 0)
  assert.equal(result.capabilities.sameProviderAccountBinding, false)
  assert.equal(result.capabilities.automaticCrossProvider, true)
  assert.equal(result.capabilities.manualSessionModelRecovery, true)
  assert.equal(result.capabilities.scheduledPauseAttribution, true)
})

test("failover read drops invalid stored policies tolerantly", async () => {
  const { api } = integration([])
  const handlers = createProviderUsageHandlers({
    integration: api,
    activate: async () => {},
    readQuotaAccounts: async () => [],
    storage: {
      get: async () => ({
        version: 1,
        policies: [defaultProviderFailoverPolicy("openai"), { providerID: "" }, null],
      }),
      set: async () => {},
    },
  })
  const result = await handlers.failoverRead()
  assert.equal(result.ok, true)
  assert.deepEqual(result.policies, [defaultProviderFailoverPolicy("openai")])
})

test("failover handlers return safe errors on storage failures", async () => {
  const { api } = integration([])
  const readHandlers = createProviderUsageHandlers({
    integration: api,
    activate: async () => {},
    readQuotaAccounts: async () => [],
    storage: {
      get: async () => { throw new Error("secret storage detail") },
      set: async () => {},
    },
  })
  const read = await readHandlers.failoverRead()
  assert.deepEqual(read, {
    ok: false,
    policies: [],
    capabilities: {
      sameProviderAccountBinding: false,
      automaticCrossProvider: true,
      manualSessionModelRecovery: true,
      scheduledPauseAttribution: true,
    },
    error: "Não foi possível carregar a política de alternância",
  })
  assert.equal(JSON.stringify(read).includes("secret"), false)

  let storedValue: unknown
  const writeHandlers = createProviderUsageHandlers({
    integration: api,
    activate: async () => {},
    readQuotaAccounts: async () => [],
    storage: {
      get: async () => storedValue,
      set: async () => { throw new Error("secret save detail") },
    },
  })
  const write = await writeHandlers.failoverWrite({ policy: defaultProviderFailoverPolicy("openai") })
  assert.equal(write.ok, false)
  assert.deepEqual(write.policies, [])
  assert.equal(write.error, "Não foi possível salvar a política de alternância")
  assert.equal(JSON.stringify(write).includes("secret"), false)
})

test("failover handlers work in memory when no storage is provided", async () => {
  const { api } = integration([])
  const handlers = createProviderUsageHandlers({
    integration: api,
    activate: async () => {},
    readQuotaAccounts: async () => [],
  })
  assert.deepEqual((await handlers.failoverRead()).policies, [])
  const policy = defaultProviderFailoverPolicy("openai")
  assert.equal((await handlers.failoverWrite({ policy })).ok, true)
  assert.deepEqual((await handlers.failoverRead()).policies, [policy])
})

test("provider usage RPC declares failover read and write methods", () => {
  assert.deepEqual(Object.keys(ProviderUsage.methods).sort(), [
    "activate",
    "analytics",
    "failoverPrepareScheduled",
    "failoverRead",
    "failoverWrite",
    "read",
  ])
  const readOutput = ProviderUsage.methods.failoverRead.output as { properties: Record<string, unknown> }
  assert.deepEqual(Object.keys(readOutput.properties).sort(), ["capabilities", "error", "ok", "policies"])
  const prepare = ProviderUsage.methods.failoverPrepareScheduled
  assert.deepEqual(prepare.input.required, ["providerID"])
  assert.equal(prepare.input.additionalProperties, false)
  assert.deepEqual(Object.keys(prepare.input.properties).sort(), ["accountID", "providerID"])
  assert.deepEqual(prepare.output.required, ["pause", "action", "providerID", "reason"])
  assert.equal(prepare.output.additionalProperties, false)
  assert.deepEqual(
    Object.keys(prepare.output.properties).sort(),
    ["accountID", "action", "pause", "providerID", "reason", "resetAt"],
  )
})

test("server setup registers failover handlers backed by ctx.storage when present", async () => {
  const { api } = integration([])
  const store = new Map<string, unknown>()
  let registeredHandlers: Record<string, (input?: never) => Promise<unknown>> = {}
  const context = {
    integration: api,
    credential: { activate: async () => {} },
    storage: {
      get: async (key: string) => store.get(key),
      set: async (key: string, value: unknown) => { store.set(key, value) },
    },
    rpc: {
      register: async (_definition: unknown, handlers: typeof registeredHandlers) => {
        registeredHandlers = handlers
        return { dispose: async () => {} }
      },
    },
  }
  const cleanup = await setupProviderUsage(context as never)
  assert.equal(typeof registeredHandlers.failoverRead, "function")
  assert.equal(typeof registeredHandlers.failoverWrite, "function")
  assert.equal(typeof registeredHandlers.failoverPrepareScheduled, "function")
  const policy = defaultProviderFailoverPolicy("openai")
  const writeResult = await (registeredHandlers.failoverWrite as unknown as (input: { policy: unknown }) => Promise<{ ok: boolean }>)({ policy })
  assert.equal(writeResult.ok, true)
  assert.deepEqual(store.get("failover-policy.v1"), { version: 1, policies: [policy] })
  await cleanup()
})

test("server setup propagates RPC registration failures", async () => {
  const { api } = integration()
  const context = {
    integration: api,
    credential: { activate: async () => {} },
    rpc: {
      register: async () => { throw new Error("registration failed") },
    },
  }
  await assert.rejects(setupProviderUsage(context as never), /registration failed/)
})
