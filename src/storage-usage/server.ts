import { execFile } from "node:child_process"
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
  let lastPreview: CleanupPreview | undefined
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

  const cleanupPreview = async (): Promise<CleanupPreview> => {
    lastPreview = undefined
    const preview = await currentCandidates()
    lastPreview = preview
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
    return preview
  }

  const cleanupExecute = async (input: { paths?: unknown }) => {
    const paths = Array.isArray(input?.paths) ? input.paths.filter((p): p is string => typeof p === "string") : []
    if (!lastPreview || paths.length === 0) throw new Error("cleanup-execute-not-previewed")
    const byPath = new Map(lastPreview.items.map((item) => [item.path, item]))
    if (new Set(paths).size !== paths.length || paths.some(p => !byPath.has(p))) {
      throw new Error("cleanup-execute-not-previewed")
    }
    // Consume consent before awaiting I/O. Recheck the entire selection before
    // deleting anything; never extend it to newly eligible paths.
    lastPreview = undefined
    const current = await currentCandidates()
    const eligible = new Map(current.items.map(item => [item.path, item]))
    const selected = paths.map(p => {
      const before = byPath.get(p)!
      const item = eligible.get(p)
      if (!item || item.category !== before.category || item.reason !== before.reason || item.bytes !== before.bytes) {
        throw new Error("cleanup-review-changed")
      }
      return item
    })
    const result = await executeCleanup(selected, { fs: cleanupFs, roots: deps.roots })
    cached = undefined
    return result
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

  const backupEstimate = async (input: { selection?: unknown; destination?: unknown }) => {
    const selection = normalizeBackupSelection(input?.selection)
    const destination = typeof input?.destination === "string" ? input.destination : ""
    const generated = await buildGenerated(selection)
    const { plan, errors } = await planBackup({
      roots: deps.roots,
      selection,
      destination,
      workspaceDirectory: deps.workspaceDirectory,
      generated,
      fs: backupFs,
    })
    return {
      estimatedBytes: plan.estimatedBytes,
      fileCount: plan.files.length + plan.generated.length,
      errors,
      warnings: plan.warnings,
    }
  }

  const backupStart = async (input: { selection?: unknown; destination?: unknown }) => {
    if (backupState.running) return { started: false, error: "backup-already-running" }
    const selection = normalizeBackupSelection(input?.selection)
    const destination = typeof input?.destination === "string" ? input.destination : ""
    const generated = await buildGenerated(selection)
    const { plan, errors } = await planBackup({
      roots: deps.roots,
      selection,
      destination,
      workspaceDirectory: deps.workspaceDirectory,
      generated,
      fs: backupFs,
    })
    if (errors.length) return { started: false, error: errors[0] }
    backupState.running = true
    backupState.cancelled = false
    backupState.progress = undefined
    void executeBackup(
      { plan, destination, roots: deps.roots, selection, appVersion: deps.appVersion },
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
          folder: result.folder,
          status: result.manifest.status,
          cancelled: result.manifest.cancelled,
          totalBytes: result.manifest.totalBytes,
          fileCount: result.manifest.files.length,
        }
      })
      .catch((error: unknown) => {
        backupState.lastResult = {
          folder: "",
          status: `failed: ${error instanceof Error ? error.message : String(error)}`,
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
    cleanupExecute: (input) => handlers.cleanupExecute(input as { paths?: unknown }),
    scheduleRead: () => handlers.scheduleRead(),
    scheduleWrite: (input) => handlers.scheduleWrite(input as { schedule?: unknown }),
    scheduleHistory: () => handlers.scheduleHistory(),
    backupEstimate: (input) => handlers.backupEstimate(input as { selection?: unknown; destination?: unknown }),
    backupStart: (input) => handlers.backupStart(input as { selection?: unknown; destination?: unknown }),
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
