import { promises as defaultFs } from "node:fs"
import path from "node:path"
import type { HostRoots } from "./paths"
import type { ScanFileSystem } from "./scan"
import type { StorageSettings } from "./settings"
import type { StorageSnapshotResult } from "./rpc"
import { pluginKeyState, type ReferencedPlugins } from "./referenced"

/**
 * Assisted cleanup planning and execution (update 013, Phase 2).
 *
 * The planner is a pure function of a scan snapshot, settings, the
 * referenced-plugin set, and an injected clock (plus an fs walk for the
 * two file-age categories the scanner only totals). It only ever proposes
 * regenerable items: abandoned staging installs, surplus generations,
 * proven-unreferenced orphan keys, aged tool output, and aged/oversized
 * logs. Loaded plugins, referenced or unknown keys, recent generations,
 * and everything else are never proposed.
 */

export const STAGING_FLOOR_MS = 60 * 60 * 1000
export const GENERATION_FLOOR_MS = 60 * 60 * 1000
export const ORPHAN_FLOOR_MS = 60 * 60 * 1000
export const SCHEDULED_ORPHAN_FLOOR_MS = 7 * 24 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export type CleanupCategory = "staging" | "generations" | "orphan-keys" | "tool-output" | "logs"

export interface CleanupItem {
  path: string
  category: CleanupCategory
  reason: string
  bytes: number
  /** Age of the item's defining timestamp (ms); negative when in the future. */
  ageMs: number
}

export interface CleanupPreview {
  generatedAt: number
  items: CleanupItem[]
  totalBytes: number
}

export interface CleanupContext {
  snapshot: StorageSnapshotResult
  settings: StorageSettings
  refs: ReferencedPlugins
  now: number
}

export interface CleanupFs extends ScanFileSystem {
  rm: (target: string, options: { recursive: boolean; force: boolean }) => Promise<void>
  unlink: (target: string) => Promise<void>
}

async function collectFiles(
  fs: ScanFileSystem,
  root: string,
): Promise<{ path: string; bytes: number; mtimeMs: number }[]> {
  const files: { path: string; bytes: number; mtimeMs: number }[] = []
  async function walk(dir: string): Promise<void> {
    let entries
    try {
      entries = await fs.readdir(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const entry of entries) {
      const target = path.join(dir, entry.name)
      let stat
      try {
        stat = await fs.lstat(target)
      } catch {
        continue
      }
      if (stat.isSymbolicLink()) continue
      if (stat.isDirectory()) await walk(target)
      else if (stat.isFile()) files.push({ path: target, bytes: stat.size, mtimeMs: stat.mtimeMs })
    }
  }
  await walk(root)
  return files
}

export async function planCleanup(
  context: CleanupContext,
  fs: ScanFileSystem = defaultFs,
): Promise<CleanupPreview> {
  const { snapshot, settings, refs, now } = context
  const roots = snapshot.roots
  const npmRoot = path.join(roots.cache, "npm")
  const items: CleanupItem[] = []

  for (const keyInfo of snapshot.pluginKeys) {
    const keyDir = path.join(npmRoot, ...keyInfo.key.split("/"))
    const state = pluginKeyState(keyInfo.key, keyInfo.loaded, refs)
    // Loaded plugins are running from these files; unknown keys could not
    // be proven unreferenced. Both contribute zero items.
    if (state === "loaded" || state === "unknown") continue

    if (state === "unreferenced") {
      // Proven-unreferenced key: the whole key is the single item (its
      // generations/staging are inside it and must not be double-counted).
      if (keyInfo.empty) {
        items.push({ path: keyDir, category: "orphan-keys", reason: "orphan-empty", bytes: 0, ageMs: 0 })
      } else if (keyInfo.newestGenerationAt !== null && now - keyInfo.newestGenerationAt > ORPHAN_FLOOR_MS) {
        items.push({
          path: keyDir,
          category: "orphan-keys",
          reason: "orphan-key",
          bytes: keyInfo.bytes,
          ageMs: now - keyInfo.newestGenerationAt,
        })
      }
      continue
    }

    // Referenced key: abandoned staging installs and surplus generations
    // beyond the keep count are regenerable; the newest N always stay.
    for (const staging of keyInfo.staging) {
      if (staging.timestamp === null) continue
      const ageMs = now - staging.timestamp
      if (ageMs > STAGING_FLOOR_MS) {
        items.push({
          path: path.join(keyDir, staging.name),
          category: "staging",
          reason: "staging-aged",
          bytes: staging.bytes,
          ageMs,
        })
      }
    }
    const completed = keyInfo.generations
      .filter((g) => !g.rejected && g.timestamp !== null)
      .sort((a, b) => (b.timestamp as number) - (a.timestamp as number))
    const keep = new Set(completed.slice(0, settings.keepGenerations).map((g) => g.name))
    for (const generation of keyInfo.generations) {
      if (generation.timestamp === null || keep.has(generation.name)) continue
      const ageMs = now - generation.timestamp
      if (ageMs <= GENERATION_FLOOR_MS) continue
      items.push({
        path: path.join(keyDir, generation.name),
        category: "generations",
        reason: generation.rejected ? "rejected-marker" : "generation-surplus",
        bytes: generation.bytes,
        ageMs,
      })
    }
  }

  // Aged transient tool output.
  const toolOutputRoot = path.join(roots.data, "tool-output")
  const toolOutputMaxAge = settings.toolOutputDays * DAY_MS
  for (const file of await collectFiles(fs, toolOutputRoot)) {
    const ageMs = now - file.mtimeMs
    if (ageMs > toolOutputMaxAge) {
      items.push({ path: file.path, category: "tool-output", reason: "tool-output-aged", bytes: file.bytes, ageMs })
    }
  }

  // Logs: older than retention, or beyond the size cap (oldest first).
  const logRoot = path.join(roots.data, "log")
  const logFiles = (await collectFiles(fs, logRoot)).sort((a, b) => b.mtimeMs - a.mtimeMs)
  const logMaxAge = settings.logDays * DAY_MS
  const logCapBytes = settings.logCapMB * 1024 * 1024
  let keptBytes = 0
  for (const file of logFiles) {
    const ageMs = now - file.mtimeMs
    const overCap = keptBytes + file.bytes > logCapBytes && keptBytes > 0
    if (ageMs > logMaxAge) {
      items.push({ path: file.path, category: "logs", reason: "log-aged", bytes: file.bytes, ageMs })
    } else if (overCap) {
      items.push({ path: file.path, category: "logs", reason: "log-over-cap", bytes: file.bytes, ageMs })
    } else {
      keptBytes += file.bytes
    }
  }

  items.sort((a, b) => a.category.localeCompare(b.category) || a.path.localeCompare(b.path))
  return { generatedAt: now, items, totalBytes: items.reduce((sum, item) => sum + item.bytes, 0) }
}

export type CleanupOutcomeStatus = "deleted" | "skipped-locked" | "failed" | "missing"

export interface CleanupOutcome {
  path: string
  category: CleanupCategory
  status: CleanupOutcomeStatus
  bytesFreed: number
  error?: string
}

export interface CleanupResult {
  outcomes: CleanupOutcome[]
  totalFreedBytes: number
}

function isMissing(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "ENOENT")
}

