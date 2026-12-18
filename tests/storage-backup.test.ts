import path from "node:path"
import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import {
  COMPLETE_BACKUP_SELECTION,
  executeBackup,
  planBackup,
  validateBackupDestination,
  type BackupFs,
} from "../src/storage-usage/backup"
import type { HostRoots } from "../src/storage-usage/paths"

const roots: HostRoots = {
  config: path.resolve("root", "config"),
  cache: path.resolve("root", "cache"),
  data: path.resolve("root", "data"),
  state: path.resolve("root", "state"),
}

class FakeFs implements BackupFs {
  readonly files = new Map<string, string>()
  readonly dirs = new Set<string>()
  failCopyFor = new Set<string>()

  constructor(entries: Record<string, string>) {
    for (const [p, content] of Object.entries(entries)) {
      this.files.set(path.resolve(p), content)
      let dir = path.dirname(path.resolve(p))
      while (true) {
        this.dirs.add(dir)
        const parent = path.dirname(dir)
        if (parent === dir) break
        dir = parent
      }
    }
    for (const root of [roots.config, roots.cache, roots.data, roots.state]) this.dirs.add(path.resolve(root))
  }

  private resolve(p: string): string {
    return path.resolve(p)
  }

  readdir = async (p: string) => {
    const dir = this.resolve(p)
    if (!this.dirs.has(dir) && ![...this.files.keys()].some((f) => f.startsWith(dir + path.sep))) {
      throw Object.assign(new Error("missing"), { code: "ENOENT" })
    }
    const names = new Set<string>()
    for (const f of this.files.keys()) {
      if (path.dirname(f) === dir) names.add(path.basename(f))
    }
    for (const d of this.dirs) {
      if (path.dirname(d) === dir && d !== dir) names.add(path.basename(d))
    }
    return [...names].map((name) => {
      const full = path.join(dir, name)
      const isDir = this.dirs.has(full)
      return {
        name,
        isDirectory: () => isDir,
        isFile: () => this.files.has(full),
        isSymbolicLink: () => false,
      }
    })
  }

  lstat = async (p: string) => {
    const target = this.resolve(p)
    if (this.files.has(target)) {
      return { size: Buffer.byteLength(this.files.get(target)!, "utf8"), isDirectory: () => false, isFile: () => true, isSymbolicLink: () => false }
    }
    if (this.dirs.has(target)) {
      return { size: 0, isDirectory: () => true, isFile: () => false, isSymbolicLink: () => false }
    }
    throw Object.assign(new Error("missing"), { code: "ENOENT" })
  }

  mkdir = async (p: string) => {
    this.dirs.add(this.resolve(p))
  }

  copyFile = async (src: string, dest: string) => {
    const s = this.resolve(src)
    if (this.failCopyFor.has(s)) throw Object.assign(new Error("locked"), { code: "EPERM" })
    const content = this.files.get(s)
    if (content === undefined) throw Object.assign(new Error("missing"), { code: "ENOENT" })
    this.files.set(this.resolve(dest), content)
    this.dirs.add(path.dirname(this.resolve(dest)))
  }

  writeFile = async (p: string, data: string) => {
    this.files.set(this.resolve(p), data)
    this.dirs.add(path.dirname(this.resolve(p)))
  }

  async *createReadStream(p: string) {
    const content = this.files.get(path.resolve(p))
    if (content === undefined) throw Object.assign(new Error("missing"), { code: "ENOENT" })
    yield Buffer.from(content, "utf8")
  }
}

function fixtureFs(): FakeFs {
  return new FakeFs({
    [path.join(roots.config, "opencode.jsonc")]: '{"$schema":"x"}',
    [path.join(roots.config, "auth.json")]: '{"secret":1}',
    [path.join(roots.data, "opencode.db")]: "DBBYTES",
    [path.join(roots.data, "opencode.db-wal")]: "WAL",
    [path.join(roots.data, "snapshot", "s1")]: "snap",
    [path.join(roots.data, "tool-output", "t1")]: "toolout",
  })
}

const dest = path.resolve("dest")

