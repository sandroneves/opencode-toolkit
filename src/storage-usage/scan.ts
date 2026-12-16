import { promises as defaultFs } from "node:fs"
import type { Dirent } from "node:fs"
import path from "node:path"
import type { HostRoots } from "./paths"

/**
 * Read-only inventory of OpenCode host storage (update 013, Phase 1).
 *
 * Walks the plugin npm cache (`<cache>/npm/<key>/<generation|staging>`)
 * and the data/cache categories with `lstat` only: symlinks and junctions
 * are never followed (npm generations contain Windows junctions), so a
 * link contributes 0 bytes and its target is never counted or touched.
 * Per-entry errors are collected, never fatal. Missing roots/categories
 * report `exists: false` instead of an error.
 */

export type ScanFileSystem = Pick<typeof defaultFs, "readdir" | "lstat">

export interface ScanError {
  path: string
  message: string
}

export interface GenerationInfo {
  name: string
  /** Parsed from the folder name (host convention); null when unparseable. */
  timestamp: number | null
  /** True for `<generation>.rejected` rollback markers. */
  rejected: boolean
  bytes: number
  fileCount: number
}

export interface StagingInfo {
  name: string
  timestamp: number | null
  bytes: number
  fileCount: number
}

export interface PluginCacheKeyInfo {
  key: string
  bytes: number
  fileCount: number
  generations: GenerationInfo[]
  staging: StagingInfo[]
  /** Bytes/files under the key that match neither pattern above. */
  otherBytes: number
  otherFileCount: number
  empty: boolean
  /** Newest completed (non-rejected) generation timestamp, when known. */
  newestGenerationAt: number | null
}

export type CategoryId =
  | "database"
  | "database-wal"
  | "database-shm"
  | "tool-output"
  | "tools"
  | "shell"
  | "log"
  | "snapshot"
  | "storage"
  | "repos"
  | "cache-bin"
  | "browser-exports"
  | "models-manifest"

export interface CategoryInfo {
  id: CategoryId
  bytes: number
  fileCount: number
  exists: boolean
}

export interface StorageSnapshot {
  scannedAt: number
  roots: HostRoots
  pluginKeys: PluginCacheKeyInfo[]
  pluginCacheBytes: number
  categories: CategoryInfo[]
  errors: ScanError[]
}

export interface ScanOptions {
  fs?: ScanFileSystem
  now?: () => number
}

interface Size {
  bytes: number
  fileCount: number
}

const GENERATION_RE = /^(\d+)$/
const REJECTED_RE = /^(\d+)\.rejected$/
const STAGING_RE = /^\.staging-(\d+)-/
const BATCH = 64

function isMissing(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "ENOENT")
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

class Scanner {
  readonly errors: ScanError[] = []

  constructor(
    private readonly fs: ScanFileSystem,
  ) {}

  async readDir(dir: string): Promise<Dirent[] | null> {
    try {
      return await this.fs.readdir(dir, { withFileTypes: true })
    } catch (error) {
      if (!isMissing(error)) this.errors.push({ path: dir, message: errorMessage(error) })
      return null
    }
  }

  /** Total size of a file or directory tree; links contribute nothing. */
  async sizeOf(target: string): Promise<Size> {
    let stat
    try {
      stat = await this.fs.lstat(target)
    } catch (error) {
      if (!isMissing(error)) this.errors.push({ path: target, message: errorMessage(error) })
      return { bytes: 0, fileCount: 0 }
    }
    if (stat.isSymbolicLink()) return { bytes: 0, fileCount: 0 }
    if (stat.isFile()) return { bytes: stat.size, fileCount: 1 }
    if (!stat.isDirectory()) return { bytes: 0, fileCount: 0 }
    const entries = await this.readDir(target)
    if (!entries) return { bytes: 0, fileCount: 0 }
    let total: Size = { bytes: 0, fileCount: 0 }
    for (let i = 0; i < entries.length; i += BATCH) {
      const batch = entries.slice(i, i + BATCH)
      const results = await Promise.all(batch.map((entry) => this.sizeOf(path.join(target, entry.name))))
      for (const result of results) {
        total = { bytes: total.bytes + result.bytes, fileCount: total.fileCount + result.fileCount }
      }
    }
    return total
  }

  async category(id: CategoryId, target: string): Promise<CategoryInfo> {
    try {
      await this.fs.lstat(target)
    } catch (error) {
      if (!isMissing(error)) this.errors.push({ path: target, message: errorMessage(error) })
      return { id, bytes: 0, fileCount: 0, exists: false }
    }
    const size = await this.sizeOf(target)
    return { id, bytes: size.bytes, fileCount: size.fileCount, exists: true }
  }