function isLocked(error: unknown): boolean {
  const code = error && typeof error === "object" ? (error as { code?: unknown }).code : undefined
  return code === "EPERM" || code === "EBUSY" || code === "EACCES"
}

function isInsideRoot(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate))
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

/**
 * Executes previewed items. Every target is revalidated at execution time:
 * it must resolve inside one of the host roots and must not be a symlink
 * (`lstat`). Locked files are reported, never retried aggressively.
 */
export async function executeCleanup(
  items: readonly CleanupItem[],
  deps: { fs: CleanupFs; roots: HostRoots },
): Promise<CleanupResult> {
  const rootValues = [deps.roots.cache, deps.roots.data, deps.roots.config, deps.roots.state]
  const outcomes: CleanupOutcome[] = []
  for (const item of items) {
    const target = path.resolve(item.path)
    if (!rootValues.some((root) => isInsideRoot(root, target))) {
      outcomes.push({ path: item.path, category: item.category, status: "failed", bytesFreed: 0, error: "outside-host-roots" })
      continue
    }
    let stat
    try {
      stat = await deps.fs.lstat(target)
    } catch (error) {
      outcomes.push(
        isMissing(error)
          ? { path: item.path, category: item.category, status: "missing", bytesFreed: 0 }
          : { path: item.path, category: item.category, status: "failed", bytesFreed: 0, error: String(error) },
      )
      continue
    }
    if (stat.isSymbolicLink()) {
      outcomes.push({ path: item.path, category: item.category, status: "failed", bytesFreed: 0, error: "refused-symlink" })
      continue
    }
    try {
      if (stat.isDirectory()) await deps.fs.rm(target, { recursive: true, force: false })
      else await deps.fs.unlink(target)
      outcomes.push({ path: item.path, category: item.category, status: "deleted", bytesFreed: item.bytes })
    } catch (error) {
      if (isMissing(error)) {
        outcomes.push({ path: item.path, category: item.category, status: "missing", bytesFreed: 0 })
      } else if (isLocked(error)) {
        outcomes.push({ path: item.path, category: item.category, status: "skipped-locked", bytesFreed: 0 })
      } else {
        outcomes.push({ path: item.path, category: item.category, status: "failed", bytesFreed: 0, error: error instanceof Error ? error.message : String(error) })
      }
    }
  }
  return { outcomes, totalFreedBytes: outcomes.reduce((sum, o) => sum + o.bytesFreed, 0) }
}
