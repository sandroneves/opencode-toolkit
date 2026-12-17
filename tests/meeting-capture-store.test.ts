import { promises as nodeFs } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { MeetingStore } from "../src/meeting-capture/store"
import type { MeetingRecord, ProjectContext } from "../src/meeting-capture/types"

const roots: string[] = []

async function makeRoot(): Promise<string> {
  const root = await nodeFs.mkdtemp(path.join(tmpdir(), "meeting-capture-store-"))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => nodeFs.rm(root, { recursive: true, force: true })))
})

const project = (overrides: Partial<ProjectContext> = {}): ProjectContext => ({
  key: "acme-site",
  title: "Acme Site",
  client: "Acme",
  context: "Contexto inicial",
  createdAt: 1_700_000_000_000,
  ...overrides,
})

const meeting = (overrides: Partial<MeetingRecord> = {}): MeetingRecord => ({
  id: "2026-12-16-1000-daily",
  projectKey: "acme-site",
  title: "Daily",
  type: "daily",
  startedAt: 1_700_000_060_000,
  participants: ["Ana", "Bruno"],
  status: "confirmed",
  speakersConfirmed: true,
  createdAt: 1_700_000_000_000,
  ...overrides,
})

describe("MeetingStore projects", () => {
  it("saves, reloads and lists projects sorted by title", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)

    await store.saveProject(project({ key: "zeta", title: "Zeta" }))
    await store.saveProject(project({ key: "alpha", title: "Alpha" }))

    expect(await store.getProject("alpha")).toMatchObject({ key: "alpha", title: "Alpha" })
    expect((await store.listProjects()).map((entry) => entry.key)).toEqual(["alpha", "zeta"])
    expect(await nodeFs.readFile(path.join(root, "alpha", "project.json"), "utf8"))
      .toContain("\"title\": \"Alpha\"")
  })

  it("skips invalid project directories gracefully", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)
    await store.saveProject(project())

    await nodeFs.mkdir(path.join(root, "no-context"))
    await nodeFs.mkdir(path.join(root, "broken"))
    await nodeFs.writeFile(path.join(root, "broken", "project.json"), "{not json")
    await nodeFs.mkdir(path.join(root, "mismatch"))
    await nodeFs.writeFile(
      path.join(root, "mismatch", "project.json"),
      JSON.stringify(project({ key: "other" })),
    )
    await nodeFs.writeFile(path.join(root, "loose-file.txt"), "ignore me")

    expect((await store.listProjects()).map((entry) => entry.key)).toEqual(["acme-site"])
    expect(await store.getProject("broken")).toBeNull()
    expect(await store.getProject("missing")).toBeNull()
  })

  it("returns empty results before the root exists", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(path.join(root, "missing-root"))

    expect(await store.listProjects()).toEqual([])
    expect(await store.listMeetings("acme-site")).toEqual([])
    expect(await store.readDaily("acme-site", "2026-12-16")).toBe("")
    expect(await store.pruneAudio(7)).toBe(0)
  })

  it("rejects relative roots and unsafe project keys", async () => {
    const root = await makeRoot()
    expect(() => new MeetingStore("relative/path")).toThrow(/absolute/)

    const store = new MeetingStore(root)
    const unsafeKeys = ["../evil", "..", "a/b", "a\\b", "/abs", ".hidden", "a..b"]
    for (const key of unsafeKeys) {
      await expect(store.getProject(key)).rejects.toMatchObject({ code: "unsafe-path" })
      await expect(store.saveProject(project({ key }))).rejects.toMatchObject({ code: "unsafe-path" })
    }
    expect(await nodeFs.readdir(root)).toEqual([])
  })
})

