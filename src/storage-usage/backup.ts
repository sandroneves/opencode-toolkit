import { createHash } from "node:crypto"
import { createReadStream, promises as defaultFs } from "node:fs"
import type { Stats } from "node:fs"
import path from "node:path"
import type { HostRoots } from "./paths"

/**
 * Manual backup planning and execution (update 013, Phase 4).
 *
 * A backup is a timestamped folder copy plus a `manifest.json` written
 * last (per-file SHA-256, exclusions, warnings, `complete`/`partial`
 * status). The database is snapshotted through the `sqlite3` CLI
 * `.backup` when available, otherwise db+wal+shm are copied together and
 * the manifest flags `dbCopy: "live-triple"`. Secrets (`auth.json`) are
 * excluded unless explicitly selected. Restore is deliberately not part
 * of this module — it is a documented manual procedure.
 */

export type BackupCategoryId =
  | "config"
  | "secrets"
  | "data"
  | "toolkit-state"
  | "plugin-manifest"
  | "tool-output"
  | "logs"
  | "plugin-cache"

export interface BackupSelection {
  config: boolean
  secrets: boolean
  data: boolean
  toolkitState: boolean
  pluginManifest: boolean
  toolOutput: boolean
  logs: boolean
  pluginCache: boolean
}

export const COMPLETE_BACKUP_SELECTION: BackupSelection = {
  config: true,
  secrets: false,
  data: true,
  toolkitState: true,
  pluginManifest: true,
  toolOutput: false,
  logs: false,
  pluginCache: false,
}

const SELECTION_KEYS: readonly (keyof BackupSelection)[] = [
  "config",
  "secrets",
  "data",
  "toolkitState",
  "pluginManifest",
  "toolOutput",
  "logs",
  "pluginCache",
]

export function normalizeBackupSelection(input: unknown): BackupSelection {
  const raw = input && typeof input === "object" ? (input as Record<string, unknown>) : {}
  return Object.fromEntries(SELECTION_KEYS.map((key) => [key, raw[key] === true])) as unknown as BackupSelection
}

export interface BackupFs {
  readdir: (p: string) => Promise<{ name: string; isDirectory: () => boolean; isFile: () => boolean; isSymbolicLink: () => boolean }[]>
  lstat: (p: string) => Promise<Pick<Stats, "size" | "isDirectory" | "isFile" | "isSymbolicLink">>
  mkdir: (p: string, options: { recursive: boolean }) => Promise<unknown>
  copyFile: (src: string, dest: string) => Promise<void>
  writeFile: (p: string, data: string) => Promise<void>
  createReadStream: (p: string) => AsyncIterable<Uint8Array>
}

const defaultBackupFs: BackupFs = {
  readdir: (p) => defaultFs.readdir(p, { withFileTypes: true }),
  lstat: (p) => defaultFs.lstat(p),
  mkdir: (p, options) => defaultFs.mkdir(p, options),
  copyFile: (src, dest) => defaultFs.copyFile(src, dest),
  writeFile: (p, data) => defaultFs.writeFile(p, data, "utf8"),
  createReadStream: (p) => createReadStream(p),
}

export interface BackupRunner {
  /** Copies a consistent SQLite snapshot; false when sqlite3 is unavailable. */
  sqliteBackup: (sourceDb: string, destDb: string) => Promise<boolean>
}

export interface BackupPlanFile {
  sourcePath: string
  relativePath: string
  category: BackupCategoryId
  bytes: number
  /** Only for the sessions database snapshot entry. */
  database?: boolean
}

export interface BackupExclusion {
  path: string
  reason: string
}

export interface BackupPlan {
  files: BackupPlanFile[]
  generated: { relativePath: string; category: BackupCategoryId; content: string }[]
  exclusions: BackupExclusion[]
  estimatedBytes: number
  warnings: string[]
}

export interface BackupPlanInput {
  roots: HostRoots
  selection: BackupSelection
  destination: string
  workspaceDirectory?: string | null
  /**
   * Allows a destination inside the workspace only after its relative path and
   * symlink components have been validated by the storage RPC server.
   */
  allowValidatedWorkspaceDestination?: boolean
  /** Pre-rendered JSON documents (toolkit state / plugin manifest). */
  generated?: { relativePath: string; category: BackupCategoryId; content: string }[]
  fs?: BackupFs
}

function isMissing(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "ENOENT")
}

function isInside(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate))
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
}

function isStrictlyInside(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate))
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

