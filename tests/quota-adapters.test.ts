import assert from "node:assert/strict"
import { test } from "vitest"
import {
  BUILT_IN_QUOTA_PROVIDERS,
  normalizeMimoCookieHeader,
  parseAlibabaCodingPlanUsage,
  parseAlibabaTokenPlanUsage,
  parseCursorUsageStats,
  quotaWindow,
  readProviderQuotaAccounts,
  type ResolvedProviderCredential,
} from "../src/provider-usage/quota-adapters"

test("built-in provider catalog covers the Quota 6.3.0 provider set", () => {
  assert.deepEqual(
    BUILT_IN_QUOTA_PROVIDERS.map((provider) => provider.name),
    [
      "Anthropic (Claude)",
      "Claude API",
      "Command Code",
      "Cursor",
      "Gemini CLI",
      "GitHub Copilot",
      "Google AGY",
      "Ollama Cloud",
      "OpenAI",
      "OpenCode Go",
      "OpenCode Zen",
      "OpenRouter",
      "xAI",
      "Alibaba Coding Plan",
      "Alibaba Token Plan",
      "DeepSeek",
      "Kimi Code",
      "Kimi Code (CN)",
      "MiniMax Token Plan",
      "MiniMax Token Plan (CN)",
      "Xiaomi MiMo",
      "Z.ai Coding Plan",
      "Zhipu Coding Plan",
    ],
  )
})

test("quotaWindow does not invent a percent when the provider omits it", () => {
  assert.deepEqual(quotaWindow({ label: "5h" }), { label: "5h" })
})

test("quotaWindow preserves a real exhausted value and valid reset", () => {
  assert.deepEqual(
    quotaWindow({ label: "Weekly", percentRemaining: 0, resetAt: "2026-12-10T12:00:00Z" }),
    {
      label: "Weekly",
      remainingPercent: 0,
      resetAt: Math.floor(Date.parse("2026-12-10T12:00:00Z") / 1000),
    },
  )
})

test("quotaWindow converts used percent and clamps provider values", () => {
  assert.deepEqual(
    quotaWindow({ label: "5h", usedPercent: 110 }),
    { label: "5h", remainingPercent: 0 },
  )
})

