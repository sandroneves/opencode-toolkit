/**
 * Persisted storage settings (update 013). Defaults follow `plan.md` §3:
 * keep the newest 2 plugin generations (the host's rollback reserve),
 * 30-day retention for transient tool output and logs, 100 MB log cap.
 * All values are clamped here so a corrupt or hand-edited record can never
 * widen deletion eligibility in later phases.
 */
export interface StorageSettings {
  version: 1
  keepGenerations: number
  toolOutputDays: number
  logDays: number
  logCapMB: number
}

export const DEFAULT_STORAGE_SETTINGS: StorageSettings = {
  version: 1,
  keepGenerations: 2,
  toolOutputDays: 30,
  logDays: 30,
  logCapMB: 100,
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.floor(value)))
}

export function normalizeStorageSettings(input: unknown): StorageSettings {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {}
  return {
    version: 1,
    keepGenerations: clampInt(raw.keepGenerations, DEFAULT_STORAGE_SETTINGS.keepGenerations, 1, 5),
    toolOutputDays: clampInt(raw.toolOutputDays, DEFAULT_STORAGE_SETTINGS.toolOutputDays, 1, 3650),
    logDays: clampInt(raw.logDays, DEFAULT_STORAGE_SETTINGS.logDays, 1, 3650),
    logCapMB: clampInt(raw.logCapMB, DEFAULT_STORAGE_SETTINGS.logCapMB, 1, 10000),
  }
}
