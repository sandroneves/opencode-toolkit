import path from "node:path"
import { describe, expect, it } from "vitest"
import type { Dirent } from "node:fs"
import { planCleanup, type CleanupFs } from "../src/storage-usage/cleanup"
import type { StorageSnapshotResult } from "../src/storage-usage/rpc"
import type { ReferencedPlugins } from "../src/storage-usage/referenced"
import { DEFAULT_STORAGE_SETTINGS } from "../src/storage-usage/settings"

const NOW = 1_800_000_000_000
const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const roots = {
  config: path.join("root", "config"),
  cache: path.join("root", "cache"),
  data: path.join("root", "data"),
  state: path.join("root", "state"),
}

function keyInfo(partial: Partial<StorageSnapshotResult["pluginKeys"][number]> & { key: string }): StorageSnapshotResult["pluginKeys"][number] {
  return {
    bytes: 0,
    fileCount: 0,
    generations: [],
    staging: [],
    otherBytes: 0,
    otherFileCount: 0,
    empty: false,
    newestGenerationAt: null,
    loaded: false,
    ...partial,
  }
}

function snapshotWith(keys: StorageSnapshotResult["pluginKeys"]): StorageSnapshotResult {
  return {
    scannedAt: NOW,
    roots,
    pluginKeys: keys,
    pluginCacheBytes: keys.reduce((s, k) => s + k.bytes, 0),
    categories: [],
    errors: [],
  }
}

const refs = (partial: Partial<ReferencedPlugins>): ReferencedPlugins => ({
  keys: new Set<string>(),
  prefixes: [],
  wildcardAll: false,
  complete: true,
  ...partial,
})

class FakeWalkFs {
  constructor(
    private readonly dirs: Map<string, { name: string; size: number; mtimeMs: number; dir: boolean }[]>,
  ) {}

  readdir = async (p: string): Promise<Dirent[]> => {
    const children = this.dirs.get(p)
    if (!children) throw Object.assign(new Error("nope"), { code: "ENOENT" })
    return children.map(
      (c) =>
        ({
          name: c.name,
          isDirectory: () => c.dir,
          isFile: () => !c.dir,
          isSymbolicLink: () => false,
        }) as unknown as Dirent,
    )
  }

  lstat = async (p: string) => {
    const parent = path.dirname(p)
    const found = this.dirs.get(parent)?.find((c) => c.name === path.basename(p))
    const isDir = this.dirs.has(p)
    if (!found && !isDir) throw Object.assign(new Error("nope"), { code: "ENOENT" })
    return {
      size: found?.size ?? 0,
      mtimeMs: found?.mtimeMs ?? 0,
      isDirectory: () => isDir || (found?.dir ?? false),
      isFile: () => !isDir && !(found?.dir ?? false),
      isSymbolicLink: () => false,
    }
  }
}

const emptyFs = new FakeWalkFs(new Map())

