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
import {
  FAILOVER_CAPABILITIES,
  defaultProviderFailoverPolicy,
  failoverPlanRank,
  normalizeProviderFailoverPolicies,
  normalizeProviderFailoverPolicy,
  upsertProviderFailoverPolicy,
  type ProviderFailoverPolicy,
} from "./failover-policy"
import {
  accountMinKnownRemainingPercent,
  accountQuotaState,
  earliestFutureResetAt,
} from "./failover-decision"

const USAGE_URL = "https://chatgpt.com/backend-api/codex/usage"
const CACHE_MS = 15_000

interface IntegrationApi extends QuotaIntegrationApi {
  get(input: { integrationID: string }): Promise<{ data: { connections: ConnectionInfo[] } }>
}

export interface FailoverPolicyStorage {
  get(key: string): Promise<unknown>
  set(key: string, value: unknown): Promise<void>
}

interface ProviderUsageOptions {
  integration: IntegrationApi
  activate: (input: { credentialID: string }) => Promise<unknown>
  fetch?: typeof fetch
  readQuotaAccounts?: (integration: QuotaIntegrationApi) => Promise<ProviderQuotaAccount[]>
  readAnalytics?: (range: AnalyticsRange, sessionID?: string) => Promise<AnalyticsStats>
  storage?: FailoverPolicyStorage
}

const FAILOVER_STORAGE_KEY = "failover-policy.v1"
const FAILOVER_LOAD_ERROR = "Não foi possível carregar a política de alternância"
const FAILOVER_SAVE_ERROR = "Não foi possível salvar a política de alternância"
const FAILOVER_INVALID_ERROR = "Política de alternância inválida"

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

  let memoryPolicies: ProviderFailoverPolicy[] = []
  const failoverCapabilities = () => ({ ...FAILOVER_CAPABILITIES })
  const loadFailoverPolicies = async (): Promise<ProviderFailoverPolicy[]> => {
    if (!options.storage) return normalizeProviderFailoverPolicies(memoryPolicies)
    const raw = await options.storage.get(FAILOVER_STORAGE_KEY)
    return normalizeProviderFailoverPolicies(raw)
  }
  const saveFailoverPolicies = async (policies: ProviderFailoverPolicy[]): Promise<void> => {
    const snapshot = normalizeProviderFailoverPolicies(policies)
    if (!options.storage) {
      memoryPolicies = snapshot
      return
    }
    await options.storage.set(FAILOVER_STORAGE_KEY, { version: 1, policies: snapshot })
  }
  const failoverRead = async () => {
    try {
      const policies = await loadFailoverPolicies()
      return { ok: true as const, policies, capabilities: failoverCapabilities() }
    } catch {
      return {
        ok: false as const,
        policies: [] as ProviderFailoverPolicy[],
        capabilities: failoverCapabilities(),
        error: FAILOVER_LOAD_ERROR,
      }
    }
  }
  const failoverWrite = async (input?: { policy?: unknown }) => {
    let current: ProviderFailoverPolicy[]
    try {
      current = await loadFailoverPolicies()
    } catch {
      return {
        ok: false as const,
        policies: [] as ProviderFailoverPolicy[],
        capabilities: failoverCapabilities(),
        error: FAILOVER_LOAD_ERROR,
      }
    }
    let next: ProviderFailoverPolicy[]
    try {
      next = upsertProviderFailoverPolicy(current, normalizeProviderFailoverPolicy(input?.policy))
    } catch {
      return {
        ok: false as const,
        policies: current,
        capabilities: failoverCapabilities(),
        error: FAILOVER_INVALID_ERROR,
      }
    }
    try {
      await saveFailoverPolicies(next)
    } catch {
      return {
        ok: false as const,
        policies: current,
        capabilities: failoverCapabilities(),
        error: FAILOVER_SAVE_ERROR,
      }
    }
    return { ok: true as const, policies: next, capabilities: failoverCapabilities() }
  }

  const failoverPrepareScheduled = async (input?: { providerID?: unknown; accountID?: unknown }) => {
    const providerID = typeof input?.providerID === "string" ? input.providerID.trim().toLowerCase() : ""
    const none = (reason: string) => ({ pause: false, action: "none" as const, providerID, reason })
    if (!providerID || providerID.length > 128) return none("unknown-attribution")

    let policy: ProviderFailoverPolicy
    try {
      const policies = await loadFailoverPolicies()
      policy = policies.find((entry) => entry.providerID === providerID)
        ?? defaultProviderFailoverPolicy(providerID)
    } catch {
      return none("unknown-quota")
    }
    const switchEnabled = policy.accountSwitchEnabled === true
    const pauseEnabled = policy.pauseScheduledPrompts === true
    if (!switchEnabled && !pauseEnabled) return none("setting-disabled")

    const accountsForProvider = (result?: ProviderUsageResult): ProviderUsageAccount[] => (
      Array.isArray(result?.accounts)
        ? result.accounts.filter((account) => account &&
            typeof account.id === "string" &&
            typeof account.providerID === "string" &&
            account.providerID.trim().toLowerCase() === providerID)
        : []
    )
    const needsFreshRead = (result?: ProviderUsageResult): boolean => {
      if (!result || result.ok !== true) return true
      const providerAccounts = accountsForProvider(result)
      if (!providerAccounts.length) return true
      const nowSec = Math.floor(Date.now() / 1000)
      return providerAccounts.some((account) =>
        typeof account.fetchedAt !== "number" || !Number.isFinite(account.fetchedAt) ||
        account.fetchedAt > nowSec || nowSec - account.fetchedAt > 15)
    }

    let result: ProviderUsageResult
    try {
      result = await read()
    } catch {
      result = { ok: false, accounts: [], fetchedAt: Math.floor(Date.now() / 1000) }
    }
    if (needsFreshRead(result)) {
      try {
        result = await read({ fresh: true })
      } catch {
        return none("unknown-quota")
      }
    }
    if (!result || result.ok !== true) return none("unknown-quota")

    const nowSec = Math.floor(Date.now() / 1000)
    const providerAccounts = accountsForProvider(result)
    const pauseResult = (resetAccount?: ProviderUsageAccount, resetAccounts?: ProviderUsageAccount[]) => {
      let resetAt: number | undefined
      const candidates = resetAccounts ?? (resetAccount ? [resetAccount] : [])
      for (const candidate of candidates) {
        const candidateResetAt = earliestFutureResetAt(candidate, nowSec)
        if (candidateResetAt !== undefined && (resetAt === undefined || candidateResetAt < resetAt)) {
          resetAt = candidateResetAt
        }
      }
      return {
        pause: true,
        action: "pause" as const,
        providerID,
        reason: "quota-exhausted",
        ...(resetAt !== undefined ? { resetAt } : {}),
      }
    }

    let effective: ProviderUsageAccount | undefined
    if (input?.accountID !== undefined) {
      if (typeof input.accountID !== "string") return none("unknown-attribution")
      effective = providerAccounts.find((account) => account.id === input.accountID)
      if (!effective) return none("unknown-attribution")
    } else {
      effective = providerAccounts.find((account) => account.active)
    }

    if (!effective) {
      if (providerAccounts.length > 0 &&
          providerAccounts.every((account) => accountQuotaState(account, nowSec) === "exhausted")) {
        if (pauseEnabled) return pauseResult(undefined, providerAccounts)
        return none("no-eligible-account")
      }
      return none("unknown-attribution")
    }

    const effectiveState = accountQuotaState(effective, nowSec)
    if (effectiveState === "available") return none("source-available")
    if (effectiveState !== "exhausted") return none("unknown-quota")

    let eligible: ProviderUsageAccount | undefined
    if (switchEnabled) {
      let ordered: ProviderUsageAccount[]
      if (policy.accountOrder.length > 0) {
        const byID = new Map<string, ProviderUsageAccount>()
        for (const account of providerAccounts) {
          if (!byID.has(account.id)) byID.set(account.id, account)
        }
        ordered = []
        const seen = new Set<string>()
        for (const accountID of policy.accountOrder) {
          if (seen.has(accountID)) continue
          seen.add(accountID)
          const candidate = byID.get(accountID)
          if (candidate && candidate.id !== effective.id) ordered.push(candidate)
        }
      } else {
        ordered = providerAccounts
          .filter((account) => account.id !== effective.id)
          .slice()
          .sort((a, b) => {
            const aAvailable = accountQuotaState(a, nowSec) === "available" ? 0 : 1
            const bAvailable = accountQuotaState(b, nowSec) === "available" ? 0 : 1
            if (aAvailable !== bAvailable) return aAvailable - bAvailable
            const planDiff = failoverPlanRank(a.planType) - failoverPlanRank(b.planType)
            if (planDiff !== 0) return planDiff
            const aRemaining = accountMinKnownRemainingPercent(a) ?? Number.NEGATIVE_INFINITY
            const bRemaining = accountMinKnownRemainingPercent(b) ?? Number.NEGATIVE_INFINITY
            if (aRemaining !== bRemaining) return bRemaining - aRemaining
            return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
          })
      }
      // Plan priority (Plus before Free) applies dynamically within the
      // configured order; the stable sort keeps configured order on ties.
      eligible = ordered
        .filter((account) => accountQuotaState(account, nowSec) === "available")
        .sort((a, b) => failoverPlanRank(a.planType) - failoverPlanRank(b.planType))[0]
    }

    const activationSupported = providerID === "openai" || providerID === "openrouter"
    if (eligible && activationSupported) {
      const activation = await activate({ credentialID: eligible.id })
      if (activation.ok) {
        return {
          pause: false,
          action: "activate" as const,
          providerID,
          accountID: eligible.id,
          reason: "eligible-account",
        }
      }
      if (pauseEnabled) return pauseResult(effective)
      return none("activation-failed")
    }

    if (pauseEnabled) return pauseResult(effective)
    return none(eligible ? "account-switch-unsupported" : "no-eligible-account")
  }
  return { read, activate, analytics, failoverRead, failoverWrite, failoverPrepareScheduled }
}

