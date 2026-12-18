import { spawnSync } from "node:child_process"
import { createRequire } from "node:module"
import { readFileSync, promises as fs } from "node:fs"
import path from "node:path"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import { afterEach, describe, expect, it } from "vitest"

const require = createRequire(import.meta.url)
const Module = require("node:module") as any
const { DatabaseSync } = require("node:sqlite") as {
  DatabaseSync: new (path: string, options?: { readOnly?: boolean }) => any
}
const helperPath = fileURLToPath(new URL("../gui/storage-helper.js", import.meta.url))
const helperModule = new Module(helperPath)
helperModule.filename = helperPath
helperModule.paths = Module._nodeModulePaths(path.dirname(helperPath))
helperModule._compile(readFileSync(helperPath, "utf8"), helperPath)
const helper = helperModule.exports as { script: string }

const temporaryRoots: string[] = []
const promptID = "d38c18bf-20a4-4cab-8b2f-820acd0d7f31"
const promptBody = "PRIVATE PROMPT BODY — do not return"
const meetingBody = "PRIVATE MEETING TRANSCRIPT — do not return"

async function fixture() {
  const root = await fs.mkdtemp(path.join(tmpdir(), "toolkit-storage-helper-"))
  temporaryRoots.push(root)
  const sourceRoot = path.join(root, "legacy-user-data")
  const pluginDataDir = path.join(root, "plugin-data")
  const backupRoot = path.join(root, "backup")
  const prompts = path.join(sourceRoot, "opencode-toolkit", "prompts")
  const meetings = path.join(sourceRoot, "opencode-toolkit", "meetings")
  await fs.mkdir(prompts, { recursive: true })
  await fs.mkdir(meetings, { recursive: true })
  await fs.mkdir(pluginDataDir)
  await fs.writeFile(
    path.join(prompts, `${promptID}.md`),
    `---\ntitle: "Synthetic prompt"\ntags: ["test"]\nuse-history: []\n---\n${promptBody}`,
  )
  await fs.mkdir(path.join(meetings, "project-a", "meetings", "meeting-1", "artifacts"), { recursive: true })
  await fs.writeFile(path.join(meetings, "project-a", "project.json"), '{"key":"project-a"}\n')
  await fs.writeFile(
    path.join(meetings, "project-a", "meetings", "meeting-1", "meta.json"),
    JSON.stringify({ transcript: meetingBody }),
  )
  await fs.writeFile(
    path.join(meetings, "project-a", "meetings", "meeting-1", "artifacts", "notes.md"),
    "Synthetic artifact",
  )
  return { root, sourceRoot, pluginDataDir, backupRoot, prompts, meetings }
}

function run(request: Record<string, unknown>) {
  const result = spawnSync(process.execPath, ["-e", helper.script], {
    cwd: path.dirname(path.dirname(helperPath)),
    encoding: "utf8",
    input: JSON.stringify(request),
    timeout: 20_000,
    maxBuffer: 2_000_000,
  })
  if (result.error) throw result.error
  expect(result.status, result.stderr).toBe(0)
  expect(result.stderr).toBe("")
  return JSON.parse(result.stdout) as Record<string, any>
}

function baseRequest(
  fixturePaths: Awaited<ReturnType<typeof fixture>>,
  operation: string,
  extra: Record<string, unknown> = {},
) {
  return {
    operation,
    sourceRoot: fixturePaths.sourceRoot,
    pluginDataDir: fixturePaths.pluginDataDir,
    ...extra,
  }
}

function localRequest(
  fixturePaths: Awaited<ReturnType<typeof fixture>>,
  operation: string,
  extra: Record<string, unknown> = {},
) {
  return { operation, pluginDataDir: fixturePaths.pluginDataDir, ...extra }
}

