import path from "node:path"
import { describe, expect, it } from "vitest"
import type { Dirent } from "node:fs"
import { scanStorage, type ScanFileSystem } from "../src/storage-usage/scan"
import type { HostRoots } from "../src/storage-usage/paths"

type FakeNode =
  | { type: "file"; size: number }
  | { type: "dir"; children: string[]; failRead?: boolean }
  | { type: "link" }

function fsError(code: string): Error & { code: string } {
  return Object.assign(new Error(code), { code })
}

class FakeFs {
  constructor(private readonly nodes: Map<string, FakeNode>) {}

  private node(p: string): FakeNode {
    const found = this.nodes.get(p)
    if (!found) throw fsError("ENOENT")
    return found
  }

  readdir = async (p: string): Promise<Dirent[]> => {
    const node = this.node(p)
    if (node.type !== "dir") throw fsError("ENOTDIR")
    if (node.failRead) throw fsError("EACCES")
    return node.children.map((name) => {
      const child = this.nodes.get(path.join(p, name))
      return {
        name,
        isDirectory: () => child?.type === "dir",
        isFile: () => child?.type === "file",
        isSymbolicLink: () => child?.type === "link",
      } as unknown as Dirent
    })
  }

  lstat = async (p: string) => {
    const node = this.node(p)
    return {
      size: node.type === "file" ? node.size : 0,
      isDirectory: () => node.type === "dir",
      isFile: () => node.type === "file",
      isSymbolicLink: () => node.type === "link",
    }
  }
}

const base = path.join("fixture-root")
const j = (...parts: string[]) => path.join(base, ...parts)
const roots: HostRoots = {
  config: j("config"),
  cache: j("cache"),
  data: j("data"),
  state: j("state"),
}

function fixtureFs(): ScanFileSystem {
  const nodes = new Map<string, FakeNode>([
    [j("cache", "npm"), { type: "dir", children: ["key-a", "key-b"] }],
    [j("cache", "npm", "key-a"), { type: "dir", children: ["1000", "2000", "2000.rejected", ".staging-500-uuid", "misc.txt"] }],
    [j("cache", "npm", "key-a", "1000"), { type: "dir", children: ["a.bin", "b.bin"] }],
    [j("cache", "npm", "key-a", "1000", "a.bin"), { type: "file", size: 100 }],
    [j("cache", "npm", "key-a", "1000", "b.bin"), { type: "file", size: 50 }],
    [j("cache", "npm", "key-a", "2000"), { type: "dir", children: ["c.bin", "link-out"] }],
    [j("cache", "npm", "key-a", "2000", "c.bin"), { type: "file", size: 200 }],
    [j("cache", "npm", "key-a", "2000", "link-out"), { type: "link" }],
    [j("cache", "npm", "key-a", "2000.rejected"), { type: "file", size: 0 }],
    [j("cache", "npm", "key-a", ".staging-500-uuid"), { type: "dir", children: ["d.bin", "e.bin"] }],
    [j("cache", "npm", "key-a", ".staging-500-uuid", "d.bin"), { type: "file", size: 10 }],
    [j("cache", "npm", "key-a", ".staging-500-uuid", "e.bin"), { type: "file", size: 20 }],
    [j("cache", "npm", "key-a", "misc.txt"), { type: "file", size: 5 }],
    [j("cache", "npm", "key-b"), { type: "dir", children: [] }],
    [j("cache", "models.json"), { type: "file", size: 7 }],
    [j("data", "opencode.db"), { type: "file", size: 1000 }],
    [j("data", "opencode.db-wal"), { type: "file", size: 100 }],
    [j("data", "opencode.db-shm"), { type: "file", size: 10 }],
    [j("data", "tool-output"), { type: "dir", children: ["x.txt"] }],
    [j("data", "tool-output", "x.txt"), { type: "file", size: 40 }],
    [j("data", "log"), { type: "dir", children: ["a.log"], failRead: true }],
    [j("data", "log", "a.log"), { type: "file", size: 999 }],
  ])
  return new FakeFs(nodes) as unknown as ScanFileSystem
}

describe("scanStorage", () => {
  it("classifies generations, staging, rejected markers, and other entries with exact totals", async () => {
    const snapshot = await scanStorage(roots, { fs: fixtureFs(), now: () => 4242 })
    expect(snapshot.scannedAt).toBe(4242)
    expect(snapshot.pluginKeys.map((k) => k.key)).toEqual(["key-a", "key-b"])

    const keyA = snapshot.pluginKeys[0]!
    expect(keyA.bytes).toBe(150 + 200 + 30 + 5)
    expect(keyA.generations).toEqual([
      { name: "1000", timestamp: 1000, rejected: false, bytes: 150, fileCount: 2 },
      { name: "2000", timestamp: 2000, rejected: false, bytes: 200, fileCount: 1 },
      { name: "2000.rejected", timestamp: 2000, rejected: true, bytes: 0, fileCount: 1 },
    ])
    expect(keyA.staging).toEqual([{ name: ".staging-500-uuid", timestamp: 500, bytes: 30, fileCount: 2 }])
    expect(keyA.otherBytes).toBe(5)
    expect(keyA.newestGenerationAt).toBe(2000)
    expect(snapshot.pluginCacheBytes).toBe(keyA.bytes)

    const keyB = snapshot.pluginKeys[1]!
    expect(keyB.empty).toBe(true)
    expect(keyB.bytes).toBe(0)
    expect(keyB.newestGenerationAt).toBeNull()
  })

  it("reports data categories, missing roots as absent, and collects read errors without failing", async () => {
    const snapshot = await scanStorage(roots, { fs: fixtureFs(), now: () => 1 })
    const byId = new Map(snapshot.categories.map((c) => [c.id, c]))
    expect(byId.get("database")).toMatchObject({ bytes: 1000, fileCount: 1, exists: true })
    expect(byId.get("database-wal")).toMatchObject({ bytes: 100, exists: true })
    expect(byId.get("tool-output")).toMatchObject({ bytes: 40, exists: true })
    expect(byId.get("models-manifest")).toMatchObject({ bytes: 7, exists: true })
    expect(byId.get("cache-bin")).toMatchObject({ bytes: 0, exists: false })
    expect(byId.get("repos")).toMatchObject({ exists: false })
    // The unreadable log dir is collected as an error; the scan still completes.
    expect(byId.get("log")).toMatchObject({ bytes: 0, exists: true })
    expect(snapshot.errors.some((e) => e.path.endsWith("log"))).toBe(true)
  })
})