describe("planBackup", () => {
  it("Complete preset includes config/data but excludes auth.json and tool output", async () => {
    const fs = fixtureFs()
    fs.dirs.add(dest)
    const { plan, errors } = await planBackup({
      roots,
      selection: COMPLETE_BACKUP_SELECTION,
      destination: dest,
      fs: fs as unknown as BackupFs,
      generated: [{ relativePath: "plugin-manifest.json", category: "plugin-manifest", content: "{}" }],
    })
    expect(errors).toEqual([])
    const rels = plan.files.map((f) => f.relativePath).sort()
    expect(rels).toContain("config/opencode.jsonc")
    expect(rels).toContain("data/opencode.db")
    expect(rels).toContain("data/snapshot/s1")
    expect(rels).not.toContain("secrets/auth.json")
    expect(rels.some((r) => r.startsWith("tool-output"))).toBe(false)
    expect(plan.exclusions.some((e) => e.reason === "secrets-excluded")).toBe(true)
    expect(plan.files.find((f) => f.relativePath === "data/opencode.db")?.database).toBe(true)
    expect(plan.estimatedBytes).toBeGreaterThan(0)
  })

  it("refuses destinations inside source roots or missing", async () => {
    const fs = fixtureFs()
    expect(await validateBackupDestination(path.join(roots.data, "backup"), { roots, fs: fs as unknown as BackupFs })).toContain("destination-inside-source")
    expect(await validateBackupDestination(path.resolve("nowhere", "dest"), { roots, fs: fs as unknown as BackupFs })).toContain("destination-not-found")
  })

  it("keeps workspace destinations blocked by default and permits only opted-in, non-overlapping selections", async () => {
    const fs = fixtureFs()
    const workspaceDirectory = path.resolve("backup-workspace")
    const selectedDestination = path.join(workspaceDirectory, "selected")
    fs.dirs.add(workspaceDirectory)
    fs.dirs.add(selectedDestination)

    expect(await validateBackupDestination(selectedDestination, {
      roots, workspaceDirectory, fs: fs as unknown as BackupFs,
    })).toContain("destination-inside-workspace")
    await expect(planBackup({
      roots,
      selection: { config: false, secrets: false, data: false, toolkitState: false, pluginManifest: false, toolOutput: false, logs: false, pluginCache: false },
      destination: selectedDestination,
      workspaceDirectory,
      fs: fs as unknown as BackupFs,
    })).resolves.toMatchObject({ errors: expect.arrayContaining(["destination-inside-workspace"]) })
    expect(await validateBackupDestination(selectedDestination, {
      roots,
      workspaceDirectory,
      allowValidatedWorkspaceDestination: true,
      fs: fs as unknown as BackupFs,
    })).toEqual([])
    await expect(planBackup({
      roots,
      selection: { config: false, secrets: false, data: false, toolkitState: false, pluginManifest: false, toolOutput: false, logs: false, pluginCache: false },
      destination: selectedDestination,
      workspaceDirectory,
      allowValidatedWorkspaceDestination: true,
      fs: fs as unknown as BackupFs,
    })).resolves.toMatchObject({ errors: [] })

    const destinationInsideSource = path.join(workspaceDirectory, "source", "backup")
    fs.dirs.add(path.join(workspaceDirectory, "source"))
    fs.dirs.add(destinationInsideSource)
    expect(await validateBackupDestination(destinationInsideSource, {
      roots: { ...roots, config: path.join(workspaceDirectory, "source") },
      workspaceDirectory,
      allowValidatedWorkspaceDestination: true,
      fs: fs as unknown as BackupFs,
    })).toContain("destination-inside-source")

    const sourceInsideDestination = path.join(workspaceDirectory, "ancestor")
    fs.dirs.add(sourceInsideDestination)
    expect(await validateBackupDestination(sourceInsideDestination, {
      roots: { ...roots, config: path.join(sourceInsideDestination, "config") },
      workspaceDirectory,
      allowValidatedWorkspaceDestination: true,
      fs: fs as unknown as BackupFs,
    })).toContain("destination-inside-source")
  })
})