export async function setupProviderUsage(ctx: Plugin.Context): Promise<() => Promise<void>> {
  const ctxStorage = (ctx as unknown as { storage?: FailoverPolicyStorage }).storage
  const storage: FailoverPolicyStorage | undefined = ctxStorage &&
      typeof ctxStorage.get === "function" && typeof ctxStorage.set === "function"
    ? {
        get: (key: string) => ctxStorage.get(key),
        set: (key: string, value: unknown) => ctxStorage.set(key, value as never),
      }
    : undefined
  const handlers = createProviderUsageHandlers({
    integration: ctx.integration as unknown as IntegrationApi,
    activate: (input) => ctx.credential.activate(input),
    storage,
  })
  const registration = await ctx.rpc.register(ProviderUsage, {
    read: (input) => handlers.read(input as { fresh?: boolean } | undefined),
    activate: (input) => handlers.activate(input as { credentialID: string }),
    analytics: (input) => handlers.analytics(input as { range: unknown; sessionID?: unknown }),
    failoverRead: () => handlers.failoverRead(),
    failoverWrite: (input) => handlers.failoverWrite(input as { policy?: unknown }),
    failoverPrepareScheduled: (input) => handlers.failoverPrepareScheduled(
      input as { providerID?: unknown; accountID?: unknown },
    ),
  })
  return () => registration.dispose()
}
