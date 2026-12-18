import path from "node:path"
import { describe, expect, it, vi } from "vitest"
import type { BackupFs, BackupSelection } from "../src/storage-usage/backup"
import type { CleanupFs } from "../src/storage-usage/cleanup"
import { createStorageUsageHandlers, loadedCacheKeys } from "../src/storage-usage/server"
import { StorageUsage } from "../src/storage-usage/rpc"
import type { HostRoots } from "../src/storage-usage/paths"
import type { StorageSnapshot } from "../src/storage-usage/scan"
import { summarizeStorage } from "../src/storage-usage/ui/storage-settings"

const roots: HostRoots = { config: "/c", cache: "/cache", data: "/data", state: "/s" }
const emptyBackupSelection: BackupSelection = {
  config: false,
  secrets: false,
  data: false,
  toolkitState: false,
  pluginManifest: false,
  toolOutput: false,
  logs: false,
  pluginCache: false,
}

function fakeDestinationFs(workspace: string, destination: string, symlinks: readonly string[] = []): BackupFs {
  const workspacePath = path.resolve(workspace)
  const directories = new Set([workspacePath])
  let directory = path.resolve(destination)
  while (directory !== workspacePath && directory.startsWith(`${workspacePath}${path.sep}`)) {
    directories.add(directory)
    directory = path.dirname(directory)
  }
  const symbolicLinks = new Set(symlinks.map(target => path.resolve(target)))
  return {
    readdir: async () => [],
    lstat: async target => {
      const resolved = path.resolve(target)
      if (symbolicLinks.has(resolved)) {
        return { size: 0, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => true }
      }
      if (directories.has(resolved)) {
        return { size: 0, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false }
      }
      throw Object.assign(new Error(`missing: ${resolved}`), { code: "ENOENT" })
    },
    mkdir: async () => undefined,
    copyFile: async () => undefined,
    writeFile: async () => undefined,
    createReadStream: async function* () {},
  }
}

function fakeSnapshot(): StorageSnapshot {
  return {
    scannedAt: 7,
    roots,
    pluginKeys: [
      {
        key: "key-a",
        bytes: 385,
        fileCount: 7,
        generations: [{ name: "2000", timestamp: 2000, rejected: false, bytes: 200, fileCount: 1 }],
        staging: [],
        otherBytes: 0,
        otherFileCount: 0,
        empty: false,
        newestGenerationAt: 2000,
      },
      {
        key: "key-b",
        bytes: 0,
        fileCount: 0,
        generations: [],
        staging: [],
        otherBytes: 0,
        otherFileCount: 0,
        empty: true,
        newestGenerationAt: null,
      },
    ],
    pluginCacheBytes: 385,
    categories: [
      { id: "database", bytes: 1000, fileCount: 1, exists: true },
      { id: "tool-output", bytes: 40, fileCount: 1, exists: true },
      { id: "cache-bin", bytes: 9, fileCount: 1, exists: true },
      { id: "repos", bytes: 0, fileCount: 0, exists: false },
    ],
    errors: [],
  }
}

function scheduledCleanupFixture() {
  const cleanupFs = {
    readdir: async () => [],
    lstat: async () => ({ isSymbolicLink: () => false, isDirectory: () => true }),
    rm: vi.fn(),
    unlink: vi.fn(),
  } as unknown as CleanupFs
  const handlers = createStorageUsageHandlers({
    roots,
    scanImpl: async () => fakeSnapshot(),
    cleanupFs,
    now: () => 25_000_000,
  })
  return { handlers, cleanupFs }
}

describe("loadedCacheKeys", () => {
  it("derives cache keys from loaded plugin directories", () => {
    const keys = loadedCacheKeys([
      "C:\\Users\\x\\.cache\\opencode\\npm\\key-a\\2000\\node_modules\\pkg",
      "/home/x/.cache/opencode/npm/key-b/1000/node_modules/pkg",
      "/unrelated/path",
    ])
    expect([...keys].sort()).toEqual(["key-a", "key-b"])
  })
})