describe("executeBackup", () => {
  it("copies with verified checksums, sqlite snapshot mode, and a complete manifest", async () => {
    const fs = fixtureFs()
    fs.dirs.add(dest)
    const { plan } = await planBackup({
      roots,
      selection: COMPLETE_BACKUP_SELECTION,
      destination: dest,
      fs: fs as unknown as BackupFs,
      generated: [{ relativePath: "plugin-manifest.json", category: "plugin-manifest", content: '{"a":1}' }],
    })
    const result = await executeBackup(
      { plan, destination: dest, roots, selection: COMPLETE_BACKUP_SELECTION, appVersion: "2.5.1" },
      {
        fs: fs as unknown as BackupFs,
        runner: {
          sqliteBackup: async (src, destPath) => {
            fs.files.set(path.resolve(destPath), fs.files.get(path.resolve(src))!)
            return true
          },
        },
        now: () => 1_800_000_000_000,
      },
    )
    expect(result.manifest.status).toBe("complete")
    expect(result.manifest.dbCopy).toBe("sqlite-backup")
    expect(result.manifest.secretsIncluded).toBe(false)
    const configEntry = result.manifest.files.find((f) => f.path === "config/opencode.jsonc")!
    expect(configEntry.sha256).toBe(createHash("sha256").update('{"$schema":"x"}', "utf8").digest("hex"))
    expect(fs.files.has(path.join(result.folder, "manifest.json"))).toBe(true)
    expect(fs.files.has(path.join(result.folder, "secrets", "auth.json"))).toBe(false)
  })

  it("falls back to live-triple copy and marks partial on copy failure or cancel", async () => {
    const fs = fixtureFs()
    fs.dirs.add(dest)
    const { plan } = await planBackup({
      roots,
      selection: COMPLETE_BACKUP_SELECTION,
      destination: dest,
      fs: fs as unknown as BackupFs,
    })
    const fallback = await executeBackup(
      { plan, destination: dest, roots, selection: COMPLETE_BACKUP_SELECTION },
      { fs: fs as unknown as BackupFs, runner: { sqliteBackup: async () => false }, now: () => 1_800_000_000_000 },
    )
    expect(fallback.manifest.dbCopy).toBe("live-triple")
    expect(fallback.manifest.warnings.some((w) => w.includes("live-triple"))).toBe(true)
    expect(fs.files.has(path.join(fallback.folder, "data", "opencode.db-wal"))).toBe(true)

    const fs2 = fixtureFs()
    fs2.dirs.add(dest)
    fs2.failCopyFor.add(path.resolve(path.join(roots.config, "opencode.jsonc")))
    const { plan: plan2 } = await planBackup({
      roots,
      selection: COMPLETE_BACKUP_SELECTION,
      destination: dest,
      fs: fs2 as unknown as BackupFs,
    })
    const partial = await executeBackup(
      { plan: plan2, destination: dest, roots, selection: COMPLETE_BACKUP_SELECTION },
      { fs: fs2 as unknown as BackupFs, runner: { sqliteBackup: async () => false }, now: () => 1_800_000_100_000 },
    )
    expect(partial.manifest.status).toBe("partial")
    expect(partial.manifest.exclusions.some((e) => e.reason.startsWith("copy-failed"))).toBe(true)

    const fs3 = fixtureFs()
    fs3.dirs.add(dest)
    const { plan: plan3 } = await planBackup({
      roots,
      selection: COMPLETE_BACKUP_SELECTION,
      destination: dest,
      fs: fs3 as unknown as BackupFs,
    })
    let checks = 0
    const cancelled = await executeBackup(
      { plan: plan3, destination: dest, roots, selection: COMPLETE_BACKUP_SELECTION },
      {
        fs: fs3 as unknown as BackupFs,
        runner: { sqliteBackup: async () => false },
        now: () => 1_800_000_200_000,
        isCancelled: () => ++checks > 1,
      },
    )
    expect(cancelled.manifest.cancelled).toBe(true)
    expect(cancelled.manifest.status).toBe("partial")
  })
})
