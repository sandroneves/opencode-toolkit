import type { ProviderUsageAccount, ProviderUsageWindow } from "./rpc"
import { failoverPlanRank, type FailoverDestination, type ProviderFailoverPolicy } from "./failover-policy"

export type AccountQuotaState = "exhausted" | "available" | "unknown"

export type FailoverDecision =
  | { action: "none"; providerID: string; reason: string }
  | {
      action: "same-account"
      providerID: string
      accountID: string
      supported: boolean
      reason: string
    }
  | { action: "preset"; providerID: string; destination: FailoverDestination; reason: string }
  | { action: "ask"; providerID: string; reason: string }
  | { action: "stop"; providerID: string; reason: string; resetAt?: number }

export interface ProviderFailoverDecisionInput {
  policy?: ProviderFailoverPolicy | null
  accounts: readonly ProviderUsageAccount[]
  sourceAccountID?: string
  destinationAvailable?: boolean
  sameProviderAccountBinding?: boolean
  nowSec?: number
}

export type DecideProviderFailoverInput = ProviderFailoverDecisionInput

const DEFAULT_MAX_AGE_SEC = 15

function knownWindows(account: ProviderUsageAccount): ProviderUsageWindow[] {
  const windows: ProviderUsageWindow[] = []
  if (Array.isArray(account.windows)) {
    for (const window of account.windows) {
      if (window && typeof window === "object") windows.push(window)
    }
  }
  if (account.primary && typeof account.primary === "object") windows.push(account.primary)
  if (account.secondary && typeof account.secondary === "object") windows.push(account.secondary)
  return windows
}

function knownRemainings(account: ProviderUsageAccount): number[] {
  const remainings: number[] = []
  for (const window of knownWindows(account)) {
    if (typeof window.remainingPercent === "number" && Number.isFinite(window.remainingPercent)) {
      remainings.push(window.remainingPercent)
    }
  }
  return remainings
}

export function accountQuotaState(
  account: ProviderUsageAccount | null | undefined,
  nowSec: number,
  maxAgeSec: number = DEFAULT_MAX_AGE_SEC,
): AccountQuotaState {
  if (!account || typeof account !== "object") return "unknown"
  if (account.ok !== true || account.authStatus !== "ok") return "unknown"
  if (typeof account.fetchedAt !== "number" || !Number.isFinite(account.fetchedAt)) return "unknown"
  if (typeof nowSec !== "number" || !Number.isFinite(nowSec)) return "unknown"
  if (typeof maxAgeSec !== "number" || !Number.isFinite(maxAgeSec) || maxAgeSec < 0) return "unknown"

  const age = nowSec - account.fetchedAt
  if (age < 0 || age > maxAgeSec) return "unknown"

  const remainings = knownRemainings(account)
  if (account.limitReached === true || remainings.some((remaining) => remaining === 0)) {
    return "exhausted"
  }
  if (remainings.some((remaining) => remaining < 0)) return "unknown"
  if (remainings.some((remaining) => remaining > 0)) return "available"
  return "unknown"
}

function normalizeProviderID(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : ""
}

export function accountMinKnownRemainingPercent(
  account: ProviderUsageAccount | null | undefined,
): number | undefined {
  if (!account || typeof account !== "object") return undefined
  const remainings = knownRemainings(account)
  return remainings.length ? Math.min(...remainings) : undefined
}

export function earliestFutureResetAt(account: ProviderUsageAccount, nowSec: number): number | undefined {
  let earliest: number | undefined
  for (const window of knownWindows(account)) {
    if (typeof window.remainingPercent !== "number" || !Number.isFinite(window.remainingPercent)) continue
    if (typeof window.resetAt !== "number" || !Number.isFinite(window.resetAt)) continue
    if (window.resetAt <= nowSec) continue
    if (earliest === undefined || window.resetAt < earliest) earliest = window.resetAt
  }
  return earliest
}

export function decideProviderFailover(input: ProviderFailoverDecisionInput): FailoverDecision {
  const accounts: readonly ProviderUsageAccount[] = Array.isArray(input?.accounts) ? input.accounts : []
  const nowSec = typeof input?.nowSec === "number" && Number.isFinite(input.nowSec)
    ? input.nowSec
    : Math.floor(Date.now() / 1000)
  const policy = input?.policy ?? undefined

  const sourceByID = input?.sourceAccountID
    ? accounts.find((account) => account && account.id === input.sourceAccountID)
    : undefined

  let providerID = normalizeProviderID(policy?.providerID) || normalizeProviderID(sourceByID?.providerID)
  if (!providerID) {
    const activeAccount = accounts.find((account) => account?.active)
    providerID = normalizeProviderID(activeAccount?.providerID)
  }

  const source = sourceByID ??
    (providerID
      ? accounts.find((account) => account?.active && normalizeProviderID(account.providerID) === providerID)
      : undefined) ??
    (!providerID ? accounts.find((account) => account?.active) : undefined)

  if (!source) return { action: "none", providerID, reason: "unknown-quota" }

  const sourceState = accountQuotaState(source, nowSec)
  if (sourceState === "unknown") return { action: "none", providerID, reason: "unknown-quota" }
  if (sourceState === "available") return { action: "none", providerID, reason: "source-available" }

  const resetAt = earliestFutureResetAt(source, nowSec)

  if (policy?.accountSwitchEnabled === true) {
    const byID = new Map<string, ProviderUsageAccount>()
    for (const account of accounts) {
      if (account && typeof account.id === "string" && !byID.has(account.id)) byID.set(account.id, account)
    }
    const candidates: ProviderUsageAccount[] = []
    for (const accountID of policy.accountOrder ?? []) {
      if (accountID === source.id) continue
      const candidate = byID.get(accountID)
      if (!candidate) continue
      const candidateProviderID = normalizeProviderID(candidate.providerID)
      if (candidateProviderID && providerID && candidateProviderID !== providerID) continue
      if (accountQuotaState(candidate, nowSec) !== "available") continue
      candidates.push(candidate)
    }
    // Plan priority applies dynamically (Plus before Free) even for orders
    // saved before plan-aware ordering existed; configured order breaks
    // ties within the same plan rank (stable sort).
    candidates.sort((a, b) => failoverPlanRank(a.planType) - failoverPlanRank(b.planType))
    const eligible = candidates[0]
    if (eligible) {
      return {
        action: "same-account",
        providerID,
        accountID: eligible.id,
        supported: input?.sameProviderAccountBinding === true,
        reason: "eligible-account",
      }
    }
  }

  if (!policy) {
    return {
      action: "stop",
      providerID,
      reason: "no-policy",
      ...(resetAt !== undefined ? { resetAt } : {}),
    }
  }

  if (policy.fallbackMode === "preset") {
    if (policy.destination && input?.destinationAvailable !== false) {
      return {
        action: "preset",
        providerID,
        destination: { ...policy.destination },
        reason: "preset-available",
      }
    }
    return { action: "ask", providerID, reason: "preset-unavailable" }
  }

  if (policy.fallbackMode === "ask") {
    return { action: "ask", providerID, reason: "fallback-ask" }
  }

  return {
    action: "stop",
    providerID,
    reason: policy.accountSwitchEnabled === true ? "no-eligible-account" : "account-switch-disabled",
    ...(resetAt !== undefined ? { resetAt } : {}),
  }
}
