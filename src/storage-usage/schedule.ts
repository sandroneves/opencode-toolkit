import { SCHEDULED_ORPHAN_FLOOR_MS, type CleanupCategory, type CleanupItem, type CleanupPreview } from "./cleanup"

/**
 * Recurring cleanup rules (update 013, Phase 3). Pure: due calculation,
 * scheduled-plan filtering with per-run caps, and the audit-history cap.
 * The server timer (`server.ts`) drives these rules; nothing here touches
 * the filesystem.
 */

export type ScheduleMode = "report" | "auto"

export interface StorageSchedule {
  version: 1
  enabled: boolean
  mode: ScheduleMode
  categories: Record<CleanupCategory, boolean>
  previewSeen: Record<CleanupCategory, boolean>
  lastRunAt: number | null
}

const CATEGORIES: readonly CleanupCategory[] = ["staging", "generations", "orphan-keys", "tool-output", "logs"]

export const SCHEDULE_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000
export const SCHEDULE_MAX_ITEMS = 20
export const SCHEDULE_MAX_BYTES = 2 * 1024 * 1024 * 1024
export const AUDIT_CAP = 20

export const DEFAULT_STORAGE_SCHEDULE: StorageSchedule = {
  version: 1,
  enabled: false,
  mode: "report",
  categories: { staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
  previewSeen: { staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
  lastRunAt: null,
}

function boolRecord(input: unknown): Record<CleanupCategory, boolean> {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {}
  return Object.fromEntries(CATEGORIES.map((c) => [c, raw[c] === true])) as Record<CleanupCategory, boolean>
}

export function normalizeStorageSchedule(input: unknown): StorageSchedule {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {}
  return {
    version: 1,
    enabled: raw.enabled === true,
    mode: raw.mode === "auto" ? "auto" : "report",
    categories: boolRecord(raw.categories),
    previewSeen: boolRecord(raw.previewSeen),
    lastRunAt: typeof raw.lastRunAt === "number" && Number.isFinite(raw.lastRunAt) ? raw.lastRunAt : null,
  }
}

export function isScheduleDue(schedule: StorageSchedule, now: number): boolean {
  if (!schedule.enabled) return false
  if (schedule.lastRunAt === null) return true
  return now - schedule.lastRunAt >= SCHEDULE_INTERVAL_MS
}

export function nextScheduleRunAt(schedule: StorageSchedule): number | null {
  if (!schedule.enabled) return null
  if (schedule.lastRunAt === null) return 0
  return schedule.lastRunAt + SCHEDULE_INTERVAL_MS
}

export interface ScheduledPlan {
  items: CleanupItem[]
  deferredCount: number
  totalBytes: number
}

/**
 * Filters a manual preview down to what a scheduled run may delete:
 * report mode deletes nothing; auto mode requires the category opt-in and
 * a prior manual preview, applies the stricter 7-day orphan floor, and
 * caps the run at 20 items / 2 GB (excess is deferred and reported).
 */
export function planScheduledCleanup(preview: CleanupPreview, schedule: StorageSchedule): ScheduledPlan {
  if (schedule.mode !== "auto") return { items: [], deferredCount: 0, totalBytes: 0 }
  const eligible = preview.items.filter((item) => {
    if (!schedule.categories[item.category] || !schedule.previewSeen[item.category]) return false
    if (item.category === "orphan-keys" && item.reason !== "orphan-empty" && item.ageMs <= SCHEDULED_ORPHAN_FLOOR_MS) {
      return false
    }
    return true
  })
  const items: CleanupItem[] = []
  let totalBytes = 0
  for (const item of eligible) {
    if (items.length >= SCHEDULE_MAX_ITEMS || totalBytes + item.bytes > SCHEDULE_MAX_BYTES) break
    items.push(item)
    totalBytes += item.bytes
  }
  return { items, deferredCount: eligible.length - items.length, totalBytes }
}

export interface AuditRecord {
  ranAt: number
  mode: ScheduleMode
  plannedItems: number
  plannedBytes: number
  freedBytes: number
  deferredCount: number
  outcome: string
}

export function appendAudit(runs: readonly AuditRecord[], record: AuditRecord): AuditRecord[] {
  return [...runs, record].slice(-AUDIT_CAP)
}