function createIntegratedDatabase(databasePath: string, includeProviderUsage = true) {
  const database = new DatabaseSync(databasePath)
  database.exec(
    "CREATE TABLE state (name TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (name, key))",
  )
  const insert = database.prepare("INSERT INTO state (name, key, value, updated_at) VALUES (?, ?, ?, ?)")
  insert.run(
    "plugin.opencode-toolkit",
    "scheduled-tasks.v1",
    JSON.stringify({ tasks: [{ id: "synthetic-task", prompt: "PRIVATE SCHEDULE VALUE" }] }),
    1,
  )
  insert.run(
    "plugin.opencode-toolkit",
    "meeting-capture.settings.v1",
    JSON.stringify({ settings: { enabled: false, helperPath: "C:/never-execute.exe" } }),
    2,
  )
  if (includeProviderUsage) {
    insert.run(
      "opencode.global.dat",
      "plugin.opencode-toolkit.providerUsage",
      JSON.stringify({ excludedProviderIDs: ["provider-a", "provider-b"] }),
      5,
    )
  }
  insert.run("plugin.opencode-toolkit", "unrelated.synthetic", "not an import target", 3)
  insert.run("plugin.some-unknown-plugin", "scheduled-tasks.v1", '{"tasks":[]}', 4)
  database.close()
}

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map((root) => fs.rm(root, { recursive: true, force: true })))
})

