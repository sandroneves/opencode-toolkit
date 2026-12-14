import assert from "node:assert/strict"
import { test } from "vitest"
import { createProviderUsageHandlers, setupProviderUsage } from "../src/provider-usage/server"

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
