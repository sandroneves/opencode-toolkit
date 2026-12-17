import { batch, createSignal } from "solid-js"
import type { BackupProgress, BackupSelection } from "../backup"
import type { CleanupPreview, CleanupResult } from "../cleanup"
import type { BackupEstimate, BackupLastResult } from "./storage-settings"

type BackupInput = { selection: BackupSelection; destination: string }
type BackupStatus = { running: boolean; progress?: BackupProgress; lastResult?: BackupLastResult }
export interface StorageOperationsRpc {
  cleanupPreview(input: {}): Promise<CleanupPreview>
  cleanupExecute(input: { paths: string[] }): Promise<CleanupResult>
  backupEstimate(input: BackupInput): Promise<BackupEstimate>
  backupStart(input: BackupInput): Promise<{ started: boolean; error?: string }>
  backupStatus(input: {}): Promise<BackupStatus>
  backupCancel(input: {}): Promise<{ cancelled: boolean }>
}

/** Owned by GUI setup, not a dialog: dismissing a view never cancels an operation. */
export function createStorageOperations(rpc: StorageOperationsRpc, refresh: () => void, reloadSchedule: () => void) {
  let disposed = false
  const [preview, setPreview] = createSignal<CleanupPreview>()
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
      batch(() => {
        setPreview(next)
        setPhase("idle")
      })
      reloadSchedule()
    } catch {
      if (!disposed) setPhase("error")
    }
  }

  async function onExecute(paths: string[]) {
    const review = preview()
    if (disposed || busy() || !review || !paths.length) return
    const allowed = new Set(review.items.map(item => item.path))
    if (new Set(paths).size !== paths.length || paths.some(path => !allowed.has(path))) return
    setPhase("execute")
    setPreview(undefined)
    try {
      const outcome = await rpc.cleanupExecute({ paths })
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
  let validated: BackupInput | undefined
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
  async function onEstimate(selection: BackupSelection, destination: string) {
    if (disposed || pending() || status()?.running) return
    onResetEstimate()
    const id = revision
    const input = { selection: { ...selection }, destination }
    setPending("estimate")
    try {
      const next = await rpc.backupEstimate(input)
      if (disposed || id !== revision) return
      if (!next.errors.length) validated = input
      setEstimate(next)
    } catch {
      if (!disposed && id === revision) setBackupError(true)
    } finally {
      if (!disposed && id === revision) setPending(undefined)
    }
  }
  async function onStart(selection: BackupSelection, destination: string) {
    const input = validated
    if (disposed || pending() || status()?.running || !input || input.destination !== destination) return
    if ((Object.keys(input.selection) as (keyof BackupSelection)[]).some(k => input.selection[k] !== selection[k])) return
    setPending("start")
    onResetEstimate()
    setBackupError(false)
    try {
      const response = await rpc.backupStart(input)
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