describe("planCleanup plugin rules", () => {
  it("includes staging only after the 1 h floor", async () => {
    const snapshot = snapshotWith([
      keyInfo({
        key: "pkg@latest",
        bytes: 30,
        staging: [
          { name: ".staging-59m", timestamp: NOW - 59 * MIN, bytes: 10, fileCount: 1 },
          { name: ".staging-61m", timestamp: NOW - 61 * MIN, bytes: 20, fileCount: 1 },
        ],
      }),
    ])
    const preview = await planCleanup(
      { snapshot, settings: DEFAULT_STORAGE_SETTINGS, refs: refs({ keys: new Set(["pkg@latest"]) }), now: NOW },
      emptyFs as unknown as CleanupFs,
    )
    expect(preview.items.map((i) => [i.category, i.bytes])).toEqual([["staging", 20]])
  })

  it("keeps the newest N generations and proposes only surplus beyond the floor", async () => {
    const snapshot = snapshotWith([
      keyInfo({
        key: "pkg@latest",
        generations: [
          { name: String(NOW - 2 * HOUR), timestamp: NOW - 2 * HOUR, rejected: false, bytes: 10, fileCount: 1 },
          { name: String(NOW - 3 * HOUR), timestamp: NOW - 3 * HOUR, rejected: false, bytes: 20, fileCount: 1 },
          { name: String(NOW - 4 * HOUR), timestamp: NOW - 4 * HOUR, rejected: false, bytes: 30, fileCount: 1 },
        ],
        newestGenerationAt: NOW - 2 * HOUR,
      }),
    ])
    const planned = (keep: number) =>
      planCleanup(
        {
          snapshot,
          settings: { ...DEFAULT_STORAGE_SETTINGS, keepGenerations: keep },
          refs: refs({ keys: new Set(["pkg@latest"]) }),
          now: NOW,
        },
        emptyFs as unknown as CleanupFs,
      ).then((p) => p.items.map((i) => i.bytes))
    await expect(planned(2)).resolves.toEqual([30])
    await expect(planned(1)).resolves.toEqual([30, 20]) // sorted by path: oldest generation first
  })

  it("proposes nothing for loaded or unknown keys, and one whole-key item for orphans", async () => {
    const oldStaging = [{ name: ".staging-old", timestamp: NOW - 2 * HOUR, bytes: 5, fileCount: 1 }]
    const snapshot = snapshotWith([
      keyInfo({ key: "loaded@latest", loaded: true, staging: oldStaging, bytes: 5 }),
      keyInfo({ key: "mystery@latest", staging: oldStaging, bytes: 5 }),
      keyInfo({ key: "empty-old@latest", empty: true }),
      keyInfo({
        key: "orphan@latest",
        bytes: 99,
        staging: oldStaging,
        generations: [{ name: String(NOW - 2 * HOUR), timestamp: NOW - 2 * HOUR, rejected: false, bytes: 94, fileCount: 2 }],
        newestGenerationAt: NOW - 2 * HOUR,
      }),
    ])
    const preview = await planCleanup(
      { snapshot, settings: DEFAULT_STORAGE_SETTINGS, refs: refs({ complete: false }), now: NOW },
      emptyFs as unknown as CleanupFs,
    )
    // mystery is unknown (incomplete refs) → protected; loaded → protected;
    // empty-old is unreferenced-by-incompleteness? No: incomplete ⇒ unknown too.
    expect(preview.items).toEqual([])

    const complete = await planCleanup(
      { snapshot, settings: DEFAULT_STORAGE_SETTINGS, refs: refs({ complete: true }), now: NOW },
      emptyFs as unknown as CleanupFs,
    )
    expect(complete.items.map((i) => [i.category, i.reason])).toEqual([
      ["orphan-keys", "orphan-empty"],
      ["orphan-keys", "orphan-key"],
    ])
    expect(complete.totalBytes).toBe(99)
  })
})

describe("planCleanup file-age rules", () => {
  it("proposes aged tool output and applies log retention plus the size cap", async () => {
    const toolRoot = path.join(roots.data, "tool-output")
    const logRoot = path.join(roots.data, "log")
    const walkFs = new FakeWalkFs(
      new Map([
        [toolRoot, [
          { name: "old.txt", size: 11, mtimeMs: NOW - 31 * DAY, dir: false },
          { name: "new.txt", size: 13, mtimeMs: NOW - DAY, dir: false },
        ]],
        [logRoot, [
          { name: "recent.log", size: 60 * 1024 * 1024, mtimeMs: NOW - DAY, dir: false },
          { name: "second.log", size: 60 * 1024 * 1024, mtimeMs: NOW - 2 * DAY, dir: false },
          { name: "ancient.log", size: 5, mtimeMs: NOW - 40 * DAY, dir: false },
        ]],
      ]),
    )
    const preview = await planCleanup(
      { snapshot: snapshotWith([]), settings: DEFAULT_STORAGE_SETTINGS, refs: refs({}), now: NOW },
      walkFs as unknown as CleanupFs,
    )
    const byCategory = new Map<string, { bytes: number; reasons: string[] }>()
    for (const item of preview.items) {
      const entry = byCategory.get(item.category) ?? { bytes: 0, reasons: [] }
      entry.bytes += item.bytes
      entry.reasons.push(item.reason)
      byCategory.set(item.category, entry)
    }
    expect(byCategory.get("tool-output")).toEqual({ bytes: 11, reasons: ["tool-output-aged"] })
    // ancient.log is aged out; second.log falls beyond the 100 MB cap (60+60>100).
    expect(byCategory.get("logs")?.bytes).toBe(5 + 60 * 1024 * 1024)
    expect(byCategory.get("logs")?.reasons.sort()).toEqual(["log-aged", "log-over-cap"])
  })
})