  async pluginKey(keyDir: string, key: string): Promise<PluginCacheKeyInfo> {
    const entries = await this.readDir(keyDir)
    const generations: GenerationInfo[] = []
    const staging: StagingInfo[] = []
    let otherBytes = 0
    let otherFileCount = 0
    let bytes = 0
    let fileCount = 0
    if (entries) {
      for (let i = 0; i < entries.length; i += BATCH) {
        const batch = entries.slice(i, i + BATCH)
        const results = await Promise.all(batch.map(async (entry) => {
          const target = path.join(keyDir, entry.name)
          const size = await this.sizeOf(target)
          const generation = GENERATION_RE.exec(entry.name)
          const rejected = REJECTED_RE.exec(entry.name)
          const stage = STAGING_RE.exec(entry.name)
          if (generation) {
            return { kind: "generation" as const, info: { name: entry.name, timestamp: Number(generation[1]), rejected: false, bytes: size.bytes, fileCount: size.fileCount } }
          }
          if (rejected) {
            return { kind: "generation" as const, info: { name: entry.name, timestamp: Number(rejected[1]), rejected: true, bytes: size.bytes, fileCount: size.fileCount } }
          }
          if (stage) {
            return { kind: "staging" as const, info: { name: entry.name, timestamp: Number(stage[1]), bytes: size.bytes, fileCount: size.fileCount } }
          }
          return { kind: "other" as const, size }
        }))
        for (const result of results) {
          if (result.kind === "generation") {
            generations.push(result.info)
            bytes += result.info.bytes
            fileCount += result.info.fileCount
          } else if (result.kind === "staging") {
            staging.push(result.info)
            bytes += result.info.bytes
            fileCount += result.info.fileCount
          } else {
            otherBytes += result.size.bytes
            otherFileCount += result.size.fileCount
            bytes += result.size.bytes
            fileCount += result.size.fileCount
          }
        }
      }
    }
    generations.sort((a, b) => (a.timestamp ?? -1) - (b.timestamp ?? -1))
    staging.sort((a, b) => (a.timestamp ?? -1) - (b.timestamp ?? -1))
    const completed = generations.filter((g) => !g.rejected && g.timestamp !== null)
    return {
      key,
      bytes,
      fileCount,
      generations,
      staging,
      otherBytes,
      otherFileCount,
      empty: (entries?.length ?? 0) === 0,
      newestGenerationAt: completed.length ? Math.max(...completed.map((g) => g.timestamp as number)) : null,
    }
  }
}

export async function scanStorage(roots: HostRoots, options: ScanOptions = {}): Promise<StorageSnapshot> {
  const scanner = new Scanner(options.fs ?? defaultFs)
  const now = options.now ?? (() => Date.now())

  const npmRoot = path.join(roots.cache, "npm")
  const keyEntries = await scanner.readDir(npmRoot)
  const pluginKeys: PluginCacheKeyInfo[] = []
  if (keyEntries) {
    // Scoped registry keys live one level deeper: npm/@scope/<name>@<spec>/.
    const keyDirs: { key: string; dir: string }[] = []
    for (const entry of keyEntries) {
      if (entry.name.startsWith("@") && entry.isDirectory()) {
        const scopeDir = path.join(npmRoot, entry.name)
        const children = await scanner.readDir(scopeDir)
        for (const child of children ?? []) {
          keyDirs.push({ key: `${entry.name}/${child.name}`, dir: path.join(scopeDir, child.name) })
        }
      } else {
        keyDirs.push({ key: entry.name, dir: path.join(npmRoot, entry.name) })
      }
    }
    for (let i = 0; i < keyDirs.length; i += BATCH) {
      const batch = keyDirs.slice(i, i + BATCH)
      const results = await Promise.all(batch.map((entry) => scanner.pluginKey(entry.dir, entry.key)))
      pluginKeys.push(...results)
    }
  }
  pluginKeys.sort((a, b) => b.bytes - a.bytes || a.key.localeCompare(b.key))

  const data = roots.data
  const categories: CategoryInfo[] = await Promise.all([
    scanner.category("database", path.join(data, "opencode.db")),
    scanner.category("database-wal", path.join(data, "opencode.db-wal")),
    scanner.category("database-shm", path.join(data, "opencode.db-shm")),
    scanner.category("tool-output", path.join(data, "tool-output")),
    scanner.category("tools", path.join(data, "tools")),
    scanner.category("shell", path.join(data, "shell")),
    scanner.category("log", path.join(data, "log")),
    scanner.category("snapshot", path.join(data, "snapshot")),
    scanner.category("storage", path.join(data, "storage")),
    scanner.category("repos", path.join(data, "repos")),
    scanner.category("cache-bin", path.join(roots.cache, "bin")),
    scanner.category("browser-exports", path.join(roots.cache, "browser-exports")),
    scanner.category("models-manifest", path.join(roots.cache, "models.json")),
  ])

  return {
    scannedAt: now(),
    roots,
    pluginKeys,
    pluginCacheBytes: pluginKeys.reduce((sum, key) => sum + key.bytes, 0),
    categories,
    errors: scanner.errors,
  }
}