describe("createStorageUsageHandlers", () => {
  it("publishes only opaque cleanup and backup destination RPC contracts", () => {
    const methods = StorageUsage.methods
    expect(methods.cleanupPreview.output.properties).toHaveProperty("previewId")
    expect(methods.cleanupPreview.output.properties.items.items.properties).toHaveProperty("id")
    expect(methods.cleanupPreview.output.properties.items.items.properties).not.toHaveProperty("path")
    expect(methods.cleanupExecute.input.required).toEqual(["previewId", "itemIds"])
    expect(methods.cleanupExecute.input.properties).not.toHaveProperty("paths")
    expect(methods.cleanupExecute.output.properties.outcomes.items.properties).not.toHaveProperty("path")
    expect(methods.backupDestination.input.required).toEqual(["workspaceRelativePath"])
    expect(methods.backupDestination.input.properties.workspaceRelativePath).toHaveProperty("maxLength", 32768)
    expect(methods.backupEstimate.input.properties).toHaveProperty("destinationId")
    expect(methods.backupEstimate.input.properties).not.toHaveProperty("destination")
    expect(methods.backupStart.input.properties).toHaveProperty("destinationId")
    expect(methods.backupStart.input.properties).not.toHaveProperty("destination")
  })

  it("does not treat a failed loaded-plugin lookup as an empty list for cleanup", async () => {
    const handlers = createStorageUsageHandlers({
      roots, scanImpl: async () => fakeSnapshot(),
      loadedDirectories: async () => { throw new Error("unavailable") },
    })
    await expect(handlers.cleanupPreview()).rejects.toThrow("cleanup-loaded-state-unavailable")
  })

  it("requires another review when a selected cache becomes loaded before confirmation", async () => {
    let loaded = false
    let at = 20_000_000
    const fs = {
      readdir: async () => [],
      lstat: async () => ({ isSymbolicLink: () => false, isDirectory: () => true }),
      rm: vi.fn(), unlink: vi.fn(),
    } as unknown as CleanupFs
    const handlers = createStorageUsageHandlers({
      roots, scanImpl: async () => fakeSnapshot(), walkFs: fs, cleanupFs: fs,
      now: () => at,
      loadedDirectories: async () => loaded ? ["/cache/npm/key-a/2000/node_modules/pkg"] : [],
    })
    const review = await handlers.cleanupPreview()
    expect(review.items).toHaveLength(2)
    expect(review.previewId).toEqual(expect.any(String))
    expect(review.items[0]).toEqual(expect.objectContaining({
      id: expect.any(String), category: expect.any(String), reason: expect.any(String), bytes: expect.any(Number), ageMs: expect.any(Number),
    }))
    expect(JSON.stringify(review)).not.toMatch(/[A-Za-z]:[\\/]|\/(?:cache|data|home)\//)
    const itemIds = review.items.map(item => item.id)
    loaded = true
    await expect(handlers.cleanupExecute({ previewId: review.previewId, itemIds })).rejects.toThrow("cleanup-review-changed")
    expect(fs.rm).not.toHaveBeenCalled()
    expect(fs.unlink).not.toHaveBeenCalled()
    const next = await handlers.cleanupPreview()
    expect(next.items).toHaveLength(1)
    const confirmed = { previewId: next.previewId, itemIds: next.items.map(item => item.id) }
    const result = await handlers.cleanupExecute(confirmed)
    expect(result).toMatchObject({ outcomes: [{ id: next.items[0].id, status: "deleted" }] })
    expect(JSON.stringify(result)).not.toMatch(/[A-Za-z]:[\\/]|\/(?:cache|data|home)\//)
    await expect(handlers.cleanupExecute(confirmed)).rejects.toThrow("cleanup-execute-not-previewed")
    expect(fs.rm).toHaveBeenCalledOnce()
  })

  it("rejects guessed and expired cleanup tokens without disclosing candidate paths", async () => {
    let at = 30_000_000
    const fs = {
      readdir: async () => [],
      lstat: async () => ({ isSymbolicLink: () => false, isDirectory: () => true }),
      rm: vi.fn(), unlink: vi.fn(),
    } as unknown as CleanupFs
    const handlers = createStorageUsageHandlers({
      roots, scanImpl: async () => fakeSnapshot(), walkFs: fs, cleanupFs: fs, now: () => at,
    })
    const review = await handlers.cleanupPreview()
    const itemIds = review.items.map(item => item.id)
    await expect(handlers.cleanupExecute({ previewId: "guessed", itemIds })).rejects.toThrow("cleanup-execute-not-previewed")
    await expect(handlers.cleanupExecute({ previewId: review.previewId, itemIds: ["guessed"] })).rejects.toThrow("cleanup-execute-not-previewed")
    at += 5 * 60 * 1000 + 1
    await expect(handlers.cleanupExecute({ previewId: review.previewId, itemIds })).rejects.toThrow("cleanup-execute-not-previewed")
    await expect(handlers.cleanupExecute({ paths: ["/cache/npm/key-a/2000"] } as never)).rejects.toThrow("cleanup-execute-not-previewed")
    expect(fs.rm).not.toHaveBeenCalled()
    expect(fs.unlink).not.toHaveBeenCalled()
  })

  it("sanitizes cleanup filesystem failures in RPC results", async () => {
    const fs = {
      readdir: async () => [],
      lstat: async () => ({ isSymbolicLink: () => false, isDirectory: () => false }),
      rm: vi.fn(),
      unlink: vi.fn(async () => { throw new Error("denied: C:\\private\\secret.log") }),
    } as unknown as CleanupFs
    const handlers = createStorageUsageHandlers({
      roots, scanImpl: async () => fakeSnapshot(), walkFs: fs, cleanupFs: fs,
    })
    const review = await handlers.cleanupPreview()
    const result = await handlers.cleanupExecute({
      previewId: review.previewId,
      itemIds: review.items.map(item => item.id),
    })
    expect(JSON.stringify(result)).not.toContain("C:\\private\\secret.log")
    expect(result.outcomes.every(item => item.error === "cleanup-item-failed")).toBe(true)
  })

  it("does not accept a client-forged preview gate before manual preview", async () => {
    const { handlers, cleanupFs } = scheduledCleanupFixture()
    const written = await handlers.scheduleWrite({
      schedule: {
        enabled: true,
        mode: "auto",
        categories: { "orphan-keys": true },
        previewSeen: { "orphan-keys": true },
      },
    })

    expect(written.previewSeen["orphan-keys"]).toBe(false)
    await expect(handlers.runScheduledOnce()).resolves.toMatchObject({ plannedItems: 0 })
    expect(cleanupFs.rm).not.toHaveBeenCalled()
  })

  it("preserves a preview gate when a stale client schedule write follows manual preview", async () => {
    const { handlers, cleanupFs } = scheduledCleanupFixture()
    const staleSchedule = {
      enabled: true,
      mode: "auto",
      categories: { "orphan-keys": true },
      previewSeen: { "orphan-keys": false },
    }
    await handlers.scheduleWrite({ schedule: staleSchedule })

    const preview = await handlers.cleanupPreview()
    expect(preview.items.map(item => item.category)).toContain("orphan-keys")

    const written = await handlers.scheduleWrite({ schedule: staleSchedule })
    expect(written.previewSeen["orphan-keys"]).toBe(true)
    await expect(handlers.runScheduledOnce()).resolves.toMatchObject({ plannedItems: 1 })
    expect(cleanupFs.rm).toHaveBeenCalledOnce()
  })

  it("fails closed for guessed backup destination tokens and rejects path inputs", async () => {
    const handlers = createStorageUsageHandlers({ roots, workspaceDirectory: null })
    await expect(handlers.backupDestination({ workspaceRelativePath: "backup" })).rejects.toThrow("backup-destination-invalid")
    await expect(handlers.backupDestination({ workspaceRelativePath: "C:\\private\\backup" })).rejects.toThrow("backup-destination-invalid")
    await expect(handlers.backupDestination({ workspaceRelativePath: "../outside" })).rejects.toThrow("backup-destination-invalid")
    await expect(handlers.backupEstimate({ selection: {}, destinationId: "guessed" })).resolves.toMatchObject({
      errors: ["backup-destination-invalid"],
    })
    await expect(handlers.backupStart({ selection: {}, destinationId: "guessed" })).resolves.toEqual({
      started: false,
      error: "backup-destination-invalid",
    })
    const status = await handlers.backupStatus()
    expect(JSON.stringify(status)).not.toMatch(/[A-Za-z]:[\\/]|\/(?:cache|data|home)\//)
  })

  it("accepts selected workspace destinations and binds one confirmed start to its estimate", async () => {
    const workspaceDirectory = path.resolve("workspace-backups")
    const destination = path.join(workspaceDirectory, "Backups", "chosen")
    const handlers = createStorageUsageHandlers({
      roots,
      workspaceDirectory,
      backupFs: fakeDestinationFs(workspaceDirectory, destination),
      now: () => 40_000_000,
    })
    const { destinationId } = await handlers.backupDestination({ workspaceRelativePath: "Backups/chosen" })
    expect(destinationId).toEqual(expect.any(String))
    expect(destinationId).not.toContain(workspaceDirectory)
    expect(JSON.stringify({ destinationId })).not.toContain(workspaceDirectory)

    const firstEstimate = await handlers.backupEstimate({ selection: emptyBackupSelection, destinationId })
    const repeatedEstimate = await handlers.backupEstimate({ selection: emptyBackupSelection, destinationId })
    expect(firstEstimate.errors).toEqual([])
    expect(repeatedEstimate.errors).toEqual([])
    expect(JSON.stringify(firstEstimate)).not.toContain(workspaceDirectory)

    const other = await handlers.backupDestination({ workspaceRelativePath: "Backups" })
    await expect(handlers.backupStart({ selection: emptyBackupSelection, destinationId: other.destinationId }))
      .resolves.toEqual({ started: false, error: "backup-estimate-mismatch" })
    await expect(handlers.backupStart({
      selection: { ...emptyBackupSelection, data: true },
      destinationId,
    })).resolves.toEqual({ started: false, error: "backup-selection-mismatch" })

    await expect(handlers.backupStart({ selection: emptyBackupSelection, destinationId }))
      .resolves.toEqual({ started: true })
    await vi.waitFor(async () => {
      const status = await handlers.backupStatus()
      expect(status.running).toBe(false)
      expect(status.lastResult?.status).toBe("complete")
    })
    const status = await handlers.backupStatus()
    expect(JSON.stringify(status)).not.toMatch(/[A-Za-z]:[\\/]|\/(?:cache|data|home|workspace-backups)\//)
    await expect(handlers.backupStart({ selection: emptyBackupSelection, destinationId }))
      .resolves.toEqual({ started: false, error: "backup-destination-invalid" })
  })

  it("sanitizes asynchronous backup failures that contain an absolute path", async () => {
    const workspaceDirectory = path.resolve("workspace-backup-failure")
    const destination = path.join(workspaceDirectory, "chosen")
    const safeFs = fakeDestinationFs(workspaceDirectory, destination)
    const backupFs: BackupFs = {
      ...safeFs,
      mkdir: async () => { throw new Error(`denied: ${destination}`) },
    }
    const handlers = createStorageUsageHandlers({
      roots,
      workspaceDirectory,
      backupFs,
      now: () => 45_000_000,
    })
    const { destinationId } = await handlers.backupDestination({ workspaceRelativePath: "chosen" })
    await handlers.backupEstimate({ selection: emptyBackupSelection, destinationId })
    await expect(handlers.backupStart({ selection: emptyBackupSelection, destinationId }))
      .resolves.toEqual({ started: true })
    await vi.waitFor(async () => {
      const status = await handlers.backupStatus()
      expect(status.running).toBe(false)
      expect(status.lastResult?.status).toBe("failed")
    })
    const status = await handlers.backupStatus()
    expect(JSON.stringify(status)).not.toContain(destination)
    expect(JSON.stringify(status)).not.toMatch(/[A-Za-z]:[\\/]|\/(?:cache|data|home|workspace-backup-failure)\//)
  })

  it("expires destination tokens and rejects traversal, root, absolute, and source-overlapping selections", async () => {
    const workspaceDirectory = path.resolve("workspace-destination-check")
    const destination = path.join(workspaceDirectory, "safe")
    let at = 50_000_000
    const handlers = createStorageUsageHandlers({
      roots,
      workspaceDirectory,
      backupFs: fakeDestinationFs(workspaceDirectory, destination),
      now: () => at,
    })
    const { destinationId } = await handlers.backupDestination({ workspaceRelativePath: "safe" })
    at += 5 * 60 * 1000 + 1
    await expect(handlers.backupEstimate({ selection: emptyBackupSelection, destinationId })).resolves.toMatchObject({
      errors: ["backup-destination-invalid"],
    })
    await expect(handlers.backupStart({ selection: emptyBackupSelection, destinationId })).resolves.toEqual({
      started: false, error: "backup-destination-invalid",
    })

    const invalidPathHandlers = createStorageUsageHandlers({
      roots,
      workspaceDirectory,
      backupFs: fakeDestinationFs(workspaceDirectory, destination),
    })
    for (const workspaceRelativePath of ["", "../outside", "safe/../../outside", destination, "C:relative"]) {
      await expect(invalidPathHandlers.backupDestination({ workspaceRelativePath }))
        .rejects.toThrow("backup-destination-invalid")
    }
    await expect(invalidPathHandlers.backupDestination({ workspaceRelativePath: "." }))
      .rejects.toThrow("backup-destination-unsafe")

    const overlappingRoots = { ...roots, config: path.join(workspaceDirectory, "safe", "config") }
    const overlapHandlers = createStorageUsageHandlers({
      roots: overlappingRoots,
      workspaceDirectory,
      backupFs: fakeDestinationFs(workspaceDirectory, destination),
    })
    await expect(overlapHandlers.backupDestination({ workspaceRelativePath: "safe" }))
      .rejects.toThrow("backup-destination-unsafe")
  })

  it("refuses symlinked backup destination components without exposing their target", async () => {
    const workspaceDirectory = path.resolve("workspace-fixture")
    const linkPath = path.join(workspaceDirectory, "link")
    const backupFs = {
      lstat: async (target: string) => {
        if (path.resolve(target) === workspaceDirectory) {
          return { isDirectory: () => true, isSymbolicLink: () => false }
        }
        if (path.resolve(target) === linkPath) {
          return { isDirectory: () => true, isSymbolicLink: () => true }
        }
        throw new Error(`unexpected path: ${target}`)
      },
    }
    const handlers = createStorageUsageHandlers({
      roots,
      workspaceDirectory,
      backupFs: backupFs as never,
    })
    for (const workspaceRelativePath of ["link", "link/child"]) {
      await expect(handlers.backupDestination({ workspaceRelativePath })).rejects.toThrow("backup-destination-unsafe")
    }
  })

  it("rejects overlong workspace-relative paths before filesystem access and without echoing them", async () => {
    const workspaceDirectory = path.resolve("workspace-long-path")
    const destination = path.join(workspaceDirectory, "selected")
    const backupFs = fakeDestinationFs(workspaceDirectory, destination)
    const lstat = vi.spyOn(backupFs, "lstat")
    const handlers = createStorageUsageHandlers({
      roots,
      workspaceDirectory,
      backupFs,
    })
    const overlongAbsolutePath = `C:\\private\\${"x".repeat(32_769)}`
    let failure: unknown
    try {
      await handlers.backupDestination({ workspaceRelativePath: overlongAbsolutePath })
    } catch (error) {
      failure = error
    }
    expect(failure).toBeInstanceOf(Error)
    expect((failure as Error).message).toBe("backup-destination-invalid")
    expect((failure as Error).message).not.toContain("C:\\private")
    expect(lstat).not.toHaveBeenCalled()
  })

  it("marks loaded keys, caches scans, and rescans only when fresh", async () => {
    let calls = 0
    const handlers = createStorageUsageHandlers({
      roots,
      scanImpl: async () => {
        calls += 1
        return fakeSnapshot()
      },
      loadedDirectories: async () => ["C:\\x\\.cache\\opencode\\npm\\key-a\\2000\\node_modules\\pkg"],
    })
    const first = await handlers.scan({})
    expect(first.pluginKeys.map((k) => [k.key, k.loaded])).toEqual([
      ["key-a", true],
      ["key-b", false],
    ])
    const second = await handlers.scan({})
    expect(second).toBe(first)
    expect(calls).toBe(1)
    await handlers.scan({ fresh: true })
    expect(calls).toBe(2)
  })

  it("persists normalized settings through the injected store", async () => {
    const memory = new Map<string, unknown>()
    const handlers = createStorageUsageHandlers({
      roots,
      storage: {
        get: async (key) => memory.get(key),
        set: async (key, value) => {
          memory.set(key, value)
        },
      },
    })
    const written = await handlers.settingsWrite({ settings: { keepGenerations: 99, toolOutputDays: 7 } })
    expect(written.keepGenerations).toBe(5)
    expect(written.toolOutputDays).toBe(7)
    expect(memory.get("storage.settings.v1")).toEqual(written)
    await expect(handlers.settingsRead()).resolves.toEqual(written)
  })
})

describe("summarizeStorage", () => {
  it("sums plugin, data, and other-cache bytes", () => {
    const handlers = createStorageUsageHandlers({ roots, scanImpl: async () => fakeSnapshot() })
    return handlers.scan({}).then((snapshot) => {
      expect(summarizeStorage(snapshot)).toEqual({
        pluginCacheBytes: 385,
        dataBytes: 1040,
        otherCacheBytes: 9,
      })
    })
  })
})
