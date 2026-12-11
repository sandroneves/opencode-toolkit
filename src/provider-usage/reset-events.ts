import type { ProviderUsageAccount } from "./rpc"

export type ResetWindow = "primary" | "secondary"

export interface ResetSnapshot {
  [accountID: string]: {
    primary?: number
    secondary?: number
  }
}

export interface ResetEvent {
  accountID: string
  window: ResetWindow
}

const isTimestamp = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value)

export function parseResetSnapshot(raw: string | null): ResetSnapshot {
  if (raw === null) return {}
  try {
    const value: unknown = JSON.parse(raw)
    if (!value || typeof value !== "object" || Array.isArray(value)) return {}
    const snapshot: ResetSnapshot = {}
    for (const [accountID, entry] of Object.entries(value)) {
      if (!accountID || accountID === "__proto__" || !entry || typeof entry !== "object" || Array.isArray(entry)) continue
      const windows: ResetSnapshot[string] = {}
      const candidate = entry as Record<string, unknown>
      if (isTimestamp(candidate.primary)) windows.primary = candidate.primary
      if (isTimestamp(candidate.secondary)) windows.secondary = candidate.secondary
      if (windows.primary !== undefined || windows.secondary !== undefined) snapshot[accountID] = windows
    }
    return snapshot
  } catch {
    return {}
  }
}

export function findResetEvents(
  previous: ResetSnapshot,
  accounts: readonly ProviderUsageAccount[],
): ResetEvent[] {
  const events: ResetEvent[] = []
  for (const account of accounts) {
    if (!account.ok || account.fetchedAt === undefined || !Number.isFinite(account.fetchedAt)) continue
    const old = previous[account.id]
    if (!old) continue
    for (const [key, window] of [
      ["primary", account.primary],
      ["secondary", account.secondary],
    ] as const) {
      const previousReset = old[key]
      const currentReset = window?.resetAt
      if (
        isTimestamp(previousReset) &&
        isTimestamp(currentReset) &&
        currentReset !== previousReset &&
        previousReset < account.fetchedAt &&
        currentReset > account.fetchedAt
      ) {
        events.push({ accountID: account.id, window: key })
      }
    }
  }
  return events
}

export function resetSnapshot(
  accounts: readonly ProviderUsageAccount[],
  previous: ResetSnapshot = {},
): ResetSnapshot {
  const snapshot: ResetSnapshot = {}
  for (const account of accounts) {
    if (!account.id || account.id === "__proto__") continue
    const old = previous[account.id] ?? {}
    const primary = isTimestamp(account.primary?.resetAt) ? account.primary.resetAt
      : isTimestamp(old.primary) ? old.primary : undefined
    const secondary = isTimestamp(account.secondary?.resetAt) ? account.secondary.resetAt
      : isTimestamp(old.secondary) ? old.secondary : undefined
    if (primary !== undefined || secondary !== undefined) {
      snapshot[account.id] = {
        ...(primary === undefined ? {} : { primary }),
        ...(secondary === undefined ? {} : { secondary }),
      }
    }
  }
  return snapshot
}

export function resetLabel(window: ResetWindow): string {
  return window === "primary" ? "janela de 5 horas" : "janela semanal"
}
