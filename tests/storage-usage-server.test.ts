import { describe, expect, it, vi } from "vitest"
import type { CleanupFs } from "../src/storage-usage/cleanup"
import { createStorageUsageHandlers, loadedCacheKeys } from "../src/storage-usage/server"
import type { HostRoots } from "../src/storage-usage/paths"
import type { StorageSnapshot } from "../src/storage-usage/scan"
import { summarizeStorage } from "../src/storage-usage/ui/storage-settings"

const roots: HostRoots = { config: "/c", cache: "/cache", data: "/data", state: "/s" }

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
  it("does not treat a failed loaded-plugin lookup as an empty list for cleanup", async () => {
    const handlers = createStorageUsageHandlers({
      roots, scanImpl: async () => fakeSnapshot(),
      loadedDirectories: async () => { throw new Error("unavailable") },
    })
    await expect(handlers.cleanupPreview()).rejects.toThrow("cleanup-loaded-state-unavailable")
  })

  it("requires another review when a selected cache becomes loaded before confirmation", async () => {
    let loaded = false
    const fs = {
      readdir: async () => [],
      lstat: async () => ({ isSymbolicLink: () => false, isDirectory: () => true }),
      rm: vi.fn(), unlink: vi.fn(),
    } as unknown as CleanupFs
    const handlers = createStorageUsageHandlers({
      roots, scanImpl: async () => fakeSnapshot(), walkFs: fs, cleanupFs: fs,
      loadedDirectories: async () => loaded ? ["/cache/npm/key-a/2000/node_modules/pkg"] : [],
    })
    const review = await handlers.cleanupPreview()
    const paths = review.items.map(item => item.path)
    expect(paths).toHaveLength(2)
    loaded = true
    await expect(handlers.cleanupExecute({ paths })).rejects.toThrow("cleanup-review-changed")
    expect(fs.rm).not.toHaveBeenCalled()
    expect(fs.unlink).not.toHaveBeenCalled()
    const next = await handlers.cleanupPreview()
    expect(next.items).toHaveLength(1)
    const confirmed = { paths: next.items.map(item => item.path) }
    await expect(handlers.cleanupExecute(confirmed)).resolves.toMatchObject({ outcomes: [{ status: "deleted" }] })
    await expect(handlers.cleanupExecute(confirmed)).rejects.toThrow("not-previewed")
    expect(fs.rm).toHaveBeenCalledOnce()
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