describe("MeetingStore meetings", () => {
  it("persists meta.json, reloads, lists and updates meetings", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)
    await store.saveProject(project())

    const created = await store.createMeeting(meeting())
    expect(created).toEqual(meeting())

    const metaPath = path.join(root, "acme-site", "meetings", "2026-12-16-1000-daily", "meta.json")
    expect(JSON.parse(await nodeFs.readFile(metaPath, "utf8"))).toEqual(meeting())
    expect(await store.getMeeting("acme-site", "2026-12-16-1000-daily")).toEqual(meeting())

    const later = meeting({ id: "2026-12-16-1100-minutes", title: "Ata", type: "minutes", startedAt: 1_700_000_120_000 })
    await store.createMeeting(later)
    await store.saveMeeting(meeting({ title: "Daily (revista)", status: "draft", speakersConfirmed: false }))

    expect((await store.listMeetings("acme-site")).map((entry) => entry.id)).toEqual([
      "2026-12-16-1000-daily",
      "2026-12-16-1100-minutes",
    ])
    expect(await store.getMeeting("acme-site", "2026-12-16-1000-daily")).toMatchObject({
      title: "Daily (revista)",
      status: "draft",
      speakersConfirmed: false,
    })
    expect(await store.getMeeting("acme-site", "missing")).toBeNull()
    expect(await store.listMeetings("unknown-project")).toEqual([])
  })

  it("creates audio/frames/artifacts directories lazily and confines them to the root", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)
    const rec = meeting()
    await store.createMeeting(rec)

    const meetingDir = path.join(root, "acme-site", "meetings", rec.id)
    await expect(nodeFs.lstat(path.join(meetingDir, "audio"))).rejects.toMatchObject({ code: "ENOENT" })

    const dirs = await store.ensureMeetingDirs(rec.projectKey, rec.id)
    expect(dirs.audioDir).toBe(path.join(meetingDir, "audio"))
    expect(dirs.framesDir).toBe(path.join(meetingDir, "frames"))
    expect(dirs.artifactsDir).toBe(path.join(meetingDir, "artifacts"))
    for (const dir of [dirs.audioDir, dirs.framesDir, dirs.artifactsDir]) {
      expect((await nodeFs.lstat(dir)).isDirectory()).toBe(true)
      expect(path.relative(root, dir).startsWith("..")).toBe(false)
    }
  })

  it("rejects unsafe meeting ids and invalid meeting records", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)

    await expect(store.createMeeting(meeting({ id: "../evil" })))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(store.createMeeting(meeting({ projectKey: "a/b" })))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(store.getMeeting("acme-site", "..\\evil"))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(store.createMeeting(meeting({ type: "unknown" as MeetingRecord["type"] })))
      .rejects.toMatchObject({ code: "invalid-input" })
    await expect(store.saveMeeting(meeting({ participants: "Ana" as unknown as string[] })))
      .rejects.toMatchObject({ code: "invalid-input" })
  })

  it("leaves no temp files after atomic writes and overwrites cleanly", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)

    await store.saveProject(project())
    await store.saveProject(project({ title: "Acme Site v2" }))
    expect(await nodeFs.readdir(path.join(root, "acme-site"))).toEqual(["project.json"])

    const rec = meeting()
    await store.createMeeting(rec)
    await store.saveMeeting(meeting({ title: "Daily v2" }))
    const meetingDir = path.join(root, "acme-site", "meetings", rec.id)
    expect(await nodeFs.readdir(meetingDir)).toEqual(["meta.json"])

    await store.writeArtifact(rec.projectKey, rec.id, "ata.md", "first")
    await store.writeArtifact(rec.projectKey, rec.id, "ata.md", "second")
    expect(await nodeFs.readdir(path.join(meetingDir, "artifacts"))).toEqual(["ata.md"])
    expect(await nodeFs.readFile(path.join(meetingDir, "artifacts", "ata.md"), "utf8")).toBe("second")
  })

  it("confines artifacts to the artifacts dir with basename-only names", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)
    const rec = meeting()
    await store.createMeeting(rec)

    await expect(store.writeArtifact(rec.projectKey, rec.id, "../evil.md", "x"))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(store.writeArtifact(rec.projectKey, rec.id, "nested/name.md", "x"))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(store.writeArtifact("../evil", rec.id, "ata.md", "x"))
      .rejects.toMatchObject({ code: "unsafe-path" })

    const meetingDir = path.join(root, "acme-site", "meetings", rec.id)
    await expect(nodeFs.lstat(path.join(meetingDir, "evil.md"))).rejects.toMatchObject({ code: "ENOENT" })
    await expect(nodeFs.lstat(path.join(root, "evil.md"))).rejects.toMatchObject({ code: "ENOENT" })
  })
})

