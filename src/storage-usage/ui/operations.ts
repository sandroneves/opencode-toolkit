import { batch, createSignal } from "solid-js"
import type { BackupProgress, BackupSelection } from "../backup"
import type { CleanupItem, CleanupPreview, CleanupResult } from "../cleanup"
import type { BackupEstimate, BackupLastResult } from "./storage-settings"

type RpcCleanupItem = Omit<CleanupItem, "path"> & { id: string }
type RpcCleanupPreview = { previewId: string; generatedAt: number; totalBytes: number; items: RpcCleanupItem[] }
type RpcCleanupOutcome = Omit<CleanupResult["outcomes"][number], "path"> & { id: string }
type RpcCleanupResult = { outcomes: RpcCleanupOutcome[]; totalFreedBytes: number }
type UiCleanupPreview = Omit<CleanupPreview, "items"> & {
  previewId: string
  items: (CleanupItem & { id: string })[]
}
type BackupInput = { selection: BackupSelection; destinationId: string }
type BackupStatus = { running: boolean; progress?: BackupProgress; lastResult?: BackupLastResult }
export interface StorageOperationsRpc {
  cleanupPreview(input: {}): Promise<RpcCleanupPreview>
  cleanupExecute(input: { previewId: string; itemIds: string[] }): Promise<RpcCleanupResult>
  backupDestination(input: { workspaceRelativePath: string }): Promise<{ destinationId: string }>
  backupEstimate(input: BackupInput): Promise<BackupEstimate>
  backupStart(input: BackupInput): Promise<{ started: boolean; error?: string }>
  backupStatus(input: {}): Promise<BackupStatus>
  backupCancel(input: {}): Promise<{ cancelled: boolean }>
}

/** Owned by GUI setup, not a dialog: dismissing a view never cancels an operation. */
export function createStorageOperations(rpc: StorageOperationsRpc, refresh: () => void, reloadSchedule: () => void) {
  let disposed = false
  const [preview, setPreview] = createSignal<UiCleanupPreview>()
  const [result, setResult] = createSignal<CleanupResult>()
  const [phase, setPhase] = createSignal<"idle" | "preview" | "execute" | "error">("idle")
  const busy = () => phase() === "preview" || phase() === "execute"

  async function onPreview() {
    if (disposed || busy() || result()) return
    setPhase("preview")
    setPreview(undefined)
    try {
      const next = await rpc.cleanupPreview({})
      if (disposed) return
      // The legacy view still keys rows by `path`; carry only the opaque ID in
      // that local field. The native GUI uses IDs; old absolute-path clients
      // are intentionally unsupported.
      const view = {
        ...next,
        items: next.items.map(({ id, ...item }) => ({ ...item, id, path: id })),
      }
      batch(() => {
        setPreview(view)
        setPhase("idle")
      })
      reloadSchedule()
    } catch {
      if (!disposed) setPhase("error")
    }
  }

  async function onExecute(itemIds: string[]) {
    const review = preview()
    if (disposed || busy() || !review || !itemIds.length) return
    const allowed = new Set(review.items.map(item => item.id))
    if (new Set(itemIds).size !== itemIds.length || itemIds.some(id => !allowed.has(id))) return
    setPhase("execute")
    setPreview(undefined)
    try {
      const response = await rpc.cleanupExecute({ previewId: review.previewId, itemIds })
      const outcome: CleanupResult = {
        totalFreedBytes: response.totalFreedBytes,
        outcomes: response.outcomes.map(({ id, ...item }) => ({ ...item, path: id })),
      }
      if (disposed) return
      batch(() => {
        setResult(outcome)
        setPhase("idle")
      })
      refresh()
    } catch {
      if (!disposed) setPhase("error")
    }
  }

  const [status, setStatus] = createSignal<BackupStatus>()
  const [estimate, setEstimate] = createSignal<BackupEstimate>()
  const [backupError, setBackupError] = createSignal(false)
  const [pending, setPending] = createSignal<"estimate" | "start" | "cancel">()
  let validated: (BackupInput & { workspaceRelativePath: string }) | undefined
  let revision = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let pollId = 0
  async function poll() {
    if (disposed) return
    clearTimeout(timer)
    const id = ++pollId
    try {
      const next = await rpc.backupStatus({})
      if (disposed || id !== pollId) return
      setStatus(next)
      if (next.running) timer = setTimeout(poll, 1500)
    } catch {
      if (disposed || id !== pollId) return
      setBackupError(true)
      if (status()?.running) timer = setTimeout(poll, 3000)
    }
  }
  function onResetEstimate() {
    revision++
    validated = undefined
    setEstimate(undefined)
    if (pending() === "estimate") setPending(undefined)
    if (!pending()) setBackupError(false)
  }
  async function onEstimate(selection: BackupSelection, workspaceRelativePath: string) {
    if (disposed || pending() || status()?.running) return
    onResetEstimate()
    const id = revision
    const normalizedPath = workspaceRelativePath.trim()
    if (!isWorkspaceRelativePath(normalizedPath)) {
      setBackupError(true)
      return
    }
    setPending("estimate")
    try {
      const { destinationId } = await rpc.backupDestination({ workspaceRelativePath: normalizedPath })
      if (disposed || id !== revision) return
      if (!destinationId) throw new Error("backup-destination-invalid")
      const input = { selection: { ...selection }, destinationId }
      const next = await rpc.backupEstimate(input)
      if (disposed || id !== revision) return
      if (!next.errors.length) validated = { ...input, workspaceRelativePath: normalizedPath }
      setEstimate(next)
    } catch {
      if (!disposed && id === revision) setBackupError(true)
    } finally {
      if (!disposed && id === revision) setPending(undefined)
    }
  }
  async function onStart(selection: BackupSelection, workspaceRelativePath: string) {
    const input = validated
    if (
      disposed
      || pending()
      || status()?.running
      || !input
      || input.workspaceRelativePath !== workspaceRelativePath.trim()
    ) return
    if ((Object.keys(input.selection) as (keyof BackupSelection)[]).some(k => input.selection[k] !== selection[k])) return
    setPending("start")
    onResetEstimate()
    setBackupError(false)
    try {
      const response = await rpc.backupStart({ selection: input.selection, destinationId: input.destinationId })
      if (disposed) return
      if (response.started) setStatus({ running: true })
      else setBackupError(true)
      await poll()
    } catch {
      if (!disposed) setBackupError(true)
    } finally {
      if (!disposed) setPending(undefined)
    }
  }
  async function onCancel() {
    if (disposed || pending() || !status()?.running) return
    setPending("cancel")
    setBackupError(false)
    try {
      await rpc.backupCancel({})
      await poll()
    } catch {
      if (!disposed) setBackupError(true)
    } finally {
      if (!disposed) setPending(undefined)
    }
  }
  return {
    cleanup: {
      preview, result, busy, executing: () => phase() === "execute", error: () => phase() === "error",
      onPreview, onExecute, onDismissResult: () => setResult(undefined),
    },
    backup: {
      status, estimate, busy: () => pending() !== undefined, error: backupError,
      onEstimate, onStart, onCancel, onResetEstimate,
    },
    dispose() {
      disposed = true
      clearTimeout(timer)
    },
  }
}

function isWorkspaceRelativePath(value: string): boolean {
  if (!value || value.includes("\0") || value.startsWith("/") || value.startsWith("\\") || /^[A-Za-z]:/.test(value)) {
    return false
  }
  return !value.split(/[\\/]/).some(segment => segment === "..")
}
