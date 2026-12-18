import { describe, expect, it, vi } from "vitest"
import { createStorageOperations } from "../src/storage-usage/ui/operations"
import { COMPLETE_BACKUP_SELECTION as selection } from "../src/storage-usage/backup"

const item = { id: "cleanup-item-1", category: "logs" as const, bytes: 45, ageMs: 10, reason: "log-aged" }
const preview = { previewId: "cleanup-preview-1", generatedAt: 10, totalBytes: 45, items: [item] }
const result = { totalFreedBytes: 0, outcomes: [{ id: item.id, category: item.category, status: "failed" as const, bytesFreed: 0 }] }
const estimate = { estimatedBytes: 99, fileCount: 2, errors: [], warnings: [] }

function setup() {
  const rpc = {
    cleanupPreview: vi.fn(async () => preview),
    cleanupExecute: vi.fn(async () => result),
    backupDestination: vi.fn(async () => ({ destinationId: "destination-token" })),
    backupEstimate: vi.fn(async () => estimate),
    backupStart: vi.fn(async () => ({ started: true })),
    backupStatus: vi.fn(async () => ({ running: false })),
    backupCancel: vi.fn(async () => ({ cancelled: true })),
  }
  const refresh = vi.fn()
  const schedule = vi.fn()
  return { rpc, refresh, schedule, ...createStorageOperations(rpc, refresh, schedule) }
}

describe("storage dialog operations", () => {
  it("retains actual outcomes until acknowledged and runs a confirmed list only once", async () => {
    const { cleanup, rpc, refresh, schedule } = setup()
    await cleanup.onPreview()
    expect(schedule).toHaveBeenCalledOnce()
    await cleanup.onExecute([])
    await cleanup.onExecute(["unknown"])
    expect(rpc.cleanupExecute).not.toHaveBeenCalled()
    const pending = cleanup.onExecute([item.id])
    expect(cleanup.executing()).toBe(true)
    await cleanup.onExecute([item.id])
    await pending
    expect(rpc.cleanupExecute).toHaveBeenCalledExactlyOnceWith({
      previewId: preview.previewId,
      itemIds: [item.id],
    })
    expect(cleanup.result()).toMatchObject({ outcomes: [{ path: item.id }] })
    expect(cleanup.preview()).toBeUndefined()
    expect(refresh).toHaveBeenCalledOnce()
    cleanup.onDismissResult()
    expect(cleanup.result()).toBeUndefined()
  })

  it("requires a new review after either RPC fails", async () => {
    const { cleanup, rpc } = setup()
    await cleanup.onPreview()
    rpc.cleanupPreview.mockRejectedValueOnce(new Error())
    await cleanup.onPreview()
    expect(cleanup.preview()).toBeUndefined()
    expect(cleanup.error()).toBe(true)
    await cleanup.onPreview()
    expect(cleanup.error()).toBe(false)
    rpc.cleanupExecute.mockRejectedValueOnce(new Error())
    await cleanup.onExecute([item.id])
    expect(cleanup.error()).toBe(true)
    expect(cleanup.preview()).toBeUndefined()
    expect(cleanup.busy()).toBe(false)
  })

  it("ignores stale estimates and prevents duplicate or mismatched backup submissions", async () => {
    const { backup, rpc } = setup()
    const pending = backup.onEstimate(selection, "A")
    backup.onResetEstimate()
    await pending
    expect(backup.estimate()).toBeUndefined()
    await backup.onEstimate(selection, "B")
    await backup.onStart(selection, "A")
    await backup.onStart({ ...selection, secrets: true }, "B")
    expect(rpc.backupStart).not.toHaveBeenCalled()
    const start = backup.onStart(selection, "B")
    await backup.onStart(selection, "B")
    await start
    expect(rpc.backupStart).toHaveBeenCalledOnce()
    expect(rpc.backupStart).toHaveBeenCalledWith({ selection, destinationId: "destination-token" })
    expect(rpc.backupEstimate).toHaveBeenCalledWith({ selection, destinationId: "destination-token" })
    expect(backup.status()?.running).toBe(false)
    expect(backup.busy()).toBe(false)
  })

  it("does not send absolute or traversal destinations through the RPC", async () => {
    const { backup, rpc } = setup()
    await backup.onEstimate(selection, "C:\\private\\backups")
    await backup.onEstimate(selection, "../outside")
    expect(rpc.backupDestination).not.toHaveBeenCalled()
    expect(rpc.backupEstimate).not.toHaveBeenCalled()
  })

  it("keeps backup progress after closing and stops polling on disposal", async () => {
    vi.useFakeTimers()
    try {
      const { rpc, backup, dispose } = setup()
      rpc.backupStatus.mockResolvedValue({ running: true })
      await backup.onEstimate(selection, "A")
      await backup.onStart(selection, "A")
      backup.onResetEstimate()
      expect(backup.status()?.running).toBe(true)
      await backup.onCancel()
      expect(rpc.backupCancel).toHaveBeenCalledOnce()
      dispose()
      await vi.runOnlyPendingTimersAsync()
      expect(rpc.backupStatus).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })
})
