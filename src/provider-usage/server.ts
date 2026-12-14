import type { Plugin } from "@opencode/plugin"
import type { ConnectionCredentialInfo, ConnectionInfo } from "@opencode/client"
import {
  readProviderQuotaAccounts,
  safeGoogleQuotaError,
  type ProviderQuotaAccount,
  type QuotaIntegrationApi,
} from "./quota-adapters"
import { readAnalyticsFromDatabase } from "./analytics-reader"
import type { AnalyticsRange, AnalyticsStats } from "./analytics"
import {
  ProviderUsage,
  type ProviderAuthStatus,
  type ProviderUsageAccount,
  type ProviderUsageResult,
} from "./rpc"

const USAGE_URL = "https://chatgpt.com/backend-api/codex/usage"
const CACHE_MS = 15_000

interface IntegrationApi extends QuotaIntegrationApi {
  get(input: { integrationID: string }): Promise<{ data: { connections: ConnectionInfo[] } }>
}

interface ProviderUsageOptions {
  integration: IntegrationApi
  activate: (input: { credentialID: string }) => Promise<unknown>
  fetch?: typeof fetch
  readQuotaAccounts?: (integration: QuotaIntegrationApi) => Promise<ProviderQuotaAccount[]>
  readAnalytics?: (range: AnalyticsRange, sessionID?: string) => Promise<AnalyticsStats>
}

const ANALYTICS_RANGES = new Set<AnalyticsRange>(["today", "24h", "7d", "30d", "90d", "all"])
const MAX_SESSION_ID_LENGTH = 256

interface UsageWindow {
  used_percent?: unknown
  limit_window_seconds?: unknown
  reset_at?: unknown
}

function numeric(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : undefined
  }
}

function normalizeWindow(value: unknown) {
  if (!value || typeof value !== "object") return undefined
  const source = value as UsageWindow
  const used = numeric(source.used_percent)
  const resetAt = numeric(source.reset_at)
  const windowSeconds = numeric(source.limit_window_seconds)
  if (used === undefined && resetAt === undefined && windowSeconds === undefined) return undefined
  const bounded = used === undefined ? undefined : Math.min(100, Math.max(0, used))
  return {
    ...(bounded === undefined ? {} : { usedPercent: bounded, remainingPercent: 100 - bounded }),
    ...(windowSeconds === undefined ? {} : { windowSeconds }),
    ...(resetAt === undefined ? {} : { resetAt }),
  }
}

function isOAuth(connection: ConnectionInfo): connection is ConnectionCredentialInfo {
  return connection.type === "credential" && connection.method === "oauth"
}

type OpenAICredential = ConnectionCredentialInfo & { id: string }

function emailFromLabel(label: string) {
  return label.includes("@") ? label : ""
}

function publicError(error: unknown): { message: string; authStatus: ProviderAuthStatus } {
  if (error instanceof Response) {
    if (error.status === 401 || error.status === 403) return { message: "Autenticação expirada", authStatus: "expired" }
    if (error.status === 429) return { message: "Muitas consultas em pouco tempo; tente novamente em instantes", authStatus: "unknown" }
    return { message: `Falha ao consultar o uso (HTTP ${error.status})`, authStatus: "unknown" }
  }
  if (error instanceof TypeError) return { message: "Falha de rede ao consultar o uso", authStatus: "unknown" }
  return { message: "Falha ao consultar o uso", authStatus: "unknown" }
}

