import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { promises as defaultFs } from "node:fs"
import { homedir } from "node:os"
import path from "node:path"
import type { Plugin } from "@opencode/plugin"
import { resolveHostRoots, type HostRoots } from "./paths"
import { scanStorage, type ScanFileSystem, type StorageSnapshot } from "./scan"
import { normalizeStorageSettings, type StorageSettings } from "./settings"
import { StorageUsage, type StorageSnapshotResult } from "./rpc"
import { collectReferencedPlugins, extractPluginSpecs, parseJsonc, type ReferencedPlugins } from "./referenced"
import {
  executeCleanup,
  planCleanup,
  type CleanupFs,
  type CleanupPreview,
} from "./cleanup"
import {
  appendAudit,
  isScheduleDue,
  normalizeStorageSchedule,
  planScheduledCleanup,
  type AuditRecord,
  type StorageSchedule,
} from "./schedule"
import {
  executeBackup,
  normalizeBackupSelection,
  planBackup,
  type BackupFs,
  type BackupProgress,
  type BackupRunner,
  type BackupSelection,
} from "./backup"

const SETTINGS_KEY = "storage.settings.v1"
const SCHEDULE_KEY = "storage.schedule.v1"
const AUDIT_KEY = "storage.audit.v1"
const TOOLKIT_STATE_KEYS = [SETTINGS_KEY, SCHEDULE_KEY, AUDIT_KEY, "scheduled-tasks.v1"]
const CLEANUP_PREVIEW_TTL_MS = 5 * 60 * 1000
const BACKUP_DESTINATION_TTL_MS = 5 * 60 * 1000

type StoredCleanupPreview = {
  previewId: string
  generatedAt: number
  expiresAt: number
  totalBytes: number
  items: Map<string, CleanupPreview["items"][number]>
}

type StoredBackupDestination = {
  destination: string
  expiresAt: number
  estimateRevision?: number
  estimatedSelection?: BackupSelection
}

const defaultSqliteRunner: BackupRunner = {
  sqliteBackup: async (sourceDb, destDb) => {
    try {
      await new Promise<void>((resolve, reject) => {
        const child = execFile("sqlite3", [sourceDb], { timeout: 300_000, windowsHide: true }, (error) => {
          if (error) reject(error)
          else resolve()
        })
        child.stdin?.end(`.backup ${destDb}\n`)
      })
      const stat = await defaultFs.stat(destDb).catch(() => undefined)
      return Boolean(stat?.isFile() && stat.size > 0)
    } catch {
      return false
    }
  },
}

export interface StorageSettingsStore {
  get: (key: string) => Promise<unknown>
  set: (key: string, value: unknown) => Promise<void> | void
}

export interface StorageHandlersDeps {
  storage?: StorageSettingsStore
  roots: HostRoots
  scanImpl?: (roots: HostRoots) => Promise<StorageSnapshot>
  loadedDirectories?: () => Promise<string[]>
  now?: () => number
  /** Config files consulted for the referenced-plugin set. */
  referencedFiles?: readonly string[]
  readTextFile?: (filePath: string) => Promise<string>
  workspaceDirectory?: string | null
  pluginEntries?: () => Promise<unknown[]>
  appVersion?: string
  backupFs?: BackupFs
  sqliteRunner?: BackupRunner
  walkFs?: ScanFileSystem
  cleanupFs?: CleanupFs
}

/**
 * Derives npm cache key names from loaded plugin directories. A loaded
 * plugin directory looks like `<cache>/npm/<key>/<generation>/node_modules/<pkg>`
 * (scoped keys are two segments). Unparseable entries are ignored.
 */
export function loadedCacheKeys(directories: readonly string[]): Set<string> {
  const keys = new Set<string>()
  for (const directory of directories) {
    const segments = directory.split(/[\\/]+/).filter(Boolean)
    const npmIndex = segments.lastIndexOf("npm")
    const first = npmIndex >= 0 ? segments[npmIndex + 1] : undefined
    const second = npmIndex >= 0 ? segments[npmIndex + 2] : undefined
    const key = first && first.startsWith("@") && second ? `${first}/${second}` : first
    if (key) keys.add(key)
  }
  return keys
}