export async function validateBackupDestination(
  destination: string,
  input: {
    roots: HostRoots
    workspaceDirectory?: string | null
    allowValidatedWorkspaceDestination?: boolean
    fs: BackupFs
  },
): Promise<string[]> {
  const errors: string[] = []
  if (!destination || !path.isAbsolute(destination)) {
    return ["destination-not-absolute"]
  }
  const resolved = path.resolve(destination)
  try {
    const stat = await input.fs.lstat(resolved)
    if (!stat.isDirectory()) errors.push("destination-not-a-directory")
  } catch (error) {
    errors.push(isMissing(error) ? "destination-not-found" : "destination-unreadable")
  }
  for (const root of [input.roots.config, input.roots.cache, input.roots.data, input.roots.state]) {
    const overlapsSource = isInside(root, resolved)
      || (input.allowValidatedWorkspaceDestination === true && isInside(resolved, root))
    if (overlapsSource) errors.push("destination-inside-source")
  }
  if (input.allowValidatedWorkspaceDestination === true) {
    if (!input.workspaceDirectory || !isStrictlyInside(input.workspaceDirectory, resolved)) {
      errors.push("destination-outside-workspace")
    }
  } else if (input.workspaceDirectory && isInside(input.workspaceDirectory, resolved)) {
    errors.push("destination-inside-workspace")
  }
  return errors
}

async function walkFiles(
  fs: BackupFs,
  root: string,
  category: BackupCategoryId,
  relativePrefix: string,
  files: BackupPlanFile[],
  exclusions: BackupExclusion[],
  skip?: (absolutePath: string) => boolean,
): Promise<void> {
  let entries
  try {
    entries = await fs.readdir(root)
  } catch {
    return
  }
  for (const entry of entries) {
    const target = path.join(root, entry.name)
    if (skip?.(target)) {
      exclusions.push({ path: target, reason: "excluded-by-selection" })
      continue
    }
    let stat
    try {
      stat = await fs.lstat(target)
    } catch {
      exclusions.push({ path: target, reason: "stat-failed" })
      continue
    }
    if (stat.isSymbolicLink()) {
      exclusions.push({ path: target, reason: "symlink-skipped" })
      continue
    }
    const relativePath = `${relativePrefix}/${entry.name}`
    if (stat.isDirectory()) {
      await walkFiles(fs, target, category, relativePath, files, exclusions, skip)
    } else if (stat.isFile()) {
      files.push({ sourcePath: target, relativePath, category, bytes: stat.size })
    }
  }
}

export async function planBackup(input: BackupPlanInput): Promise<{ plan: BackupPlan; errors: string[] }> {
  const fs = input.fs ?? defaultBackupFs
  const errors = await validateBackupDestination(input.destination, {
    roots: input.roots,
    workspaceDirectory: input.workspaceDirectory,
    allowValidatedWorkspaceDestination: input.allowValidatedWorkspaceDestination,
    fs,
  })
  const { roots, selection } = input
  const files: BackupPlanFile[] = []
  const exclusions: BackupExclusion[] = []
  const warnings: string[] = []

  if (selection.config || selection.secrets) {
    const authPath = path.join(roots.config, "auth.json")
    if (selection.config) {
      await walkFiles(fs, roots.config, "config", "config", files, exclusions, (p) => p === authPath)
    }
    if (selection.secrets) {
      try {
        const stat = await fs.lstat(authPath)
        if (stat.isFile()) files.push({ sourcePath: authPath, relativePath: "secrets/auth.json", category: "secrets", bytes: stat.size })
      } catch {
        warnings.push("secrets-selected-but-auth-json-missing")
      }
    } else if (selection.config) {
      exclusions.push({ path: authPath, reason: "secrets-excluded" })
    }
  }

  if (selection.data) {
    const dbPath = path.join(roots.data, "opencode.db")
    try {
      const stat = await fs.lstat(dbPath)
      if (stat.isFile()) files.push({ sourcePath: dbPath, relativePath: "data/opencode.db", category: "data", bytes: stat.size, database: true })
    } catch {
      warnings.push("database-not-found")
    }
    await walkFiles(fs, path.join(roots.data, "snapshot"), "data", "data/snapshot", files, exclusions)
    await walkFiles(fs, path.join(roots.data, "storage"), "data", "data/storage", files, exclusions)
  }
  if (selection.toolOutput) {
    await walkFiles(fs, path.join(roots.data, "tool-output"), "tool-output", "tool-output", files, exclusions)
  }
  if (selection.logs) {
    await walkFiles(fs, path.join(roots.data, "log"), "logs", "logs", files, exclusions)
  }
  if (selection.pluginCache) {
    await walkFiles(fs, path.join(roots.cache, "npm"), "plugin-cache", "plugin-cache/npm", files, exclusions)
  }

  const generated = input.generated ?? []
  const estimatedBytes =
    files.reduce((sum, f) => sum + f.bytes, 0) + generated.reduce((sum, g) => sum + Buffer.byteLength(g.content, "utf8"), 0)

  return { plan: { files, generated, exclusions, estimatedBytes, warnings }, errors }
}

export interface BackupManifestFile {
  path: string
  category: string
  bytes: number
  sha256: string
}

export interface BackupManifest {
  version: 1
  createdAt: number
  folder: string
  status: "complete" | "partial"
  cancelled: boolean
  dbCopy: "sqlite-backup" | "live-triple" | "not-included"
  secretsIncluded: boolean
  appVersion?: string
  files: BackupManifestFile[]
  exclusions: BackupExclusion[]
  warnings: string[]
  totalBytes: number
}