export function createProviderUsageHandlers(options: ProviderUsageOptions) {
  const cache = new Map<string, { at: number; value: ProviderUsageAccount }>()
  const request = options.fetch ?? fetch
  const fail = (
    connection: ConnectionCredentialInfo,
    activeID: string,
    authStatus: ProviderAuthStatus,
    error: string,
  ): ProviderUsageAccount => ({
    id: connection.id,
    providerID: "openai",
    providerName: "OpenAI",
    label: connection.label,
    email: emailFromLabel(connection.label),
    active: connection.id === activeID,
    ok: false,
    planType: "",
    limitReached: false,
    authStatus,
    error,
  })

  const readAccount = async (connection: OpenAICredential, activeID: string): Promise<ProviderUsageAccount> => {
    const cached = cache.get(connection.id)
    if (cached && Date.now() - cached.at < CACHE_MS) {
      return { ...cached.value, active: connection.id === activeID }
    }
    let credential
    try {
      credential = await options.integration.connection.resolve(connection)
    } catch {
      return fail(connection, activeID, "unknown", "Não foi possível obter a credencial da conta")
    }
    if (!credential || credential.type !== "oauth" || !credential.access) {
      return fail(connection, activeID, "required", "Autenticação necessária")
    }

    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${credential.access}`,
        originator: "opencode",
        "User-Agent": "opencode-codex-usage",
      }
      const accountID = credential.metadata?.accountID
      if (typeof accountID === "string" && accountID) headers["chatgpt-account-id"] = accountID
      const response = await request(USAGE_URL, { headers })
      if (!response.ok) throw response
      let body: {
        plan_type?: unknown
        email?: unknown
        rate_limit?: { limit_reached?: unknown; primary_window?: unknown; secondary_window?: unknown }
      }
      try {
        body = await response.json() as typeof body
      } catch {
        return fail(connection, activeID, "unknown", "Resposta inválida da API de uso")
      }
      const rate = body.rate_limit ?? {}
      const account: ProviderUsageAccount = {
        id: connection.id,
        providerID: "openai",
        providerName: "OpenAI",
        label: connection.label,
        email: typeof body.email === "string" ? body.email : emailFromLabel(connection.label),
        active: connection.id === activeID,
        ok: true,
        planType: typeof body.plan_type === "string" ? body.plan_type : "",
        limitReached: rate.limit_reached === true,
        authStatus: "ok",
        fetchedAt: Math.floor(Date.now() / 1000),
        ...(normalizeWindow(rate.primary_window) ? { primary: normalizeWindow(rate.primary_window) } : {}),
        ...(normalizeWindow(rate.secondary_window) ? { secondary: normalizeWindow(rate.secondary_window) } : {}),
      }
      cache.set(connection.id, { at: Date.now(), value: account })
      return account
    } catch (error) {
      const result = publicError(error)
      return fail(connection, activeID, result.authStatus, result.message)
    }
  }

  const read = async (input?: { fresh?: boolean }): Promise<ProviderUsageResult> => {
    if (input?.fresh) cache.clear()
    const fetchedAt = Math.floor(Date.now() / 1000)
    const results = await Promise.allSettled([
      (async () => {
        const integration = await options.integration.get({ integrationID: "openai" })
        const connections = integration.data.connections.filter(
          (connection): connection is OpenAICredential => isOAuth(connection) && typeof connection.id === "string",
        )
        const active = await options.integration.connection.active("openai")
        const activeID = active?.type === "credential" && typeof active.id === "string" ? active.id : ""
        const currentIDs = new Set(connections.map((connection) => connection.id))
        for (const id of cache.keys()) if (!currentIDs.has(id)) cache.delete(id)
        return Promise.all(connections.map((connection) => readAccount(connection, activeID)))
      })(),
      (options.readQuotaAccounts ?? readProviderQuotaAccounts)(options.integration),
    ])
    const accounts: ProviderUsageAccount[] = []
    const failures: string[] = []
    for (const result of results) {
      if (result.status === "fulfilled") {
        accounts.push(...result.value.map((account) => account.error
          ? {
              ...account,
              error: account.authStatus === "expired"
                ? "Autenticação expirada"
                : account.providerID === "google-gemini-cli" || account.providerID === "google-agy"
                  ? safeGoogleQuotaError(account.providerID, new Error(account.error))
                  : "Falha ao consultar o provedor",
            }
          : account))
      }
      else failures.push("Erro ao consultar contas de provedores")
    }
    if (!accounts.length && failures.length) return { ok: false, accounts, error: failures.join("; "), fetchedAt }
    return { ok: true, accounts, ...(failures.length ? { error: failures.join("; ") } : {}), fetchedAt }
  }

  const activate = async (input: { credentialID: string }) => {
    try {
      await options.activate({ credentialID: input.credentialID })
      cache.clear()
      return { ok: true as const }
    } catch {
      return { ok: false as const, error: "Não foi possível trocar a conta" }
    }
  }
  const analytics = async (input: { range: unknown; sessionID?: unknown }): Promise<AnalyticsStats> => {
    if (typeof input?.range !== "string" || !ANALYTICS_RANGES.has(input.range as AnalyticsRange)) {
      throw new TypeError("Invalid analytics range")
    }
    const sessionID = input.sessionID
    if (sessionID !== undefined &&
      (typeof sessionID !== "string" || !sessionID.trim() || sessionID.length > MAX_SESSION_ID_LENGTH ||
       /[\u0000-\u001f\u007f]/.test(sessionID))) {
      throw new TypeError("Invalid analytics session ID")
    }
    return (options.readAnalytics ?? readAnalyticsFromDatabase)(input.range as AnalyticsRange, sessionID as string | undefined)
  }
  return { read, activate, analytics }
}

export async function setupProviderUsage(ctx: Plugin.Context): Promise<() => Promise<void>> {
  const handlers = createProviderUsageHandlers({
    integration: ctx.integration as unknown as IntegrationApi,
    activate: (input) => ctx.credential.activate(input),
  })
  const registration = await ctx.rpc.register(ProviderUsage, {
    read: (input) => handlers.read(input as { fresh?: boolean } | undefined),
    activate: (input) => handlers.activate(input as { credentialID: string }),
    analytics: (input) => handlers.analytics(input as { range: unknown; sessionID?: unknown }),
  })
  return () => registration.dispose()
}
