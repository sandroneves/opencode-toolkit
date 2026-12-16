import path from "node:path"
import { describe, expect, it } from "vitest"
import { executeCleanup, type CleanupFs, type CleanupItem } from "../src/storage-usage/cleanup"
import type { HostRoots } from "../src/storage-usage/paths"

const roots: HostRoots = {
  config: path.resolve("root", "config"),
  cache: path.resolve("root", "cache"),
  data: path.resolve("root", "data"),
  state: path.resolve("root", "state"),
}

type NodeKind = "file" | "dir" | "link"

class FakeFs {
  readonly removed: string[] = []

  constructor(
    private readonly nodes: Map<string, NodeKind>,
    private readonly locked: Set<string> = new Set(),
  ) {}

  private stat(target: string) {
    const kind = this.nodes.get(target)
    if (!kind) throw Object.assign(new Error("missing"), { code: "ENOENT" })
    return {
      size: 10,
      mtimeMs: 0,
      isDirectory: () => kind === "dir",
      isFile: () => kind === "file",
      isSymbolicLink: () => kind === "link",
    }
  }

  lstat = async (target: string) => this.stat(target)

  readdir = async () => {
    throw Object.assign(new Error("not used"), { code: "ENOTDIR" })
  }

  rm = async (target: string) => {
    if (this.locked.has(target)) throw Object.assign(new Error("locked"), { code: "EPERM" })
    if (!this.nodes.has(target)) throw Object.assign(new Error("missing"), { code: "ENOENT" })
    this.removed.push(target)
    this.nodes.delete(target)
  }

  unlink = async (target: string) => {
    if (this.locked.has(target)) throw Object.assign(new Error("locked"), { code: "EBUSY" })
    if (!this.nodes.has(target)) throw Object.assign(new Error("missing"), { code: "ENOENT" })
    this.removed.push(target)
    this.nodes.delete(target)
  }
}

function item(p: string, bytes: number): CleanupItem {
  return { path: p, category: "staging", reason: "staging-aged", bytes, ageMs: 7200000 }
}

describe("executeCleanup", () => {
  it("deletes previewed items, reports locked as skipped, and refuses links and outside roots", async () => {
    const staging = path.join(roots.cache, "npm", "pkg@latest", ".staging-1-x")
    const lockedFile = path.join(roots.data, "tool-output", "locked.txt")
    const linkPath = path.join(roots.cache, "npm", "pkg@latest", "2000")
    const outside = path.resolve("elsewhere", "victim.txt")
    const fs = new FakeFs(
      new Map<string, NodeKind>([
        [staging, "dir"],
        [lockedFile, "file"],
        [linkPath, "link"],
        [outside, "file"],
      ]),
      new Set([lockedFile]),
    )
    const result = await executeCleanup(
      [item(staging, 100), item(lockedFile, 50), item(linkPath, 200), item(outside, 10), item(path.join(roots.cache, "gone"), 5)],
      { fs: fs as unknown as CleanupFs, roots },
    )
    expect(result.outcomes.map((o) => [o.status, o.bytesFreed])).toEqual([
      ["deleted", 100],
      ["skipped-locked", 0],
      ["failed", 0],
      ["failed", 0],
      ["missing", 0],
    ])
    expect(result.totalFreedBytes).toBe(100)
    // Only the staging dir was actually removed; link target path untouched.
    expect(fs.removed).toEqual([staging])
    const linkOutcome = result.outcomes[2]!
    expect(linkOutcome.error).toBe("refused-symlink")
    const outsideOutcome = result.outcomes[3]!
    expect(outsideOutcome.error).toBe("outside-host-roots")
  })
})