function normalizeAuditRuns(value: unknown): AuditRecord[] {
  if (!Array.isArray(value)) return []
  const runs: AuditRecord[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue
    const raw = entry as Record<string, unknown>
    if (typeof raw.ranAt !== "number" || !Number.isFinite(raw.ranAt)) continue
    runs.push({
      ranAt: raw.ranAt,
      mode: raw.mode === "auto" ? "auto" : "report",
      plannedItems: typeof raw.plannedItems === "number" ? raw.plannedItems : 0,
      plannedBytes: typeof raw.plannedBytes === "number" ? raw.plannedBytes : 0,
      freedBytes: typeof raw.freedBytes === "number" ? raw.freedBytes : 0,
      deferredCount: typeof raw.deferredCount === "number" ? raw.deferredCount : 0,
      outcome: typeof raw.outcome === "string" ? raw.outcome : "unknown",
    })
  }
  return runs.slice(-20)
}

function isAbsolutePath(value: string): boolean {
  return path.isAbsolute(value)
    || path.posix.isAbsolute(value)
    || path.win32.isAbsolute(value)
    || /^[A-Za-z]:/.test(value)
}

function isStrictlyInside(root: string, candidate: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(candidate))
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

const SAFE_BACKUP_ERRORS = new Set([
  "destination-not-a-directory",
  "destination-not-found",
  "destination-unreadable",
  "destination-inside-source",
  "destination-inside-workspace",
  "destination-outside-workspace",
])
const SAFE_BACKUP_WARNINGS = new Set([
  "database-not-found",
  "secrets-selected-but-auth-json-missing",
])

function sanitizeBackupMessage(value: string, allowed: ReadonlySet<string>, fallback: string): string {
  return allowed.has(value) ? value : fallback
}

function sameBackupSelection(left: BackupSelection, right: BackupSelection): boolean {
  return left.config === right.config
    && left.secrets === right.secrets
    && left.data === right.data
    && left.toolkitState === right.toolkitState
    && left.pluginManifest === right.pluginManifest
    && left.toolOutput === right.toolOutput
    && left.logs === right.logs
    && left.pluginCache === right.pluginCache
}