test("provider adapter preserves an authentication failure without exposing credentials", async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => new Response("unauthorized", { status: 401 })
  try {
    const accounts = await readProviderQuotaAccounts({
      get: async ({ integrationID }) => ({
        data: {
          connections:
            integrationID === "anthropic"
              ? [{ type: "credential", id: "claude-account", label: "claude@example.com" }]
              : [],
        },
      }),
      connection: {
        active: async () => undefined,
        resolve: async () => ({ type: "oauth", access: "secret-test-token" }),
      },
    })

    assert.equal(accounts.length, 1)
    assert.equal(accounts[0].providerID, "anthropic")
    assert.equal(accounts[0].authStatus, "expired")
    assert.equal("primary" in accounts[0], false)
    assert.equal("secondary" in accounts[0], false)
    assert.match(accounts[0].error ?? "", /HTTP 401/)
    assert.doesNotMatch(accounts[0].error ?? "", /secret-test-token/)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("provider adapter omits missing quota windows from successful accounts", async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => Response.json({})
  try {
    const accounts = await readProviderQuotaAccounts({
      get: async ({ integrationID }) => ({
        data: {
          connections:
            integrationID === "anthropic"
              ? [{ type: "credential", id: "claude-account", label: "Claude" }]
              : [],
        },
      }),
      connection: {
        active: async () => undefined,
        resolve: async () => ({ type: "oauth", access: "test-token" }),
      },
    })

    const account = accounts.find((item) => item.providerID === "anthropic")
    assert.equal(account?.ok, true)
    assert.deepEqual(account?.windows, [])
    assert.equal("primary" in (account ?? {}), false)
    assert.equal("secondary" in (account ?? {}), false)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("Xiaomi MiMo cookie normalization keeps only required dashboard cookies", () => {
  assert.equal(
    normalizeMimoCookieHeader(
      "api-platform_serviceToken=svc; userId=user-1; tracking=do-not-send",
    ),
    "api-platform_serviceToken=svc; userId=user-1",
  )
  assert.equal(normalizeMimoCookieHeader("api-platform_serviceToken=svc"), undefined)
  assert.equal(
    normalizeMimoCookieHeader("api-platform_serviceToken=svc; userId=one; userId=two"),
    undefined,
  )
  assert.equal(
    normalizeMimoCookieHeader("api-platform_serviceToken=svc\r\nuserId=user-1"),
    undefined,
  )
})

test("Xiaomi MiMo uses its configured cookie and returns provider-reported quota", async () => {
  const originalFetch = globalThis.fetch
  const originalCookie = process.env.MIMO_USAGE_COOKIE
  process.env.MIMO_USAGE_COOKIE =
    "api-platform_serviceToken=svc; userId=user-1; tracking=not-forwarded"
  globalThis.fetch = async (input) => {
    const url = String(input)
    if (url.endsWith("/tokenPlan/usage")) {
      return Response.json({
        code: 0,
        data: { monthUsage: { items: [{ name: "month_total_token", used: 25, limit: 100 }] } },
      })
    }
    if (url.endsWith("/balance")) return Response.json({ code: 0, data: { balance: "12.5", currency: "USD" } })
    return Response.json({ code: 0, data: { expired: false } })
  }
  try {
    const accounts = await readProviderQuotaAccounts({
      get: async () => ({ data: { connections: [] } }),
      connection: { active: async () => undefined, resolve: async () => undefined },
    })
    const account = accounts.find((item) => item.providerID === "xiaomi")
    assert.equal(account?.ok, true)
    assert.equal(account?.windows[0]?.remainingPercent, 75)
    assert.equal(account?.windows[1]?.text, "12.5 USD")
  } finally {
    globalThis.fetch = originalFetch
    if (originalCookie === undefined) delete process.env.MIMO_USAGE_COOKIE
    else process.env.MIMO_USAGE_COOKIE = originalCookie
  }
})

test("Claude API reads only its session cookie and reports prepaid balance", async () => {
  const originalFetch = globalThis.fetch
  const originalCookie = process.env.ANTHROPIC_CONSOLE_COOKIE
  const originalOrganization = process.env.ANTHROPIC_CONSOLE_ORGANIZATION
  process.env.ANTHROPIC_CONSOLE_COOKIE = "sessionKey=claude-session; other=value"
  delete process.env.ANTHROPIC_CONSOLE_ORGANIZATION
  globalThis.fetch = async (input, init) => {
    assert.equal(new Headers(init?.headers).get("cookie"), "sessionKey=claude-session")
    if (String(input).endsWith("/api/organizations")) {
      return Response.json([{ uuid: "org-1", name: "Example", capabilities: ["api"] }])
    }
    return Response.json({ currency: "USD", amount: "1234", balance: { credits: { exponent: 2 } } })
  }
  try {
    const accounts = await readProviderQuotaAccounts({
      get: async () => ({ data: { connections: [] } }),
      connection: { active: async () => undefined, resolve: async () => undefined },
    })
    const account = accounts.find((item) => item.providerID === "anthropic-api")
    assert.equal(account?.ok, true)
    assert.equal(account?.windows[0]?.text, "12.34 USD")
  } finally {
    globalThis.fetch = originalFetch
    if (originalCookie === undefined) delete process.env.ANTHROPIC_CONSOLE_COOKIE
    else process.env.ANTHROPIC_CONSOLE_COOKIE = originalCookie
    if (originalOrganization === undefined) delete process.env.ANTHROPIC_CONSOLE_ORGANIZATION
    else process.env.ANTHROPIC_CONSOLE_ORGANIZATION = originalOrganization
  }
})

test("Alibaba CLI usage parsers derive quota only from reported values", () => {
  assert.deepEqual(
    parseAlibabaCodingPlanUsage({
      per5Hour: { usedQuota: 25, totalQuota: 100, resetTime: 1_800_000_000_000 },
      perWeek: { usedQuota: 40, totalQuota: 200 },
    }),
    [
      { label: "5 horas", remainingPercent: 75, resetAt: 1_800_000_000 },
      { label: "Semanal", remainingPercent: 80 },
    ],
  )
  assert.deepEqual(
    parseAlibabaTokenPlanUsage({
      per5HourPercentage: 0.25,
      per5HourResetTime: 1_800_000_000_000,
      per1WeekPercentage: 0.5,
    }),
    [
      { label: "5 horas", remainingPercent: 75, resetAt: 1_800_000_000 },
      { label: "Semanal", remainingPercent: 50 },
    ],
  )
  assert.deepEqual(parseAlibabaCodingPlanUsage({}), [])
})

test("Cursor local estimate summarizes only Cursor session usage", () => {
  assert.deepEqual(
    parseCursorUsageStats({
      models: [
        { model: { providerID: "cursor", id: "claude-4" }, steps: 3, cost: 1.25 },
        { model: { providerID: "openai", id: "gpt-5" }, steps: 2, cost: 2 },
        { model: { providerID: "cursor-tools", id: "cursor-auto" }, steps: 1, cost: 0.5 },
      ],
    }),
    [{ label: "Uso estimado no ciclo", text: "$1.75 · 4 etapas" }],
  )
  assert.deepEqual(parseCursorUsageStats({ models: [] }), [])
})

test("Google quota adapters read provider data with the resolved OAuth account", async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    assert.equal(JSON.parse(String(init?.body)).project, "project-1")
    if (String(input).includes("daily-cloudcode-pa")) {
      return Response.json({
        groups: [{
          displayName: "Gemini Models",
          buckets: [{ window: "WEEKLY", remainingFraction: 0.2, resetTime: "2026-12-15T00:00:00Z" }],
        }],
      })
    }
    return Response.json({
      buckets: [{ modelId: "gemini-2.5-pro", remainingFraction: 0.4, resetTime: "2026-12-15T00:00:00Z" }],
    })
  }
  try {
    const accounts = await readProviderQuotaAccounts({
      get: async ({ integrationID }) => ({
        data: {
          connections: integrationID === "google"
            ? [{ type: "credential", id: "google-login", label: "Gemini API key" }]
            : [],
        },
      }),
      connection: {
        active: async () => undefined,
        resolve: async () => ({
          type: "oauth",
          access: "google-test-token",
          metadata: { projectId: "project-1" },
        }),
      },
    })
    const gemini = accounts.find((item) => item.providerID === "google-gemini-cli")
    const agy = accounts.find((item) => item.providerID === "google-agy")
    assert.equal(gemini?.windows[0]?.remainingPercent, 40)
    assert.equal(agy?.windows[0]?.remainingPercent, 20)
  } finally {
    globalThis.fetch = originalFetch
  }
})

async function queryOpenRouterAccount(body: unknown) {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (input) => {
    assert.equal(String(input), "https://openrouter.ai/api/v1/key")
    return Response.json(body)
  }
  try {
    return await readProviderQuotaAccounts({
      get: async ({ integrationID }) => ({
        data: {
          connections: integrationID === "openrouter"
            ? [{ type: "credential" as const, id: "openrouter-account", label: "OpenRouter" }]
            : [],
        },
      }),
      connection: {
        active: async () => undefined,
        resolve: async () => ({ type: "key", key: "openrouter-test-key" }),
      },
    })
  } finally {
    globalThis.fetch = originalFetch
  }
}

test("OpenRouter uses the provider-reported remaining key-limit ratio", async () => {
  const accounts = await queryOpenRouterAccount({ data: { limit: 100, limit_remaining: 80 } })
  const openrouter = accounts.find((account) => account.providerID === "openrouter")

  assert.equal(openrouter?.ok, true)
  assert.deepEqual(openrouter?.windows, [{ label: "Crédito", remainingPercent: 80 }])
})

test("OpenRouter falls back to bounded usage-over-limit math when remaining is unavailable", async () => {
  const belowLimit = (await queryOpenRouterAccount({
    data: { limit: 100, usage: 35, limit_remaining: "unavailable" },
  })).find((account) => account.providerID === "openrouter")
  assert.equal(belowLimit?.windows[0]?.remainingPercent, 65)

  const overLimit = (await queryOpenRouterAccount({
    data: { limit: 100, usage: 120 },
  })).find((account) => account.providerID === "openrouter")
  assert.equal(overLimit?.windows[0]?.remainingPercent, 0)
})

test("OpenRouter returns no fabricated percentage when its key limit is absent or invalid", async () => {
  const invalidLimit = (await queryOpenRouterAccount({
    data: { limit: 0, usage: 0, limit_remaining: 0 },
  })).find((account) => account.providerID === "openrouter")
  assert.equal(invalidLimit?.ok, true)
  assert.deepEqual(invalidLimit?.windows, [])
  assert.equal("primary" in (invalidLimit ?? {}), false)

  const missingValues = (await queryOpenRouterAccount({
    data: { limit: 100 },
  })).find((account) => account.providerID === "openrouter")
  assert.equal(missingValues?.ok, true)
  assert.deepEqual(missingValues?.windows, [])
  assert.equal("secondary" in (missingValues ?? {}), false)
})

const GOOGLE_PROJECT_ENV = [
  "OPENCODE_AGY_PROJECT_ID",
  "OPENCODE_GEMINI_PROJECT_ID",
  "GOOGLE_CLOUD_PROJECT",
  "GOOGLE_CLOUD_PROJECT_ID",
] as const

async function queryGoogleAccounts(
  credential: ResolvedProviderCredential | undefined,
  label = "Google account",
) {
  return readProviderQuotaAccounts({
    get: async ({ integrationID }) => ({
      data: {
        connections: integrationID === "google"
          ? [{ type: "credential" as const, id: "google-account", label }]
          : [],
      },
    }),
    connection: {
      active: async () => undefined,
      resolve: async () => credential,
    },
  })
}

async function withoutGoogleProjectEnvironment<T>(run: () => Promise<T>): Promise<T> {
  const previous = new Map(GOOGLE_PROJECT_ENV.map((name) => [name, process.env[name]]))
  for (const name of GOOGLE_PROJECT_ENV) delete process.env[name]
  try {
    return await run()
  } finally {
    for (const [name, value] of previous) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  }
}

test("Google API-key and external credentials are rejected before either OAuth endpoint", async () => {
  const originalFetch = globalThis.fetch
  let requests = 0
  globalThis.fetch = async () => {
    requests += 1
    return Response.json({})
  }
  try {
    for (const credential of [
      { type: "key", key: "google-api-key-secret" },
      { type: "external", metadata: { cookie: "google-cookie-secret" } },
    ] satisfies ResolvedProviderCredential[]) {
      const accounts = await queryGoogleAccounts(credential, "Gemini CLI")
      const google = accounts.filter((account) =>
        account.providerID === "google-gemini-cli" || account.providerID === "google-agy",
      )
      assert.equal(google.length, 2)
      assert.equal(google.every((account) => !account.ok && account.windows.length === 0), true)
      assert.equal(google.every((account) => !("primary" in account)), true)
      assert.equal(google.every((account) => !("secondary" in account)), true)
      assert.doesNotMatch(JSON.stringify(google), /google-api-key-secret|google-cookie-secret/)
    }
    assert.equal(requests, 0)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("Google OAuth credentials without a project ID fail without quota values", async () => {
  const originalFetch = globalThis.fetch
  let requests = 0
  globalThis.fetch = async () => {
    requests += 1
    return Response.json({})
  }
  try {
    await withoutGoogleProjectEnvironment(async () => {
      const accounts = await queryGoogleAccounts(
        { type: "oauth", access: "google-access-secret", metadata: {} },
      )
      const google = accounts.filter((account) =>
        account.providerID === "google-gemini-cli" || account.providerID === "google-agy",
      )
      assert.equal(google.length, 2)
      assert.equal(google.every((account) => !account.ok && account.windows.length === 0), true)
      assert.equal(google.every((account) => !("primary" in account)), true)
      assert.equal(google.every((account) => /projeto Google/.test(account.error ?? "")), true)
      assert.doesNotMatch(JSON.stringify(google), /google-access-secret/)
      assert.equal(requests, 0)
    })
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("Google HTTP failures and malformed route bodies never produce quota percentages", async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async (input) => !String(input).includes("daily-cloudcode-pa")
    ? new Response("upstream diagnostic", { status: 503 })
    : Response.json({ groups: "invalid", buckets: "invalid" })
  try {
    const accounts = await queryGoogleAccounts({
      type: "oauth",
      access: "google-access-secret",
      metadata: { projectId: "google-project-1" },
    })
    const gemini = accounts.find((account) => account.providerID === "google-gemini-cli")
    const agy = accounts.find((account) => account.providerID === "google-agy")
    assert.equal(gemini?.ok, false)
    assert.equal(gemini?.windows.length, 0)
    assert.match(gemini?.error ?? "", /HTTP 503/)
    assert.equal(agy?.ok, false)
    assert.equal(agy?.windows.length, 0)
    assert.match(agy?.error ?? "", /Nenhuma cota disponível/)
    assert.doesNotMatch(JSON.stringify([gemini, agy]), /google-access-secret|upstream diagnostic/)
    assert.equal("primary" in (gemini ?? {}), false)
    assert.equal("secondary" in (agy ?? {}), false)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("Google adapter errors do not expose access tokens or credential material", async () => {
  const originalFetch = globalThis.fetch
  const accessToken = "google-access-secret"
  globalThis.fetch = async () => {
    throw new Error(`request diagnostic echoed Bearer ${accessToken}`)
  }
  try {
    const accounts = await queryGoogleAccounts({
      type: "oauth",
      access: accessToken,
      metadata: { projectId: "google-project-1", refreshToken: "google-refresh-secret" },
    })
    const google = accounts.filter((account) =>
      account.providerID === "google-gemini-cli" || account.providerID === "google-agy",
    )
    assert.equal(google.length, 2)
    assert.equal(google.every((account) => !account.ok && account.windows.length === 0), true)
    assert.doesNotMatch(
      JSON.stringify(google),
      /google-access-secret|google-refresh-secret|request diagnostic echoed/,
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})