export interface BackupProgress {
  doneFiles: number
  totalFiles: number
  doneBytes: number
  totalBytes: number
}

export interface BackupResult {
  folder: string
  manifest: BackupManifest
}

export interface ExecuteBackupInput {
  plan: BackupPlan
  destination: string
  roots: HostRoots
  selection: BackupSelection
  appVersion?: string
}

export interface ExecuteBackupDeps {
  fs?: BackupFs
  runner?: BackupRunner
  now?: () => number
  isCancelled?: () => boolean
  onProgress?: (progress: BackupProgress) => void
}

async function sha256Of(fs: BackupFs, target: string): Promise<string> {
  const hash = createHash("sha256")
  for await (const chunk of fs.createReadStream(target)) hash.update(chunk)
  return hash.digest("hex")
}

function timestampName(now: number): string {
  return `backup-${new Date(now).toISOString().replace(/[:.]/g, "-")}`
}

export async function executeBackup(input: ExecuteBackupInput, deps: ExecuteBackupDeps = {}): Promise<BackupResult> {
  const fs = deps.fs ?? defaultBackupFs
  const runner = deps.runner ?? { sqliteBackup: async () => false }
  const now = deps.now ?? (() => Date.now())
  const createdAt = now()
  const folder = path.join(path.resolve(input.destination), timestampName(createdAt))
  await fs.mkdir(folder, { recursive: true })

  const manifestFiles: BackupManifestFile[] = []
  const exclusions: BackupExclusion[] = [...input.plan.exclusions]
  const warnings: string[] = [...input.plan.warnings]
  let dbCopy: BackupManifest["dbCopy"] = "not-included"
  let cancelled = false
  let failed = false
  let doneBytes = 0
  const totalFiles = input.plan.files.length + input.plan.generated.length
  const totalBytes = input.plan.estimatedBytes
  let doneFiles = 0

  const destFor = (relativePath: string) => path.join(folder, ...relativePath.split("/"))

  for (const file of input.plan.files) {
    if (deps.isCancelled?.()) {
      cancelled = true
      break
    }
    const dest = destFor(file.relativePath)
    try {
      await fs.mkdir(path.dirname(dest), { recursive: true })
      if (file.database) {
        const ok = await runner.sqliteBackup(file.sourcePath, dest)
        if (ok) {
          dbCopy = "sqlite-backup"
        } else {
          dbCopy = "live-triple"
          warnings.push("database-copied-live-triple: stop the OpenCode service for a guaranteed-consistent backup")
          await fs.copyFile(file.sourcePath, dest)
          for (const suffix of ["-wal", "-shm"]) {
            const sidecar = `${file.sourcePath}${suffix}`
            try {
              const stat = await fs.lstat(sidecar)
              if (stat.isFile()) await fs.copyFile(sidecar, destFor(`data/opencode.db${suffix}`))
            } catch {
              // Missing sidecar is fine.
            }
          }
        }
        const digest = await sha256Of(fs, dest)
        const destStat = await fs.lstat(dest)
        manifestFiles.push({ path: file.relativePath, category: file.category, bytes: destStat.size, sha256: digest })
      } else {
        await fs.copyFile(file.sourcePath, dest)
        const digest = await sha256Of(fs, file.sourcePath)
        manifestFiles.push({ path: file.relativePath, category: file.category, bytes: file.bytes, sha256: digest })
      }
      doneBytes += file.bytes
    } catch (error) {
      failed = true
      exclusions.push({ path: file.sourcePath, reason: `copy-failed: ${error instanceof Error ? error.message : String(error)}` })
    }
    doneFiles += 1
    deps.onProgress?.({ doneFiles, totalFiles, doneBytes, totalBytes })
  }

  if (!cancelled) {
    for (const generated of input.plan.generated) {
      if (deps.isCancelled?.()) {
        cancelled = true
        break
      }
      const dest = destFor(generated.relativePath)
      try {
        await fs.mkdir(path.dirname(dest), { recursive: true })
        await fs.writeFile(dest, generated.content)
        const digest = createHash("sha256").update(generated.content, "utf8").digest("hex")
        manifestFiles.push({ path: generated.relativePath, category: generated.category, bytes: Buffer.byteLength(generated.content, "utf8"), sha256: digest })
      } catch (error) {
        failed = true
        exclusions.push({ path: generated.relativePath, reason: `write-failed: ${error instanceof Error ? error.message : String(error)}` })
      }
      doneFiles += 1
      deps.onProgress?.({ doneFiles, totalFiles, doneBytes, totalBytes })
    }
  }

  const manifest: BackupManifest = {
    version: 1,
    createdAt,
    folder,
    status: failed || cancelled ? "partial" : "complete",
    cancelled,
    dbCopy,
    secretsIncluded: input.selection.secrets,
    ...(input.appVersion ? { appVersion: input.appVersion } : {}),
    files: manifestFiles,
    exclusions,
    warnings,
    totalBytes: manifestFiles.reduce((sum, f) => sum + f.bytes, 0),
  }
  await fs.writeFile(path.join(folder, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`)
  return { folder, manifest }
}