export function createStorageUsageHandlers(deps: StorageHandlersDeps) {
  const now = deps.now ?? (() => Date.now())
  const scanImpl = deps.scanImpl ?? ((roots: HostRoots) => scanStorage(roots, { now }))
  const readTextFile = deps.readTextFile ?? ((p: string) => defaultFs.readFile(p, "utf8"))
  const walkFs = deps.walkFs ?? defaultFs
  const cleanupFs: CleanupFs = deps.cleanupFs ?? (defaultFs as unknown as CleanupFs)
  const backupFs = deps.backupFs ?? (defaultFs as unknown as unknown as BackupFs)
  const sqliteRunner = deps.sqliteRunner ?? defaultSqliteRunner

  let memorySettings: StorageSettings | undefined
  let memorySchedule: StorageSchedule | undefined
  let memoryAudit: AuditRecord[] | undefined
  let cached: StorageSnapshotResult | undefined
  let lastPreview: StoredCleanupPreview | undefined
  let previewSequence = 0
  const backupDestinations = new Map<string, StoredBackupDestination>()
  const backupState: {
    running: boolean
    cancelled: boolean
    progress?: BackupProgress
    lastResult?: { folder: string; status: string; cancelled: boolean; totalBytes: number; fileCount: number }
  } = { running: false, cancelled: false }

  const storeGet = async (key: string): Promise<unknown> => {
    if (!deps.storage) return undefined
    try {
      return await deps.storage.get(key)
    } catch {
      return undefined
    }
  }

  const storeSet = async (key: string, value: unknown): Promise<void> => {
    if (!deps.storage) return
    try {
      await deps.storage.set(key, value)
    } catch {
      // In-memory state still applies for this server lifetime.
    }
  }

  const settingsRead = async (): Promise<StorageSettings> => {
    if (memorySettings) return memorySettings
    memorySettings = normalizeStorageSettings(await storeGet(SETTINGS_KEY))
    return memorySettings
  }

  const settingsWrite = async (input: { settings?: unknown }): Promise<StorageSettings> => {
    const settings = normalizeStorageSettings(input?.settings)
    memorySettings = settings
    await storeSet(SETTINGS_KEY, settings)
    return settings
  }

  const scheduleRead = async (): Promise<StorageSchedule> => {
    if (memorySchedule) return memorySchedule
    memorySchedule = normalizeStorageSchedule(await storeGet(SCHEDULE_KEY))
    return memorySchedule
  }

  const scheduleWrite = async (input: { schedule?: unknown }): Promise<StorageSchedule> => {
    const schedule = normalizeStorageSchedule(input?.schedule)
    // Preserve server-owned fields the client cannot set.
    const previous = await scheduleRead()
    schedule.lastRunAt = previous.lastRunAt
    schedule.previewSeen = { ...previous.previewSeen }
    memorySchedule = schedule
    await storeSet(SCHEDULE_KEY, schedule)
    return schedule
  }

  const auditRead = async (): Promise<AuditRecord[]> => {
    if (memoryAudit) return memoryAudit
    memoryAudit = normalizeAuditRuns(await storeGet(AUDIT_KEY))
    return memoryAudit
  }

  const auditAppend = async (record: AuditRecord): Promise<AuditRecord[]> => {
    memoryAudit = appendAudit(await auditRead(), record)
    await storeSet(AUDIT_KEY, memoryAudit)
    return memoryAudit
  }

  const referenced = async (): Promise<ReferencedPlugins> =>
    collectReferencedPlugins(deps.referencedFiles ?? [], readTextFile)

  const scan = async (input?: { fresh?: unknown }, requireLoadedState = false): Promise<StorageSnapshotResult> => {
    if (cached && input?.fresh !== true) return cached
    const snapshot = await scanImpl(deps.roots)
    let loaded = new Set<string>()
    try {
      loaded = loadedCacheKeys((await deps.loadedDirectories?.()) ?? [])
    } catch {
      if (requireLoadedState) throw new Error("cleanup-loaded-state-unavailable")
    }
    cached = {
      ...snapshot,
      pluginKeys: snapshot.pluginKeys.map((key) => ({ ...key, loaded: loaded.has(key.key) })),
    }
    return cached
  }

  const currentCandidates = async (): Promise<CleanupPreview> => {
    const snapshot = await scan({ fresh: true }, true)
    return planCleanup(
      { snapshot, settings: await settingsRead(), refs: await referenced(), now: now() },
      walkFs,
    )
  }

  const cleanupPreview = async () => {
    const requestId = ++previewSequence
    lastPreview = undefined
    let preview: CleanupPreview
    try {
      preview = await currentCandidates()
    } catch (error) {
      const message = error instanceof Error ? error.message : ""
      if (message === "cleanup-loaded-state-unavailable") throw new Error(message)
      throw new Error("cleanup-preview-failed")
    }
    if (requestId !== previewSequence) throw new Error("cleanup-preview-superseded")
    const previewId = randomUUID()
    const items = preview.items.map(({ path: _path, ...item }) => ({ id: randomUUID(), ...item }))
    const itemMap = new Map(preview.items.map((item, index) => [items[index].id, item]))
    lastPreview = {
      previewId,
      generatedAt: preview.generatedAt,
      expiresAt: now() + CLEANUP_PREVIEW_TTL_MS,
      totalBytes: preview.totalBytes,
      items: itemMap,
    }
    // Record which categories the owner has now previewed (Phase 3 gate).
    const categories = new Set(preview.items.map((item) => item.category))
    if (categories.size) {
      const schedule = await scheduleRead()
      const changed = [...categories].some((category) => !schedule.previewSeen[category])
      if (changed) {
        for (const category of categories) schedule.previewSeen[category] = true
        memorySchedule = schedule
        await storeSet(SCHEDULE_KEY, schedule)
      }
    }
    return {
      previewId,
      generatedAt: preview.generatedAt,
      totalBytes: preview.totalBytes,
      items,
    }
  }

  const cleanupExecute = async (input: { previewId?: unknown; itemIds?: unknown }) => {
    const preview = lastPreview
    const rawItemIds = Array.isArray(input?.itemIds) ? input.itemIds : undefined
    const itemIds = rawItemIds?.filter((id): id is string => typeof id === "string") ?? []
    if (
      !preview
      || input?.previewId !== preview.previewId
      || now() > preview.expiresAt
      || itemIds.length === 0
      || itemIds.length !== rawItemIds?.length
      || new Set(itemIds).size !== itemIds.length
      || itemIds.some(id => !preview.items.has(id))
    ) {
      throw new Error("cleanup-execute-not-previewed")
    }
    const selected = itemIds.map(id => preview.items.get(id)!)
    // Consume consent before awaiting I/O. Recheck the entire selection before
    // deleting anything; never extend it to newly eligible paths. IDs and
    // paths from the old absolute-path RPC shape are not accepted here.
    lastPreview = undefined
    let current: CleanupPreview
    try {
      current = await currentCandidates()
    } catch {
      throw new Error("cleanup-review-changed")
    }
    const eligible = new Map(current.items.map(item => [item.path, item]))
    const rechecked = selected.map(before => {
      const item = eligible.get(before.path)
      if (!item || item.category !== before.category || item.reason !== before.reason || item.bytes !== before.bytes) {
        throw new Error("cleanup-review-changed")
      }
      return item
    })
    let result: Awaited<ReturnType<typeof executeCleanup>>
    try {
      result = await executeCleanup(rechecked, { fs: cleanupFs, roots: deps.roots })
    } catch {
      throw new Error("cleanup-execute-failed")
    }
    cached = undefined
    const idsByPath = new Map(selected.map((item, index) => [item.path, itemIds[index]]))
    return {
      outcomes: result.outcomes.map(outcome => ({
        id: idsByPath.get(outcome.path) ?? "unknown-item",
        category: outcome.category,
        status: outcome.status,
        bytesFreed: outcome.bytesFreed,
        ...(outcome.error
          ? { error: outcome.error === "outside-host-roots" || outcome.error === "refused-symlink"
            ? outcome.error
            : "cleanup-item-failed" }
          : {}),
      })),
      totalFreedBytes: result.totalFreedBytes,
    }
  }

  const runScheduledOnce = async (at?: number): Promise<AuditRecord | undefined> => {
    const ranAt = at ?? now()
    const schedule = await scheduleRead()
    if (!isScheduleDue(schedule, ranAt)) return undefined
    const snapshot = await scan({ fresh: true })
    const preview = await planCleanup(
      { snapshot, settings: await settingsRead(), refs: await referenced(), now: ranAt },
      walkFs,
    )
    const planned = planScheduledCleanup(preview, schedule)
    let freedBytes = 0
    if (planned.items.length) {
      const result = await executeCleanup(planned.items, { fs: cleanupFs, roots: deps.roots })
      freedBytes = result.totalFreedBytes
      cached = undefined
    }
    const record: AuditRecord = {
      ranAt,
      mode: schedule.mode,
      plannedItems: planned.items.length,
      plannedBytes: planned.totalBytes,
      freedBytes,
      deferredCount: planned.deferredCount,
      outcome: schedule.mode === "report" ? "report-only" : "completed",
    }
    await auditAppend(record)
    schedule.lastRunAt = ranAt
    memorySchedule = schedule
    await storeSet(SCHEDULE_KEY, schedule)
    return record
  }

  const configuredSpecs = async (): Promise<string[]> => {
    const specs = new Set<string>()
    for (const file of deps.referencedFiles ?? []) {
      try {
        for (const spec of extractPluginSpecs(parseJsonc(await readTextFile(file)))) specs.add(spec)
      } catch {
        // Manifest is best-effort; unreadable configs are skipped.
      }
    }
    return [...specs]
  }

  const buildGenerated = async (selection: BackupSelection) => {
    const generated: { relativePath: string; category: "toolkit-state" | "plugin-manifest"; content: string }[] = []
    if (selection.pluginManifest) {
      let plugins: unknown[] = []
      try {
        plugins = (await deps.pluginEntries?.()) ?? []
      } catch {
        plugins = []
      }
      generated.push({
        relativePath: "plugin-manifest.json",
        category: "plugin-manifest",
        content: `${JSON.stringify({ generatedAt: now(), appVersion: deps.appVersion, plugins, configuredSpecs: await configuredSpecs() }, null, 2)}\n`,
      })
    }
    if (selection.toolkitState) {
      const storage: Record<string, unknown> = {}
      for (const key of TOOLKIT_STATE_KEYS) {
        const value = await storeGet(key)
        if (value !== undefined) storage[key] = value
      }
      generated.push({
        relativePath: "toolkit-state.json",
        category: "toolkit-state",
        content: `${JSON.stringify({ exportedAt: now(), storage }, null, 2)}\n`,
      })
    }
    return generated
  }

  const validateBackupDestinationPath = async (destination: string) => {
    const workspace = deps.workspaceDirectory
    if (!workspace || !isStrictlyInside(workspace, destination)) throw new Error("backup-destination-unsafe")
    const relative = path.relative(path.resolve(workspace), path.resolve(destination))
    let cursor = path.resolve(workspace)
    const components = [cursor, ...relative.split(path.sep).filter(Boolean).map(segment => {
      cursor = path.join(cursor, segment)
      return cursor
    })]
    for (let index = 0; index < components.length; index++) {
      let stat
      try {
        stat = await backupFs.lstat(components[index])
      } catch {
        throw new Error("backup-destination-unsafe")
      }
      if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error("backup-destination-unsafe")
    }
    const { errors } = await planBackup({
      roots: deps.roots,
      selection: normalizeBackupSelection({}),
      destination,
      workspaceDirectory: workspace,
      allowValidatedWorkspaceDestination: true,
      generated: [],
      fs: backupFs,
    })
    if (errors.length) throw new Error("backup-destination-unsafe")
  }

  const backupDestination = async (input: { workspaceRelativePath?: unknown }) => {
    const rawPath = input?.workspaceRelativePath
    if (typeof rawPath !== "string" || rawPath.length > 32_768) {
      throw new Error("backup-destination-invalid")
    }
    const relativePath = rawPath.trim()
    const segments = relativePath.split(/[\\/]/)
    if (
      !deps.workspaceDirectory
      || !relativePath
      || relativePath.includes("\0")
      || isAbsolutePath(relativePath)
      || segments.some(segment => segment === "..")
    ) {
      throw new Error("backup-destination-invalid")
    }
    let destination: string
    try {
      destination = path.resolve(deps.workspaceDirectory, relativePath)
      await validateBackupDestinationPath(destination)
    } catch {
      throw new Error("backup-destination-unsafe")
    }
    const destinationId = randomUUID()
    backupDestinations.set(destinationId, {
      destination,
      expiresAt: now() + BACKUP_DESTINATION_TTL_MS,
    })
    for (const [id, token] of backupDestinations) {
      if (now() > token.expiresAt) backupDestinations.delete(id)
    }
    return { destinationId }
  }

  const getBackupDestination = (destinationId: unknown): StoredBackupDestination | undefined => {
    if (typeof destinationId !== "string") return undefined
    const destination = backupDestinations.get(destinationId)
    if (!destination) return undefined
    if (now() > destination.expiresAt) {
      backupDestinations.delete(destinationId)
      return undefined
    }
    return destination
  }

  const backupEstimate = async (input: { selection?: unknown; destinationId?: unknown }) => {
    const token = getBackupDestination(input?.destinationId)
    if (!token) {
      return { estimatedBytes: 0, fileCount: 0, errors: ["backup-destination-invalid"], warnings: [] }
    }
    const estimateRevision = (token.estimateRevision ?? 0) + 1
    token.estimateRevision = estimateRevision
    token.estimatedSelection = undefined
    const selection = normalizeBackupSelection(input?.selection)
    try {
      await validateBackupDestinationPath(token.destination)
      const generated = await buildGenerated(selection)
      const { plan, errors } = await planBackup({
        roots: deps.roots,
        selection,
        destination: token.destination,
        workspaceDirectory: deps.workspaceDirectory,
        allowValidatedWorkspaceDestination: true,
        generated,
        fs: backupFs,
      })
      if (getBackupDestination(input?.destinationId) !== token || token.estimateRevision !== estimateRevision) {
        return { estimatedBytes: 0, fileCount: 0, errors: ["backup-destination-invalid"], warnings: [] }
      }
      token.estimatedSelection = errors.length ? undefined : selection
      return {
        estimatedBytes: plan.estimatedBytes,
        fileCount: plan.files.length + plan.generated.length,
        errors: errors.map(error => sanitizeBackupMessage(error, SAFE_BACKUP_ERRORS, "backup-validation-failed")),
        warnings: plan.warnings.map(warning => sanitizeBackupMessage(warning, SAFE_BACKUP_WARNINGS, "backup-warning")),
      }
    } catch {
      return { estimatedBytes: 0, fileCount: 0, errors: ["backup-estimate-failed"], warnings: [] }
    }
  }

  const backupStart = async (input: { selection?: unknown; destinationId?: unknown }) => {
    if (backupState.running) return { started: false, error: "backup-already-running" }
    const destinationId = input?.destinationId
    const token = getBackupDestination(destinationId)
    if (!token || typeof destinationId !== "string") {
      return { started: false, error: "backup-destination-invalid" }
    }
    const selection = normalizeBackupSelection(input?.selection)
    if (!token.estimatedSelection) return { started: false, error: "backup-estimate-mismatch" }
    if (!sameBackupSelection(token.estimatedSelection, selection)) {
      return { started: false, error: "backup-selection-mismatch" }
    }
    let generated: Awaited<ReturnType<typeof buildGenerated>>
    let plan: Awaited<ReturnType<typeof planBackup>>["plan"]
    let errors: string[]
    try {
      await validateBackupDestinationPath(token.destination)
      generated = await buildGenerated(selection)
      const planned = await planBackup({
        roots: deps.roots,
        selection,
        destination: token.destination,
        workspaceDirectory: deps.workspaceDirectory,
        allowValidatedWorkspaceDestination: true,
        generated,
        fs: backupFs,
      })
      plan = planned.plan
      errors = planned.errors
      await validateBackupDestinationPath(token.destination)
    } catch {
      return { started: false, error: "backup-validation-failed" }
    }
    if (errors.length) {
      return { started: false, error: sanitizeBackupMessage(errors[0], SAFE_BACKUP_ERRORS, "backup-validation-failed") }
    }
    if (getBackupDestination(destinationId) !== token) {
      return { started: false, error: "backup-destination-invalid" }
    }
    // A destination token is single-use only after the plan is valid.
    backupDestinations.delete(destinationId)
    backupState.running = true
    backupState.cancelled = false
    backupState.progress = undefined
    void executeBackup(
      { plan, destination: token.destination, roots: deps.roots, selection, appVersion: deps.appVersion },
      {
        fs: backupFs,
        runner: sqliteRunner,
        now,
        isCancelled: () => backupState.cancelled,
        onProgress: (progress) => {
          backupState.progress = progress
        },
      },
    )
      .then((result) => {
        backupState.lastResult = {
          folder: "",
          status: result.manifest.status,
          cancelled: result.manifest.cancelled,
          totalBytes: result.manifest.totalBytes,
          fileCount: result.manifest.files.length,
        }
      })
      .catch((error: unknown) => {
        backupState.lastResult = {
          folder: "",
          status: "failed",
          cancelled: false,
          totalBytes: 0,
          fileCount: 0,
        }
      })
      .finally(() => {
        backupState.running = false
      })
    return { started: true }
  }

  const backupStatus = async () => ({
    running: backupState.running,
    ...(backupState.progress ? { progress: backupState.progress } : {}),
    ...(backupState.lastResult ? { lastResult: backupState.lastResult } : {}),
  })

  const backupCancel = async () => {
    if (backupState.running) backupState.cancelled = true
    return { cancelled: backupState.running }
  }

  return {
    scan,
    settingsRead,
    settingsWrite,
    cleanupPreview,
    cleanupExecute,
    scheduleRead,
    scheduleWrite,
    scheduleHistory: async () => ({ runs: await auditRead() }),
    runScheduledOnce,
    backupDestination,
    backupEstimate,
    backupStart,
    backupStatus,
    backupCancel,
  }
}