describe("native local storage helper", () => {
  it("exports immutable fixed script source and previews synthetic files without writing or returning contents", async () => {
    const paths = await fixture()
    expect(Object.isFrozen(helper)).toBe(true)
    expect(typeof helper.script).toBe("string")
    expect(Buffer.byteLength(helper.script, "utf8")).toBeLessThan(30_000)

    const result = run(baseRequest(paths, "preview"))

    expect(result).toMatchObject({
      ok: true,
      operation: "preview",
      status: "ready",
      counts: { prompts: 1, meetingFiles: 3 },
      sources: {
        integratedState: { status: "not-selected" },
        standalone: { status: "unsupported", code: "unverified-source" },
      },
    })
    expect(typeof result.fingerprint).toBe("string")
    expect(result.conflicts).toBe(0)
    expect(JSON.stringify(result)).not.toContain(promptBody)
    expect(JSON.stringify(result)).not.toContain(meetingBody)
    await expect(fs.access(path.join(paths.pluginDataDir, "prompts"))).rejects.toMatchObject({ code: "ENOENT" })
    await expect(fs.access(paths.backupRoot)).rejects.toMatchObject({ code: "ENOENT" })
  })

  it("requires a verified backup and explicit confirmation before importing, then is idempotent", async () => {
    const paths = await fixture()
    const preview = run(baseRequest(paths, "preview"))
    const premature = run(baseRequest(paths, "import", {
      backupRoot: paths.backupRoot,
      confirmed: true,
    }))
    expect(premature).toMatchObject({ ok: false, code: "backup-required" })
    await expect(fs.readdir(paths.pluginDataDir)).resolves.toEqual([])

    const backup = run(baseRequest(paths, "backup", { backupRoot: paths.backupRoot }))
    expect(backup).toMatchObject({ ok: true, status: "backup-created" })
    const verified = run(baseRequest(paths, "verify-backup", { backupRoot: paths.backupRoot }))
    expect(verified).toMatchObject({ ok: true, status: "verified", fingerprint: preview.fingerprint })
    expect(typeof verified.backupFingerprint).toBe("string")
    expect(backup.backupFingerprint).toBeUndefined()

    const notConfirmed = run(baseRequest(paths, "import", {
      backupRoot: paths.backupRoot,
      backupFingerprint: verified.backupFingerprint,
      confirmed: false,
    }))
    expect(notConfirmed).toMatchObject({ ok: false, code: "confirmation-required" })

    const imported = run(baseRequest(paths, "import", {
      backupRoot: paths.backupRoot,
      backupFingerprint: verified.backupFingerprint,
      confirmed: true,
    }))
    expect(imported).toMatchObject({ ok: true, status: "imported", counts: { copied: 4 } })
    await expect(fs.readFile(path.join(paths.pluginDataDir, "prompts", `${promptID}.md`), "utf8"))
      .resolves.toContain(promptBody)
    await expect(fs.readFile(
      path.join(paths.pluginDataDir, "meetings", "project-a", "meetings", "meeting-1", "meta.json"),
      "utf8",
    )).resolves.toContain(meetingBody)

    const repeated = run(baseRequest(paths, "import", {
      backupRoot: paths.backupRoot,
      backupFingerprint: verified.backupFingerprint,
      confirmed: true,
    }))
    expect(repeated).toMatchObject({ ok: true, status: "already-imported", counts: { copied: 0 } })
    expect(JSON.stringify(imported)).not.toContain(promptBody)
    expect(JSON.stringify(imported)).not.toContain(meetingBody)
    await expect(fs.readFile(path.join(paths.prompts, `${promptID}.md`), "utf8")).resolves.toContain(promptBody)
  }, 30_000)

  it("rejects source and destination conflicts before making any import copies", async () => {
    const paths = await fixture()
    const backup = run(baseRequest(paths, "backup", { backupRoot: paths.backupRoot }))
    const verified = run(baseRequest(paths, "verify-backup", { backupRoot: paths.backupRoot }))
    expect(backup.ok).toBe(true)
    await fs.mkdir(path.join(paths.pluginDataDir, "prompts"), { recursive: true })
    await fs.writeFile(path.join(paths.pluginDataDir, "prompts", `${promptID}.md`), "different prompt")

    const result = run(baseRequest(paths, "import", {
      backupRoot: paths.backupRoot,
      backupFingerprint: verified.backupFingerprint,
      confirmed: true,
    }))
    expect(result).toMatchObject({ ok: false, code: "conflict" })
    await expect(fs.access(path.join(
      paths.pluginDataDir,
      "meetings",
      "project-a",
      "meetings",
      "meeting-1",
      "meta.json",
    ))).rejects.toMatchObject({ code: "ENOENT" })
  }, 30_000)

  it("rejects a changed backup and reports database migration as unsupported without reading it", async () => {
    const paths = await fixture()
    const backup = run(baseRequest(paths, "backup", { backupRoot: paths.backupRoot }))
    const verified = run(baseRequest(paths, "verify-backup", { backupRoot: paths.backupRoot }))
    expect(backup.ok).toBe(true)
    await fs.writeFile(
      path.join(paths.backupRoot, "prompts", `${promptID}.md`),
      "tampered synthetic backup",
    )

    const result = run(baseRequest(paths, "import", {
      backupRoot: paths.backupRoot,
      backupFingerprint: verified.backupFingerprint,
      confirmed: true,
    }))
    expect(result).toMatchObject({ ok: false, code: "backup-mismatch" })
    expect(result.sources.standalone).toMatchObject({ status: "unsupported" })
    await expect(fs.readdir(paths.pluginDataDir)).resolves.toEqual([])
  }, 30_000)

  it("rejects invalid prompt filenames/frontmatter and does not expose their contents", async () => {
    const paths = await fixture()
    await fs.writeFile(
      path.join(paths.prompts, "not-a-uuid.md"),
      "---\ntitle: \"Secret invalid prompt\"\ntags: []\n---\nsecret body",
    )

    const result = run(baseRequest(paths, "preview"))
    expect(result).toMatchObject({ ok: false, code: "invalid-source" })
    expect(JSON.stringify(result)).not.toContain("Secret invalid prompt")
    expect(JSON.stringify(result)).not.toContain("secret body")
  })

  it("rejects source symlinks and never follows an escape outside the selected synthetic root", async () => {
    const paths = await fixture()
    const outside = path.join(paths.root, "outside.md")
    await fs.writeFile(outside, `---\ntitle: "Outside"\ntags: []\n---\n${promptBody}`)
    await fs.unlink(path.join(paths.prompts, `${promptID}.md`))
    try {
      await fs.symlink(outside, path.join(paths.prompts, `${promptID}.md`), "file")
    } catch (error) {
      if (error && typeof error === "object" && "code" in error
        && ["EPERM", "EACCES", "ENOTSUP"].includes(String(error.code))) {
        return
      }
      throw error
    }

    const result = run(baseRequest(paths, "preview"))
    expect(result).toMatchObject({ ok: false, code: "unsafe-path" })
    expect(JSON.stringify(result)).not.toContain(promptBody)
  })

  it("rejects non-regular prompt entries", async () => {
    const paths = await fixture()
    await fs.unlink(path.join(paths.prompts, `${promptID}.md`))
    await fs.mkdir(path.join(paths.prompts, `${promptID}.md`))

    const result = run(baseRequest(paths, "preview"))
    expect(result).toMatchObject({ ok: false, code: "invalid-source" })
    expect(result.state).toBeUndefined()
  })

  it("previews and backs up only verified integrated SQLite rows, returning values only on confirmed import", async () => {
    const paths = await fixture()
    const databasePath = path.join(paths.root, "drafts.sqlite")
    createIntegratedDatabase(databasePath)
    const request = { databasePath }

    const preview = run(baseRequest(paths, "preview", request))
    expect(preview).toMatchObject({
      ok: true,
      sources: {
        integratedState: {
          status: "ready",
          scheduledTasks: { status: "present", count: 1 },
          meetingSettings: { status: "present" },
          providerUsage: { status: "present", count: 2 },
        },
        standalone: { status: "unsupported", code: "unverified-source" },
      },
    })
    expect(preview.state).toBeUndefined()
    expect(JSON.stringify(preview)).not.toContain("PRIVATE SCHEDULE VALUE")
    expect(JSON.stringify(preview)).not.toContain("never-execute.exe")

    const importState = run(baseRequest(paths, "read-import-state", request))
    expect(importState).toMatchObject({
      ok: true,
      operation: "read-import-state",
      status: "ready",
      fingerprint: preview.fingerprint,
      state: {
        "scheduled-tasks.v1": { tasks: [{ id: "synthetic-task", prompt: "PRIVATE SCHEDULE VALUE" }] },
        "meeting-capture.settings.v1": {
          settings: { enabled: false, helperPath: "C:/never-execute.exe" },
        },
        "plugin.opencode-toolkit.providerUsage": { excludedProviderIDs: ["provider-a", "provider-b"] },
      },
    })
    expect(Object.keys(importState.state).sort()).toEqual([
      "meeting-capture.settings.v1",
      "plugin.opencode-toolkit.providerUsage",
      "scheduled-tasks.v1",
    ])
    expect(await fs.readdir(paths.pluginDataDir)).toEqual([])

    const backup = run(baseRequest(paths, "backup", { ...request, backupRoot: paths.backupRoot }))
    expect(backup).toMatchObject({ ok: true, status: "backup-created" })
    expect(JSON.stringify(backup)).not.toContain("PRIVATE SCHEDULE VALUE")
    expect(JSON.stringify(backup)).not.toContain("never-execute.exe")
    expect(await fs.stat(path.join(paths.backupRoot, "integrated-state.sqlite")).then((stat) => stat.isFile()))
      .toBe(true)
    expect(await fs.readFile(path.join(paths.backupRoot, "prompts", `${promptID}.md`), "utf8"))
      .toContain(promptBody)
    expect(await fs.readFile(
      path.join(paths.backupRoot, "meetings", "project-a", "meetings", "meeting-1", "meta.json"),
      "utf8",
    )).toContain(meetingBody)
    const savedDatabase = new DatabaseSync(path.join(paths.backupRoot, "integrated-state.sqlite"), { readOnly: true })
    try {
      expect(savedDatabase.prepare("SELECT value FROM state WHERE name = ? AND key = ?")
        .get("plugin.some-unknown-plugin", "scheduled-tasks.v1").value).toBe('{"tasks":[]}')
      expect(savedDatabase.prepare("SELECT value FROM state WHERE name = ? AND key = ?")
        .get("opencode.global.dat", "plugin.opencode-toolkit.providerUsage").value)
        .toBe('{"excludedProviderIDs":["provider-a","provider-b"]}')
    } finally {
      savedDatabase.close()
    }
    expect(backup.state).toBeUndefined()
    const verified = run(baseRequest(paths, "verify-backup", { ...request, backupRoot: paths.backupRoot }))
    expect(verified).toMatchObject({ ok: true, status: "verified", fingerprint: preview.fingerprint })
    expect(verified.state).toBeUndefined()
    expect(JSON.stringify(verified)).not.toContain("PRIVATE SCHEDULE VALUE")
    expect(JSON.stringify(verified)).not.toContain("never-execute.exe")

    const imported = run(baseRequest(paths, "import", {
      ...request,
      backupRoot: paths.backupRoot,
      backupFingerprint: verified.backupFingerprint,
      confirmed: true,
    }))
    expect(imported).toMatchObject({
      ok: true,
      status: "imported",
      state: {
        "scheduled-tasks.v1": { tasks: [{ id: "synthetic-task", prompt: "PRIVATE SCHEDULE VALUE" }] },
        "meeting-capture.settings.v1": {
          settings: { enabled: false, helperPath: "C:/never-execute.exe" },
        },
        "plugin.opencode-toolkit.providerUsage": { excludedProviderIDs: ["provider-a", "provider-b"] },
      },
    })
    expect(Object.keys(imported.state).sort()).toEqual([
      "meeting-capture.settings.v1",
      "plugin.opencode-toolkit.providerUsage",
      "scheduled-tasks.v1",
    ])

    const source = new DatabaseSync(databasePath, { readOnly: true })
    try {
      expect(source.prepare("SELECT COUNT(*) AS count FROM state").get().count).toBe(5)
      expect(source.prepare("SELECT value FROM state WHERE name = ? AND key = ?")
        .get("plugin.opencode-toolkit", "scheduled-tasks.v1").value).toContain("PRIVATE SCHEDULE VALUE")
    } finally {
      source.close()
    }
  }, 30_000)

  it("treats the legacy provider preference row as optional and validates its exact payload shape", async () => {
    const paths = await fixture()
    const absentPath = path.join(paths.root, "without-provider-usage.sqlite")
    createIntegratedDatabase(absentPath, false)
    const absent = run(baseRequest(paths, "preview", { databasePath: absentPath }))
    expect(absent).toMatchObject({
      ok: true,
      sources: { integratedState: { providerUsage: { status: "missing" } } },
    })

    const invalidPath = path.join(paths.root, "invalid-provider-usage.sqlite")
    createIntegratedDatabase(invalidPath)
    const invalidDatabase = new DatabaseSync(invalidPath)
    invalidDatabase.prepare("UPDATE state SET value = ? WHERE name = ? AND key = ?").run(
      JSON.stringify({ excludedProviderIDs: ["valid", 42] }),
      "opencode.global.dat",
      "plugin.opencode-toolkit.providerUsage",
    )
    invalidDatabase.close()
    const invalid = run(baseRequest(paths, "preview", { databasePath: invalidPath }))
    expect(invalid).toMatchObject({ ok: false, code: "invalid-source" })
    expect(invalid.state).toBeUndefined()

    const strictShape = new DatabaseSync(invalidPath)
    strictShape.prepare("UPDATE state SET value = ? WHERE name = ? AND key = ?").run(
      JSON.stringify({ excludedProviderIDs: ["valid"], extra: true }),
      "opencode.global.dat",
      "plugin.opencode-toolkit.providerUsage",
    )
    strictShape.close()
    expect(run(baseRequest(paths, "preview", { databasePath: invalidPath })))
      .toMatchObject({ ok: false, code: "invalid-source" })
  })

  it("rejects unknown SQLite schemas without writes and rejects a changed source after backup", async () => {
    const paths = await fixture()
    const databasePath = path.join(paths.root, "unknown.sqlite")
    const unknown = new DatabaseSync(databasePath)
    unknown.exec("CREATE TABLE state (name TEXT, key TEXT, value TEXT)")
    unknown.close()
    const invalid = run(baseRequest(paths, "preview", { databasePath }))
    expect(invalid).toMatchObject({ ok: false, code: "unsupported-schema" })
    await expect(fs.readdir(paths.pluginDataDir)).resolves.toEqual([])

    const validDatabasePath = path.join(paths.root, "drafts.sqlite")
    createIntegratedDatabase(validDatabasePath)
    const request = { databasePath: validDatabasePath }
    const backup = run(baseRequest(paths, "backup", { ...request, backupRoot: paths.backupRoot }))
    expect(backup.ok).toBe(true)
    const verified = run(baseRequest(paths, "verify-backup", { ...request, backupRoot: paths.backupRoot }))
    const changed = new DatabaseSync(validDatabasePath)
    changed.prepare("UPDATE state SET value = ? WHERE name = ? AND key = ?").run(
      JSON.stringify({ tasks: [{ id: "changed-task" }] }),
      "plugin.opencode-toolkit",
      "scheduled-tasks.v1",
    )
    changed.close()

    const rejected = run(baseRequest(paths, "import", {
      ...request,
      backupRoot: paths.backupRoot,
      backupFingerprint: verified.backupFingerprint,
      confirmed: true,
    }))
    expect(rejected).toMatchObject({ ok: false, code: "backup-mismatch" })
    expect(rejected.state).toBeUndefined()
    await expect(fs.readdir(paths.pluginDataDir)).resolves.toEqual([])
  })

  it("rejects a symlinked user-selected SQLite path", async () => {
    const paths = await fixture()
    const databaseRoot = path.join(paths.root, "database")
    const linkedRoot = path.join(paths.root, "selected-database")
    await fs.mkdir(databaseRoot)
    const databasePath = path.join(databaseRoot, "drafts.sqlite")
    const linkedPath = path.join(linkedRoot, "drafts.sqlite")
    createIntegratedDatabase(databasePath)
    try {
      await fs.symlink(databaseRoot, linkedRoot, "junction")
    } catch (error) {
      if (error && typeof error === "object" && "code" in error
        && ["EPERM", "EACCES", "ENOTSUP"].includes(String(error.code))) {
        return
      }
      throw error
    }

    const result = run(baseRequest(paths, "preview", { databasePath: linkedPath }))
    expect(result).toMatchObject({ ok: false, code: "unsafe-path" })
    expect(result.state).toBeUndefined()
  })

  it("supports prompt CRUD with normalized data, revisions, usage history, duplicate checks, and safe errors", async () => {
    const paths = await fixture()
    const empty = run(localRequest(paths, "prompt-list"))
    expect(empty).toMatchObject({ ok: true, prompts: [], issues: [] })

    const created = run(localRequest(paths, "prompt-create", {
      draft: { title: "  Prompt A  ", tags: [" Test ", "test", ""], body: "PRIVATE CRUD PROMPT BODY" },
    }))
    expect(created).toMatchObject({
      ok: true,
      status: "created",
      prompt: { title: "Prompt A", tags: ["Test"], body: "PRIVATE CRUD PROMPT BODY", useHistory: [] },
    })
    const record = created.prompt
    expect(record.id).toMatch(/^[0-9a-f-]{36}$/i)
    expect(record.revision).toMatch(/^sha256:[0-9a-f]{64}$/)

    const duplicate = run(localRequest(paths, "prompt-create", {
      draft: { title: "prompt a", tags: [], body: "PRIVATE DUPLICATE BODY" },
    }))
    expect(duplicate).toMatchObject({ ok: false, code: "duplicate-title" })
    expect(JSON.stringify(duplicate)).not.toContain("PRIVATE DUPLICATE BODY")

    const stale = run(localRequest(paths, "prompt-update", {
      id: record.id,
      revision: "sha256:stale",
      draft: { title: "Prompt A", tags: [], body: "PRIVATE STALE UPDATE BODY" },
    }))
    expect(stale).toMatchObject({ ok: false, code: "stale" })
    expect(JSON.stringify(stale)).not.toContain("PRIVATE STALE UPDATE BODY")

    const updated = run(localRequest(paths, "prompt-update", {
      id: record.id,
      revision: record.revision,
      draft: { title: "Prompt A Updated", tags: ["new"], body: "Updated body" },
    }))
    expect(updated).toMatchObject({
      ok: true,
      status: "updated",
      prompt: { title: "Prompt A Updated", body: "Updated body" },
    })
    expect(updated.prompt.revision).not.toBe(record.revision)

    const used = run(localRequest(paths, "prompt-record-use", { id: record.id }))
    expect(used).toMatchObject({
      ok: true,
      status: "recorded",
      prompt: { useHistory: [expect.any(String)] },
    })
    expect(used.prompt.revision).toBe(updated.prompt.revision)

    const staleDelete = run(localRequest(paths, "prompt-delete", { id: record.id, revision: record.revision }))
    expect(staleDelete).toMatchObject({ ok: false, code: "stale" })
    const deleted = run(localRequest(paths, "prompt-delete", { id: record.id, revision: updated.prompt.revision }))
    expect(deleted).toMatchObject({ ok: true, status: "deleted" })
    expect(run(localRequest(paths, "prompt-list"))).toMatchObject({ ok: true, prompts: [], issues: [] })
  }, 30_000)

  it("supports confined project, meeting, daily-register, and artifact storage without overwriting creates", async () => {
    const paths = await fixture()
    const project = {
      key: "project-a",
      title: "Project A",
      client: "Client A",
      context: "Local project context",
      createdAt: 1_700_000_000_000,
    }
    expect(run(localRequest(paths, "project-save", { project }))).toMatchObject({ ok: true, project })
    expect(run(localRequest(paths, "project-list"))).toMatchObject({ ok: true, projects: [project] })
    expect(run(localRequest(paths, "project-get", { key: project.key }))).toMatchObject({ ok: true, project })

    const meeting = {
      id: "meeting-1",
      projectKey: project.key,
      title: "Daily",
      type: "daily",
      startedAt: 1_700_000_060_000,
      participants: ["Alex"],
      status: "draft",
      speakersConfirmed: false,
      createdAt: 1_700_000_060_000,
    }
    expect(run(localRequest(paths, "meeting-create", { meeting }))).toMatchObject({ ok: true, meeting })
    const duplicateMeeting = run(localRequest(paths, "meeting-create", {
      meeting: { ...meeting, title: "Must not replace the existing record" },
    }))
    expect(duplicateMeeting).toMatchObject({ ok: false, code: "write-failed" })
    expect(run(localRequest(paths, "meeting-get", { projectKey: project.key, id: meeting.id })))
      .toMatchObject({ ok: true, meeting })
    expect(run(localRequest(paths, "meeting-list", { projectKey: project.key })))
      .toMatchObject({ ok: true, meetings: [meeting] })

    const savedMeeting = { ...meeting, status: "confirmed", speakersConfirmed: true }
    expect(run(localRequest(paths, "meeting-save", { meeting: savedMeeting })))
      .toMatchObject({ ok: true, meeting: savedMeeting })

    const firstAppend = run(localRequest(paths, "daily-append", {
      projectKey: project.key,
      dateISO: "2026-12-17",
      meetingId: meeting.id,
      markdown: "PRIVATE DAILY CONTENT",
    }))
    expect(firstAppend).toMatchObject({ ok: true, status: "appended" })
    expect(run(localRequest(paths, "daily-append", {
      projectKey: project.key,
      dateISO: "2026-12-17",
      meetingId: meeting.id,
      markdown: "Should not duplicate",
    }))).toMatchObject({ ok: true, status: "already-appended" })
    expect(run(localRequest(paths, "daily-read", { projectKey: project.key, dateISO: "2026-12-17" })))
      .toMatchObject({ ok: true, markdown: "<!-- meeting:meeting-1 -->\nPRIVATE DAILY CONTENT\n" })

    expect(run(localRequest(paths, "artifact-write", {
      projectKey: project.key,
      meetingId: meeting.id,
      name: "notes.md",
      content: "PRIVATE ARTIFACT CONTENT",
    }))).toMatchObject({ ok: true, status: "written" })
    await expect(fs.readFile(
      path.join(paths.pluginDataDir, "meetings", project.key, "meetings", meeting.id, "artifacts", "notes.md"),
      "utf8",
    )).resolves.toBe("PRIVATE ARTIFACT CONTENT")
    expect(run(localRequest(paths, "meeting-get", { projectKey: "../outside", id: meeting.id })))
      .toMatchObject({ ok: false, code: "unsafe-path" })
    expect(run(localRequest(paths, "artifact-write", {
      projectKey: project.key,
      meetingId: meeting.id,
      name: "../outside.txt",
      content: "must not escape",
    }))).toMatchObject({ ok: false, code: "unsafe-path" })
  }, 30_000)

  it("rejects prompt traversal and symlinked prompt records without exposing their contents", async () => {
    const paths = await fixture()
    const created = run(localRequest(paths, "prompt-create", {
      draft: { title: "Safe prompt", tags: [], body: "PRIVATE SYMLINK PROMPT BODY" },
    }))
    const traversal = run(localRequest(paths, "prompt-update", {
      id: "../outside",
      revision: "sha256:anything",
      draft: { title: "Escape", tags: [], body: "PRIVATE TRAVERSAL BODY" },
    }))
    expect(traversal).toMatchObject({ ok: false, code: "unsafe-path" })
    expect(JSON.stringify(traversal)).not.toContain("PRIVATE TRAVERSAL BODY")

    const promptRoot = path.join(paths.pluginDataDir, "prompts")
    const outside = path.join(paths.root, "outside-prompt.md")
    await fs.writeFile(outside, `---\ntitle: "Outside"\ntags: []\n---\nPRIVATE OUTSIDE PROMPT BODY`)
    await fs.unlink(path.join(promptRoot, `${created.prompt.id}.md`))
    try {
      await fs.symlink(outside, path.join(promptRoot, `${created.prompt.id}.md`), "file")
    } catch (error) {
      if (error && typeof error === "object" && "code" in error
        && ["EPERM", "EACCES", "ENOTSUP"].includes(String(error.code))) return
      throw error
    }

    const listed = run(localRequest(paths, "prompt-list"))
    expect(listed).toMatchObject({ ok: true, prompts: [], issues: [{ id: created.prompt.id, code: "unsafe-file" }] })
    expect(JSON.stringify(listed)).not.toContain("PRIVATE OUTSIDE PROMPT BODY")
    const read = run(localRequest(paths, "prompt-record-use", { id: created.prompt.id }))
    expect(read).toMatchObject({ ok: false, code: "unsafe-path" })
    expect(JSON.stringify(read)).not.toContain("PRIVATE OUTSIDE PROMPT BODY")
  }, 30_000)

  it("rejects unsupported helper operations and fields outside the local schema", async () => {
    const paths = await fixture()
    expect(run(localRequest(paths, "execute-user-content", { content: "must not run" })))
      .toMatchObject({ ok: false, code: "invalid-request" })
    expect(run(localRequest(paths, "prompt-list", { root: paths.root })))
      .toMatchObject({ ok: false, code: "invalid-input" })
    await expect(fs.readdir(paths.pluginDataDir)).resolves.toEqual([])
  })
})
