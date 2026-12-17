import type { CleanupCategory, CleanupItem, CleanupPreview, CleanupResult } from "../cleanup"
import { storageText } from "../../i18n"
import { formatStorageBytes } from "../format"

export function cleanupGroups(preview: CleanupPreview) {
  const groups = new Map<CleanupCategory, { category: CleanupCategory; items: CleanupItem[]; bytes: number }>()
  for (const item of preview.items) {
    const group = groups.get(item.category) ?? { category: item.category, items: [], bytes: 0 }
    group.items.push(item)
    group.bytes += item.bytes
    groups.set(item.category, group)
  }
  return [...groups.values()].sort((a, b) => b.bytes - a.bytes)
}

export function cleanupSelection(groups: ReturnType<typeof cleanupGroups>, selected: ReadonlySet<CleanupCategory>) {
  const included = groups.filter(group => selected.has(group.category))
  return {
    count: included.reduce((sum, group) => sum + group.items.length, 0),
    bytes: included.reduce((sum, group) => sum + group.bytes, 0),
    paths: () => included.flatMap(group => group.items.map(item => item.path)),
  }
}

export async function confirmSelection(
  locale: string,
  current: () => ReturnType<typeof cleanupSelection> | undefined,
  cleanup: { confirm: (message: string) => Promise<boolean>; onExecute: (paths: string[]) => void },
) {
  const selection = current()
  if (!selection?.count) return
  const confirmed = await cleanup.confirm(storageText(locale, "storage.cleanup.confirmMessage", {
    count: selection.count, bytes: formatStorageBytes(selection.bytes),
  }))
  // A refresh, busy state or selection change invalidates the pending confirmation.
  if (confirmed && current() === selection) cleanup.onExecute(selection.paths())
}

export function cleanupReport(result: CleanupResult) {
  const groups = (["failed", "skipped-locked", "missing", "deleted"] as const).map(status => ({
    status,
    items: result.outcomes.filter(item => item.status === status),
  }))
  const [failed, locked, missing, deleted] = groups
  const status: "success" | "partial" | "failure" =
    failed.items.length && !deleted.items.length ? "failure"
      : !deleted.items.length || deleted.items.length < result.outcomes.length ? "partial"
      : "success"
  return {
    status,
    groups: groups.filter(group => group.items.length),
    failed: failed.items.length,
    skipped: locked.items.length + missing.items.length,
    deleted: deleted.items.length,
    bytes: result.totalFreedBytes,
  }
}

export const pageSize = 25
export function cleanupPage<T>(items: T[], page: number) {
  return items.slice(page * pageSize, (page + 1) * pageSize)
}