function settingsStore(ctx: Plugin.Context): StorageSettingsStore | undefined {
  const storage = (ctx as unknown as { storage?: Partial<StorageSettingsStore> }).storage
  if (storage && typeof storage.get === "function" && typeof storage.set === "function") {
    return {
      get: (key: string) => storage.get!(key),
      set: (key: string, value: unknown) => storage.set!(key, value),
    }
  }
  return undefined
}

function pluginListItems(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === "object") {
    const record = raw as { plugins?: unknown; data?: unknown }
    if (Array.isArray(record.plugins)) return record.plugins
    if (Array.isArray(record.data)) return record.data
  }
  return []
}

function extractDirectories(raw: unknown): string[] {
  const directories: string[] = []
  for (const item of pluginListItems(raw)) {
    if (!item || typeof item !== "object") continue
    const record = item as Record<string, unknown>
    const directory = record.directory ?? record.path
    if (typeof directory === "string" && directory) directories.push(directory)
  }
  return directories
}

function extractPluginEntries(raw: unknown): unknown[] {
  return pluginListItems(raw).map((item) => {
    if (!item || typeof item !== "object") return item
    const record = item as Record<string, unknown>
    const picked: Record<string, unknown> = {}
    for (const field of ["id", "name", "version", "source", "directory"]) {
      if (typeof record[field] === "string") picked[field] = record[field]
    }
    return picked
  })
}

