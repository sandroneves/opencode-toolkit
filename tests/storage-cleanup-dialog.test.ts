import { readFileSync } from "node:fs"
import { expect, test, vi } from "vitest"
import type { CleanupItem, CleanupPreview } from "../src/storage-usage/cleanup"
import {
  cleanupGroups, cleanupPage, cleanupReport, cleanupSelection, confirmSelection, pageSize,
} from "../src/storage-usage/ui/cleanup-review"

const preview: CleanupPreview = {
  generatedAt: 1, totalBytes: 1152,
  items: [
    { category: "staging", path: "stage", bytes: 128, ageMs: 1, reason: "staging-aged" },
    { category: "logs", path: "one", bytes: 256, ageMs: 1, reason: "log-aged" },
    { category: "orphan-keys", path: "empty", bytes: 0, ageMs: 0, reason: "orphan-empty" },
    { category: "logs", path: "two", bytes: 768, ageMs: 1, reason: "log-over-cap" },
  ],
}

test("review orders categories by combined bytes; no implicit staging or zero-byte exclusion", () => {
  const groups = cleanupGroups(preview)
  expect(groups.map(g => [g.category, g.bytes])).toEqual([["logs", 1024], ["staging", 128], ["orphan-keys", 0]])
  expect(cleanupSelection(groups, new Set())).toMatchObject({ count: 0, bytes: 0 })
  expect(cleanupSelection(groups, new Set(["orphan-keys"])).paths()).toEqual(["empty"])
  expect(cleanupSelection(groups, new Set(groups.map(g => g.category)))).toMatchObject({ count: 4, bytes: 1152 })
})

test("irreversible confirmation covers only the current selection; cancellation and stale replies cannot execute", async () => {
  const groups = cleanupGroups(preview)
  let selected = cleanupSelection(groups, new Set())
  const cleanup = { confirm: vi.fn(async (_message: string) => false), onExecute: vi.fn() }
  const submit = () => confirmSelection("en", () => selected, cleanup)
  await submit()
  expect(cleanup.confirm).not.toHaveBeenCalled()
  selected = cleanupSelection(groups, new Set(["logs"]))
  await submit()
  expect(cleanup.confirm).toHaveBeenCalledWith("Delete 2 items (1 KiB)? This cannot be undone.")
  cleanup.confirm.mockResolvedValue(true)
  const pending = submit()
  selected = cleanupSelection(groups, new Set(["logs"]))
  await pending
  expect(cleanup.onExecute).not.toHaveBeenCalled()
  await submit()
  expect(cleanup.onExecute).toHaveBeenCalledTimes(1)
  expect(cleanup.onExecute).toHaveBeenCalledWith(["one", "two"])
})

test("bounded detail pages do not truncate selected paths", () => {
  const items: CleanupItem[] = Array.from({ length: 10001 }, (_, i) => ({ ...preview.items[0], path: String(i) }))
  const groups = cleanupGroups({ ...preview, items, totalBytes: items.length * 128 })
  expect(cleanupPage(groups[0].items, 0)).toHaveLength(pageSize)
  expect(cleanupPage(groups[0].items, Math.floor(10000 / pageSize)).at(-1)?.path).toBe("10000")
  expect(cleanupSelection(groups, new Set(["staging"])).paths()).toHaveLength(items.length)
})

test("partial result distinguishes failed from skipped and uses actual bytes removed", () => {
  const report = cleanupReport({
    totalFreedBytes: 128,
    outcomes: (["deleted", "missing", "failed", "skipped-locked"] as const).map((status, i) => ({
      path: preview.items[i].path, category: preview.items[i].category, status, bytesFreed: i ? 0 : 128,
    })),
  })
  expect(report).toMatchObject({ status: "partial", deleted: 1, skipped: 2, failed: 1, bytes: 128 })
  expect(report.groups.map(g => g.status)).toEqual(["failed", "skipped-locked", "missing", "deleted"])
  expect(cleanupReport({ totalFreedBytes: 0, outcomes: report.groups[0].items }).status).toBe("failure")
  expect(cleanupReport({ totalFreedBytes: 0, outcomes: report.groups[1].items }).status).toBe("partial")
  expect(cleanupReport({ totalFreedBytes: 128, outcomes: report.groups[3].items }).status).toBe("success")
})

test("dialog wiring keeps selection in the host footer and only Done acknowledges the report", () => {
  const source = readFileSync("src/storage-usage/ui/cleanup-dialog.tsx", "utf8")
  expect(source).toContain("createSignal<ReadonlySet<CleanupCategory>>(new Set())")
  expect(source).toMatch(/<props\.ui\.Dialog[\s\S]*footer=[\s\S]*storage\.cleanup\.selected[\s\S]*variant="danger" disabled=\{confirming\(\) \|\| !current\.selection\(\)\.count\}/)
  expect(source).toContain("current.select(new Set())")
  expect(source).toContain("current.groups.map(group => group.category)")
  expect(source).toContain("cleanup.onPreview()")
  expect(source).toContain("cleanup.error() || confirmError() || report()")
  expect(source).toContain("onClick={props.close}")
  expect(source.match(/cleanup\.onDismissResult\(\)/g)).toHaveLength(1)
  expect(source).toMatch(/props\.close\(\); cleanup\.onDismissResult\(\)[^>]*>\s*\{t\("storage\.cleanup\.done"\)/)
})
