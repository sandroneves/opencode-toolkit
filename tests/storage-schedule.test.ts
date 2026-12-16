import { describe, expect, it } from "vitest"
import type { CleanupItem, CleanupPreview } from "../src/storage-usage/cleanup"
import {
  appendAudit,
  isScheduleDue,
  normalizeStorageSchedule,
  planScheduledCleanup,
  SCHEDULE_MAX_BYTES,
  type AuditRecord,
} from "../src/storage-usage/schedule"

const NOW = 1_800_000_000_000
const DAY = 24 * 60 * 60 * 1000
const HOUR = 60 * 60 * 1000

function preview(items: CleanupItem[]): CleanupPreview {
  return { generatedAt: NOW, items, totalBytes: items.reduce((s, i) => s + i.bytes, 0) }
}

function item(category: CleanupItem["category"], bytes: number, ageMs: number, reason = "x"): CleanupItem {
  return { path: `/x/${category}-${bytes}`, category, reason, bytes, ageMs }
}

describe("normalizeStorageSchedule + due", () => {
  it("defaults to disabled report-only with nothing opted in", () => {
    const schedule = normalizeStorageSchedule(undefined)
    expect(schedule).toMatchObject({ enabled: false, mode: "report", lastRunAt: null })
    expect(schedule.categories).toEqual({ staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false })
    expect(isScheduleDue({ ...schedule, enabled: true }, NOW)).toBe(true)
    expect(isScheduleDue(schedule, NOW)).toBe(false)
  })

  it("is due weekly after the last run", () => {
    const schedule = normalizeStorageSchedule({ enabled: true, lastRunAt: NOW - 6 * DAY })
    expect(isScheduleDue(schedule, NOW)).toBe(false)
    expect(isScheduleDue({ ...schedule, lastRunAt: NOW - 8 * DAY }, NOW)).toBe(true)
  })
})

describe("planScheduledCleanup", () => {
  it("deletes nothing in report mode or without previewSeen", () => {
    const items = [item("staging", 10, 2 * HOUR)]
    const report = normalizeStorageSchedule({ enabled: true, mode: "report", categories: { staging: true }, previewSeen: { staging: true } })
    expect(planScheduledCleanup(preview(items), report).items).toEqual([])
    const autoNoPreview = normalizeStorageSchedule({ enabled: true, mode: "auto", categories: { staging: true } })
    expect(planScheduledCleanup(preview(items), autoNoPreview).items).toEqual([])
  })

  it("applies the 7-day orphan floor in auto mode", () => {
    const items = [
      item("orphan-keys", 10, 2 * DAY, "orphan-key"),
      item("orphan-keys", 20, 8 * DAY, "orphan-key"),
      item("orphan-keys", 0, 0, "orphan-empty"),
    ]
    const schedule = normalizeStorageSchedule({
      enabled: true,
      mode: "auto",
      categories: { "orphan-keys": true },
      previewSeen: { "orphan-keys": true },
    })
    const plan = planScheduledCleanup(preview(items), schedule)
    expect(plan.items.map((i) => i.bytes)).toEqual([20, 0])
    // The 2-day orphan is floor-excluded (not cap-deferred), so deferred = 0.
    expect(plan.deferredCount).toBe(0)
  })

  it("caps at 20 items and 2 GB, deferring the rest", () => {
    const many = Array.from({ length: 25 }, (_, i) => ({ ...item("logs", 10, 40 * DAY), path: `/x/${i}` }))
    const schedule = normalizeStorageSchedule({ enabled: true, mode: "auto", categories: { logs: true }, previewSeen: { logs: true } })
    const plan = planScheduledCleanup(preview(many), schedule)
    expect(plan.items).toHaveLength(20)
    expect(plan.deferredCount).toBe(5)

    const huge = [item("logs", SCHEDULE_MAX_BYTES - 10, 40 * DAY), item("logs", SCHEDULE_MAX_BYTES - 10, 40 * DAY)]
    const capped = planScheduledCleanup(preview(huge), schedule)
    expect(capped.items).toHaveLength(1)
    expect(capped.deferredCount).toBe(1)
  })
})

describe("appendAudit", () => {
  it("caps history at 20 records keeping the newest", () => {
    let runs: AuditRecord[] = []
    for (let i = 0; i < 25; i++) {
      runs = appendAudit(runs, { ranAt: i, mode: "report", plannedItems: 0, plannedBytes: 0, freedBytes: 0, deferredCount: 0, outcome: "ok" })
    }
    expect(runs).toHaveLength(20)
    expect(runs[0]?.ranAt).toBe(5)
    expect(runs.at(-1)?.ranAt).toBe(24)
  })
})