function configFiles(roots: HostRoots, workspaceDirectory: string | null): string[] {
  const files = [
    path.join(roots.config, "opencode.jsonc"),
    path.join(roots.config, "opencode.json"),
    path.join(roots.config, "cli.json"),
  ]
  if (workspaceDirectory) {
    files.push(
      path.join(workspaceDirectory, "opencode.jsonc"),
      path.join(workspaceDirectory, "opencode.json"),
      path.join(workspaceDirectory, ".opencode", "opencode.jsonc"),
      path.join(workspaceDirectory, ".opencode", "opencode.json"),
    )
  }
  return [...new Set(files)]
}

export async function setupStorageUsage(ctx: Plugin.Context): Promise<() => Promise<void>> {
  const roots = resolveHostRoots(process.env, homedir())
  const workspaceDirectory =
    typeof (ctx as unknown as { location?: { directory?: unknown } }).location?.directory === "string"
      ? ((ctx as unknown as { location: { directory: string } }).location.directory as string)
      : null
  const listPlugins = async (): Promise<unknown> => {
    try {
      const list = (ctx.plugin.list as unknown as () => Promise<unknown>).call(ctx.plugin)
      return await list
    } catch {
      return []
    }
  }
  const handlers = createStorageUsageHandlers({
    storage: settingsStore(ctx),
    roots,
    referencedFiles: configFiles(roots, workspaceDirectory),
    workspaceDirectory,
    appVersion: typeof (ctx as unknown as { app?: { version?: unknown } }).app?.version === "string"
      ? ((ctx as unknown as { app: { version: string } }).app.version as string)
      : undefined,
    // A failed lookup is not evidence that no plugin is running.
    loadedDirectories: async () => extractDirectories(await ctx.plugin.list()),
    pluginEntries: async () => extractPluginEntries(await listPlugins()),
  })
  const registration = await ctx.rpc.register(StorageUsage, {
    scan: (input) => handlers.scan(input as { fresh?: unknown } | undefined),
    settingsRead: () => handlers.settingsRead(),
    settingsWrite: (input) => handlers.settingsWrite(input as { settings?: unknown }),
    cleanupPreview: () => handlers.cleanupPreview(),
    cleanupExecute: (input) => handlers.cleanupExecute(input as { previewId?: unknown; itemIds?: unknown }),
    scheduleRead: () => handlers.scheduleRead(),
    scheduleWrite: (input) => handlers.scheduleWrite(input as { schedule?: unknown }),
    scheduleHistory: () => handlers.scheduleHistory(),
    backupDestination: (input) => handlers.backupDestination(input as { workspaceRelativePath?: unknown }),
    backupEstimate: (input) => handlers.backupEstimate(input as { selection?: unknown; destinationId?: unknown }),
    backupStart: (input) => handlers.backupStart(input as { selection?: unknown; destinationId?: unknown }),
    backupStatus: () => handlers.backupStatus(),
    backupCancel: () => handlers.backupCancel(),
  })
  const tick = () => {
    void handlers.runScheduledOnce().catch(() => {})
  }
  tick()
  const timer = setInterval(tick, 60_000)
  ;(timer as unknown as { unref?: () => void }).unref?.()
  return async () => {
    clearInterval(timer)
    await registration.dispose()
  }
}