describe("MeetingStore daily register", () => {
  it("is idempotent per meeting via the marker comment", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)

    await store.appendDaily("acme-site", "2026-12-16", "m1", "- **Feito:** Ana concluiu X")
    await store.appendDaily("acme-site", "2026-12-16", "m1", "- **Feito:** Ana concluiu X")

    const content = await store.readDaily("acme-site", "2026-12-16")
    expect(content.split("<!-- meeting:m1 -->")).toHaveLength(2)
    expect(content.split("Ana concluiu X")).toHaveLength(2)
    expect(
      await nodeFs.readFile(path.join(root, "acme-site", "daily", "2026-12-16.md"), "utf8"),
    ).toBe(content)
  })

  it("appends different meetings and serializes concurrent appends without losing entries", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)

    await Promise.all([
      store.appendDaily("acme-site", "2026-12-16", "m1", "entry one"),
      store.appendDaily("acme-site", "2026-12-16", "m2", "entry two"),
      store.appendDaily("acme-site", "2026-12-16", "m3", "entry three"),
    ])

    const content = await store.readDaily("acme-site", "2026-12-16")
    for (const text of ["entry one", "entry two", "entry three"]) {
      expect(content).toContain(text)
    }
    const dailyDir = path.join(root, "acme-site", "daily")
    expect(await nodeFs.readdir(dailyDir)).toEqual(["2026-12-16.md"])
  })

  it("rejects invalid dates and unsafe meeting ids for daily entries", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)

    await expect(store.appendDaily("acme-site", "16/12/2026", "m1", "x"))
      .rejects.toMatchObject({ code: "invalid-input" })
    await expect(store.appendDaily("acme-site", "2026-02-30", "m1", "x"))
      .rejects.toMatchObject({ code: "invalid-input" })
    await expect(store.appendDaily("acme-site", "2026-12-16", "../evil", "x"))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(store.readDaily("../evil", "2026-12-16"))
      .rejects.toMatchObject({ code: "unsafe-path" })
    expect(await store.readDaily("acme-site", "2026-12-17")).toBe("")
  })
})

describe("MeetingStore audio retention", () => {
  it("prunes only old audio files across projects, never transcripts or artifacts", async () => {
    const root = await makeRoot()
    const store = new MeetingStore(root)
    const now = Date.UTC(2026, 11, 16, 12, 0, 0)
    const oldDate = new Date(now - 10 * 86_400_000)
    const recentDate = new Date(now - 1 * 86_400_000)

    const first = meeting()
    await store.createMeeting(first)
    const firstDirs = await store.ensureMeetingDirs(first.projectKey, first.id)
    await nodeFs.writeFile(path.join(firstDirs.audioDir, "old.wav"), "old audio")
    await nodeFs.writeFile(path.join(firstDirs.audioDir, "new.wav"), "new audio")
    await nodeFs.utimes(path.join(firstDirs.audioDir, "old.wav"), oldDate, oldDate)
    await nodeFs.utimes(path.join(firstDirs.audioDir, "new.wav"), recentDate, recentDate)

    await store.writeArtifact(first.projectKey, first.id, "ata.md", "artifact")
    await nodeFs.utimes(path.join(firstDirs.artifactsDir, "ata.md"), oldDate, oldDate)
    const transcriptPath = path.join(path.dirname(firstDirs.audioDir), "transcript.segments.json")
    await nodeFs.writeFile(transcriptPath, "[]")
    await nodeFs.utimes(transcriptPath, oldDate, oldDate)
    const framePath = path.join(firstDirs.framesDir, "frame-001.jpg")
    await nodeFs.writeFile(framePath, "jpeg")
    await nodeFs.utimes(framePath, oldDate, oldDate)

    const second = meeting({ id: "m2", projectKey: "other-project", title: "Other" })
    await store.createMeeting(second)
    const secondDirs = await store.ensureMeetingDirs(second.projectKey, second.id)
    await nodeFs.writeFile(path.join(secondDirs.audioDir, "old.wav"), "old audio 2")
    await nodeFs.utimes(path.join(secondDirs.audioDir, "old.wav"), oldDate, oldDate)

    await expect(store.pruneAudio(-1, now)).rejects.toMatchObject({ code: "invalid-input" })
    await expect(store.pruneAudio(7, now)).resolves.toBe(2)

    await expect(nodeFs.lstat(path.join(firstDirs.audioDir, "old.wav"))).rejects.toMatchObject({ code: "ENOENT" })
    await expect(nodeFs.lstat(path.join(secondDirs.audioDir, "old.wav"))).rejects.toMatchObject({ code: "ENOENT" })
    expect(await nodeFs.readFile(path.join(firstDirs.audioDir, "new.wav"), "utf8")).toBe("new audio")
    expect(await nodeFs.readFile(path.join(firstDirs.artifactsDir, "ata.md"), "utf8")).toBe("artifact")
    expect(await nodeFs.readFile(transcriptPath, "utf8")).toBe("[]")
    expect(await nodeFs.readFile(framePath, "utf8")).toBe("jpeg")
    expect(await store.getMeeting(first.projectKey, first.id)).not.toBeNull()

    // A second sweep is a no-op.
    await expect(store.pruneAudio(7, now)).resolves.toBe(0)
  })
})
