export type FailoverFallbackMode = "stop" | "ask" | "preset"

export interface FailoverDestination {
  providerID: string
  modelID: string
  variant?: string
}

export interface ProviderFailoverPolicy {
  version: 1
  providerID: string
  accountSwitchEnabled: boolean
  accountOrder: readonly string[]
  pauseScheduledPrompts: boolean
  fallbackMode: FailoverFallbackMode
  destination?: FailoverDestination
}

export interface FailoverCapabilities {
  sameProviderAccountBinding: false
  automaticCrossProvider: true
  manualSessionModelRecovery: true
  scheduledPauseAttribution: true
}

export const FAILOVER_CAPABILITIES: FailoverCapabilities = {
  sameProviderAccountBinding: false,
  automaticCrossProvider: true,
  manualSessionModelRecovery: true,
  scheduledPauseAttribution: true,
}

/**
 * Account-switch plan priority (lower wins). Plus accounts are preferred
 * before other paid plans and long before free accounts; unknown/other plan
 * labels sit between paid and free. Plan rank only orders accounts inside
 * the same quota-availability group — it never makes an exhausted or
 * unknown-quota account eligible.
 */
export function failoverPlanRank(planType?: string): number {
  switch (planType?.trim().toLowerCase()) {
    case "plus": return 0
    case "pro": return 1
    case "team": return 2
    case "business": return 3
    case "enterprise": return 4
    case "free": return 6
    default: return 5
  }
}

const MAX_PROVIDER_ID_LENGTH = 128
const MAX_DESTINATION_ID_LENGTH = 256
const MAX_ACCOUNT_ID_LENGTH = 256
const MAX_VARIANT_LENGTH = 128
const MAX_ACCOUNT_ORDER_LENGTH = 256

const FALLBACK_MODES: readonly FailoverFallbackMode[] = ["stop", "ask", "preset"]

function invalid(reason: string): TypeError {
  return new TypeError(`invalid failover policy: ${reason}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function boundedString(
  value: unknown,
  maxLength: number,
  field: string,
  lowercase = false,
): string {
  if (typeof value !== "string") throw invalid(`${field} must be a string`)
  const normalized = lowercase ? value.trim().toLowerCase() : value.trim()
  if (!normalized || normalized.length > maxLength) throw invalid(`${field} is invalid`)
  return normalized
}

export function defaultProviderFailoverPolicy(providerID: string): ProviderFailoverPolicy {
  return {
    version: 1,
    providerID: boundedString(providerID, MAX_PROVIDER_ID_LENGTH, "providerID", true),
    accountSwitchEnabled: false,
    accountOrder: [],
    pauseScheduledPrompts: false,
    fallbackMode: "stop",
  }
}

export function normalizeProviderFailoverPolicy(value: unknown): ProviderFailoverPolicy {
  if (!isRecord(value)) throw invalid("policy must be an object")
  if (value.version !== undefined && value.version !== 1) throw invalid("version is invalid")

  const providerID = boundedString(value.providerID, MAX_PROVIDER_ID_LENGTH, "providerID", true)

  if (typeof value.accountSwitchEnabled !== "boolean") {
    throw invalid("accountSwitchEnabled must be a boolean")
  }
  if (typeof value.pauseScheduledPrompts !== "boolean") {
    throw invalid("pauseScheduledPrompts must be a boolean")
  }

  if (!Array.isArray(value.accountOrder)) throw invalid("accountOrder must be an array")
  if (value.accountOrder.length > MAX_ACCOUNT_ORDER_LENGTH) {
    throw invalid("accountOrder is too long")
  }
  const seen = new Set<string>()
  const accountOrder: string[] = []
  for (const entry of value.accountOrder) {
    const accountID = boundedString(entry, MAX_ACCOUNT_ID_LENGTH, "accountOrder entry")
    if (seen.has(accountID)) continue
    seen.add(accountID)
    accountOrder.push(accountID)
  }

  if (typeof value.fallbackMode !== "string" ||
      !FALLBACK_MODES.includes(value.fallbackMode as FailoverFallbackMode)) {
    throw invalid("fallbackMode is invalid")
  }
  const fallbackMode = value.fallbackMode as FailoverFallbackMode

  const policy: ProviderFailoverPolicy = {
    version: 1,
    providerID,
    accountSwitchEnabled: value.accountSwitchEnabled,
    accountOrder,
    pauseScheduledPrompts: value.pauseScheduledPrompts,
    fallbackMode,
  }

  if (fallbackMode !== "preset") return policy

  if (!isRecord(value.destination)) throw invalid("destination is invalid")
  const destination: FailoverDestination = {
    providerID: boundedString(value.destination.providerID, MAX_DESTINATION_ID_LENGTH, "destination providerID", true),
    modelID: boundedString(value.destination.modelID, MAX_DESTINATION_ID_LENGTH, "destination modelID"),
  }
  if (value.destination.variant !== undefined) {
    if (typeof value.destination.variant !== "string") throw invalid("destination variant is invalid")
    const variant = value.destination.variant.trim()
    if (variant.length > MAX_VARIANT_LENGTH) throw invalid("destination variant is invalid")
    if (variant) destination.variant = variant
  }
  return { ...policy, destination }
}

export function normalizeProviderFailoverPolicies(value: unknown): ProviderFailoverPolicy[] {
  let list: unknown[]
  if (Array.isArray(value)) {
    list = value
  } else if (isRecord(value) && Array.isArray(value.policies)) {
    list = value.policies
  } else {
    return []
  }

  const seen = new Set<string>()
  const policies: ProviderFailoverPolicy[] = []
  for (const entry of list) {
    let policy: ProviderFailoverPolicy
    try {
      policy = normalizeProviderFailoverPolicy(entry)
    } catch {
      continue
    }
    if (seen.has(policy.providerID)) continue
    seen.add(policy.providerID)
    policies.push(policy)
  }
  return policies
}

function compareProviderIDs(a: ProviderFailoverPolicy, b: ProviderFailoverPolicy): number {
  if (a.providerID < b.providerID) return -1
  if (a.providerID > b.providerID) return 1
  return 0
}

export function upsertProviderFailoverPolicy(
  policies: unknown,
  input: unknown,
): ProviderFailoverPolicy[] {
  const normalized = normalizeProviderFailoverPolicy(input)
  const byProvider = new Map<string, ProviderFailoverPolicy>()
  for (const policy of normalizeProviderFailoverPolicies(policies)) {
    byProvider.set(policy.providerID, policy)
  }
  byProvider.set(normalized.providerID, normalized)
  return [...byProvider.values()].sort(compareProviderIDs)
}
