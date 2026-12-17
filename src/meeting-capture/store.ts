import { randomUUID } from "node:crypto"
import { promises as fs } from "node:fs"
import path from "node:path"
import type { MeetingRecord, ProjectContext } from "./types"

/**
 * Per-project meeting store rooted at an absolute directory.
 *
 * Layout:
 *   <root>/<projectKey>/project.json
 *   <root>/<projectKey>/daily/<YYYY-MM-DD>.md
 *   <root>/<projectKey>/meetings/<meetingId>/meta.json
 *   <root>/<projectKey>/meetings/<meetingId>/{audio,frames,artifacts}/
 *
 * Hygiene mirrors `src/reusable-prompts/store.ts`: every segment that becomes
 * a path component is validated, every lexical path is confined under the
 * root, existing entries are additionally checked by `realpath` so a symlink
 * cannot escape the root, writes are atomic (temp file in the same directory
 * + rename), and mutations touching the same file are serialized.
 */

type CodedError = Error & { code: string }

function codedError(code: string, message: string): CodedError {
  const error = new Error(message) as CodedError
  error.code = code
  return error
}

function unsafePathError(): CodedError {
  return codedError("unsafe-path", "The meeting-store path is not safe.")
}

function invalidInputError(message = "Invalid meeting-store input."): CodedError {
  return codedError("invalid-input", message)
}

function isMissing(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "ENOENT")
}

function isInside(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate)
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/**
 * A safe single path segment: non-empty, no separators, no `.`/`..`
 * components, and no characters that are invalid or special in a Windows
 * file name. This rejects traversal ("../evil", "a/b", "a\\b", "..") while
 * still allowing ordinary slug/id characters (including unicode letters).
 */
function assertSafeSegment(value: string, label: string): string {
  if (
    typeof value !== "string"
    || value.length === 0
    || value.trim() !== value
    || value === "."
    || value.startsWith(".")
    || value.includes("..")
    || value.includes("/")
    || value.includes("\\")
    || value.includes("\0")
    || /[\u0000-\u001f\u007f<>:"|?*]/.test(value)
    || path.isAbsolute(value)
  ) {
    throw codedError("unsafe-path", `Invalid ${label}.`)
  }
  return value
}

function assertSafeDate(value: string): string {
  const match = typeof value === "string" ? DATE_PATTERN.exec(value) : null
  if (!match) throw invalidInputError("Invalid daily date; expected YYYY-MM-DD.")
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    throw invalidInputError("Invalid daily date; expected a real YYYY-MM-DD date.")
  }
  return value
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function assertProjectContext(value: ProjectContext): ProjectContext {
  if (!value || typeof value !== "object") throw invalidInputError("Invalid project context.")
  assertSafeSegment(value.key, "project key")
  if (
    typeof value.title !== "string"
    || typeof value.client !== "string"
    || typeof value.context !== "string"
    || !isFiniteNumber(value.createdAt)
  ) {
    throw invalidInputError("Invalid project context.")
  }
  return value
}

function isValidProjectContext(value: unknown): value is ProjectContext {
  if (!value || typeof value !== "object") return false
  const candidate = value as ProjectContext
  try {
    assertSafeSegment(candidate.key, "project key")
  } catch {
    return false
  }
  return (
    typeof candidate.title === "string"
    && typeof candidate.client === "string"
    && typeof candidate.context === "string"
    && isFiniteNumber(candidate.createdAt)
  )
}

const MEETING_TYPES = new Set(["daily", "minutes", "process-detail"])
const MEETING_STATUSES = new Set(["recording", "processing", "draft", "confirmed"])

function assertMeetingRecord(value: MeetingRecord): MeetingRecord {
  if (!value || typeof value !== "object") throw invalidInputError("Invalid meeting record.")
  assertSafeSegment(value.id, "meeting id")
  assertSafeSegment(value.projectKey, "project key")
  if (
    typeof value.title !== "string"
    || !MEETING_TYPES.has(value.type)
    || !isFiniteNumber(value.startedAt)
    || (value.endedAt !== undefined && !isFiniteNumber(value.endedAt))
    || !Array.isArray(value.participants)
    || !value.participants.every((participant) => typeof participant === "string")
    || !MEETING_STATUSES.has(value.status)
    || typeof value.speakersConfirmed !== "boolean"
    || !isFiniteNumber(value.createdAt)
  ) {
    throw invalidInputError("Invalid meeting record.")
  }
  return value
}

function isValidMeetingRecord(value: unknown): value is MeetingRecord {
  try {
    assertMeetingRecord(value as MeetingRecord)
    return true
  } catch {
    return false
  }
}

export class MeetingStore {
  #root: string
  #mutationTails = new Map<string, Promise<void>>()
  #realRoot: string | null = null

  constructor(root: string) {
    if (typeof root !== "string" || !path.isAbsolute(root)) {
      throw invalidInputError("MeetingStore root must be an absolute path.")
    }
    this.#root = path.resolve(root)
  }

  // -- path helpers ---------------------------------------------------------

  /** Resolve segments under the root, rejecting any escape (lexical check). */
  #resolveInside(...segments: string[]): string {
    const joined = path.resolve(this.#root, ...segments)
    if (joined === this.#root || !isInside(this.#root, joined)) throw unsafePathError()
    return joined
  }

  #projectDir(projectKey: string): string {
    return this.#resolveInside(assertSafeSegment(projectKey, "project key"))
  }

  #projectPath(projectKey: string): string {
    return this.#resolveInside(assertSafeSegment(projectKey, "project key"), "project.json")
  }

  #dailyPath(projectKey: string, dateISO: string): string {
    return this.#resolveInside(assertSafeSegment(projectKey, "project key"), "daily", `${assertSafeDate(dateISO)}.md`)
  }

  #meetingDir(projectKey: string, meetingId: string): string {
    return this.#resolveInside(
      assertSafeSegment(projectKey, "project key"),
      "meetings",
      assertSafeSegment(meetingId, "meeting id"),
    )
  }

  #meetingPath(projectKey: string, meetingId: string): string {
    return path.join(this.#meetingDir(projectKey, meetingId), "meta.json")
  }

  // -- root / filesystem helpers --------------------------------------------

  async #existingRealRoot(): Promise<string | null> {
    if (this.#realRoot) return this.#realRoot
    try {
      await fs.lstat(this.#root)
    } catch (error) {
      if (isMissing(error)) return null
      throw error
    }
    const realRoot = await fs.realpath(this.#root)
    const realStat = await fs.lstat(realRoot)
    if (!realStat.isDirectory()) throw unsafePathError()
    this.#realRoot = realRoot
    return realRoot
  }

  async #requiredRealRoot(): Promise<string> {
    if (this.#realRoot) return this.#realRoot
    await fs.mkdir(this.#root, { recursive: true })
    const realRoot = await fs.realpath(this.#root)
    const stat = await fs.lstat(realRoot)
    if (!stat.isDirectory()) throw unsafePathError()
    this.#realRoot = realRoot
    return realRoot
  }

  /**
   * Ensure a directory under the root exists and actually resolves inside the
   * real root (so a pre-planted symlink to outside is rejected before writes).
   */
  async #ensureDir(dir: string): Promise<string> {
    const realRoot = await this.#requiredRealRoot()
    await fs.mkdir(dir, { recursive: true })
    const realDir = await fs.realpath(dir)
    if (!isInside(realRoot, realDir)) throw unsafePathError()
    const stat = await fs.lstat(realDir)
    if (!stat.isDirectory()) throw unsafePathError()
    return realDir
  }

  /** Serialize mutations per file (keyed by resolved path). */
  #serialize<T>(key: string, mutation: () => Promise<T>): Promise<T> {
    const normalizedKey = process.platform === "win32" ? key.toLowerCase() : key
    const previous = this.#mutationTails.get(normalizedKey) ?? Promise.resolve()
    const result = previous.then(mutation, mutation)
    const settled = result.then(() => undefined, () => undefined)
    this.#mutationTails.set(normalizedKey, settled)
    void settled.then(() => {
      if (this.#mutationTails.get(normalizedKey) === settled) this.#mutationTails.delete(normalizedKey)
    })
    return result
  }

  /** Atomic write: temp file in the same directory, then rename over the target. */
  async #atomicWrite(filePath: string, content: string): Promise<void> {
    const dir = path.dirname(filePath)
    await this.#ensureDir(dir)
    const temporaryPath = path.join(dir, `.tmp-${randomUUID()}.tmp`)
    try {
      await fs.writeFile(temporaryPath, content, { encoding: "utf8", flag: "wx" })
      await fs.rename(temporaryPath, filePath)
    } catch (error) {
      try {
        await fs.unlink(temporaryPath)
      } catch {
        // Best-effort cleanup; the prior target (if any) is untouched because
        // the rename never happened.
      }
      if (error instanceof Error && (error as CodedError).code === "unsafe-path") throw error
      throw codedError("write-failed", "The meeting-store file could not be saved.")
    }
  }

  /** Read+parse a JSON file, returning null for any missing/invalid/unsafe entry. */
  async #tryReadJson(filePath: string): Promise<unknown> {
    try {
      const realRoot = await this.#existingRealRoot()
      if (!realRoot) return null
      const stat = await fs.lstat(filePath)
      if (stat.isSymbolicLink() || !stat.isFile()) return null
      const realFile = await fs.realpath(filePath)
      if (!isInside(realRoot, realFile)) return null
      const raw = await fs.readFile(filePath, "utf8")
      return JSON.parse(raw) as unknown
    } catch {
      return null
    }
  }

  async #tryReadProject(projectKey: string): Promise<ProjectContext | null> {
    const parsed = await this.#tryReadJson(this.#projectPath(projectKey))
    if (!isValidProjectContext(parsed) || parsed.key !== projectKey) return null
    return { ...parsed }
  }

  async #tryReadMeeting(projectKey: string, meetingId: string): Promise<MeetingRecord | null> {
    const parsed = await this.#tryReadJson(this.#meetingPath(projectKey, meetingId))
    if (!isValidMeetingRecord(parsed) || parsed.projectKey !== projectKey || parsed.id !== meetingId) return null
    return { ...parsed, participants: [...parsed.participants] }
  }

  // -- projects --------------------------------------------------------------

  async listProjects(): Promise<ProjectContext[]> {
    let realRoot: string | null
    try {
      realRoot = await this.#existingRealRoot()
    } catch {
      return []
    }
    if (!realRoot) return []

    let entries
    try {
      entries = await fs.readdir(this.#root, { withFileTypes: true })
    } catch {
      return []
    }

    const projects: ProjectContext[] = []
    for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue
      let key: string
      try {
        key = assertSafeSegment(entry.name, "project key")
      } catch {
        continue
      }
      const project = await this.#tryReadProject(key)
      if (project) projects.push(project)
    }
    projects.sort((a, b) => a.title.localeCompare(b.title) || a.key.localeCompare(b.key))
    return projects
  }

  async getProject(key: string): Promise<ProjectContext | null> {
    assertSafeSegment(key, "project key")
    return this.#tryReadProject(key)
  }

  async saveProject(ctx: ProjectContext): Promise<void> {
    assertProjectContext(ctx)
    const filePath = this.#projectPath(ctx.key)
    const content = `${JSON.stringify(ctx, null, 2)}\n`
    await this.#serialize(filePath, () => this.#atomicWrite(filePath, content))
  }

  // -- meetings --------------------------------------------------------------

  async createMeeting(rec: MeetingRecord): Promise<MeetingRecord> {
    assertMeetingRecord(rec)
    const filePath = this.#meetingPath(rec.projectKey, rec.id)
    const content = `${JSON.stringify(rec, null, 2)}\n`
    await this.#serialize(filePath, () => this.#atomicWrite(filePath, content))
    return { ...rec, participants: [...rec.participants] }
  }

  async getMeeting(projectKey: string, id: string): Promise<MeetingRecord | null> {
    assertSafeSegment(projectKey, "project key")
    assertSafeSegment(id, "meeting id")
    return this.#tryReadMeeting(projectKey, id)
  }

  async listMeetings(projectKey: string): Promise<MeetingRecord[]> {
    assertSafeSegment(projectKey, "project key")
    const meetingsDir = this.#resolveInside(projectKey, "meetings")
    let entries
    try {
      entries = await fs.readdir(meetingsDir, { withFileTypes: true })
    } catch {
      return []
    }

    const meetings: MeetingRecord[] = []
    for (const entry of [...entries].sort((a, b) => a.name.localeCompare(b.name))) {
      if (entry.isSymbolicLink() || !entry.isDirectory()) continue
      let id: string
      try {
        id = assertSafeSegment(entry.name, "meeting id")
      } catch {
        continue
      }
      const meeting = await this.#tryReadMeeting(projectKey, id)
      if (meeting) meetings.push(meeting)
    }
    meetings.sort((a, b) =>
      a.startedAt - b.startedAt || a.createdAt - b.createdAt || a.id.localeCompare(b.id))
    return meetings
  }

  async saveMeeting(rec: MeetingRecord): Promise<void> {
    assertMeetingRecord(rec)
    const filePath = this.#meetingPath(rec.projectKey, rec.id)
    const content = `${JSON.stringify(rec, null, 2)}\n`
    await this.#serialize(filePath, () => this.#atomicWrite(filePath, content))
  }

  async ensureMeetingDirs(
    projectKey: string,
    id: string,
  ): Promise<{ audioDir: string; framesDir: string; artifactsDir: string }> {
    const meetingDir = this.#meetingDir(projectKey, id)
    const audioDir = path.join(meetingDir, "audio")
    const framesDir = path.join(meetingDir, "frames")
    const artifactsDir = path.join(meetingDir, "artifacts")
    await this.#serialize(meetingDir, async () => {
      await this.#ensureDir(audioDir)
      await this.#ensureDir(framesDir)
      await this.#ensureDir(artifactsDir)
    })
    return { audioDir, framesDir, artifactsDir }
  }

  // -- daily register ---------------------------------------------------------

  /**
   * Append a meeting's daily markdown idempotently: the
   * `<!-- meeting:<id> -->` marker is written once, so re-running the same
   * meeting never duplicates its entry.
   */
  async appendDaily(projectKey: string, dateISO: string, meetingId: string, markdown: string): Promise<void> {
    const filePath = this.#dailyPath(projectKey, dateISO)
    assertSafeSegment(meetingId, "meeting id")
    if (typeof markdown !== "string") throw invalidInputError("Daily markdown must be a string.")
    const marker = `<!-- meeting:${meetingId} -->`
    await this.#serialize(filePath, async () => {
      const existing = await this.readDaily(projectKey, dateISO)
      if (existing.includes(marker)) return
      const body = markdown.endsWith("\n") || markdown.length === 0 ? markdown : `${markdown}\n`
      const block = `${marker}\n${body}`
      let next: string
      if (existing.length === 0) {
        next = block
      } else if (existing.endsWith("\n\n")) {
        next = `${existing}${block}`
      } else if (existing.endsWith("\n")) {
        next = `${existing}\n${block}`
      } else {
        next = `${existing}\n\n${block}`
      }
      await this.#atomicWrite(filePath, next)
    })
  }

  async readDaily(projectKey: string, dateISO: string): Promise<string> {
    const filePath = this.#dailyPath(projectKey, dateISO)
    const realRoot = await this.#existingRealRoot()
    if (!realRoot) return ""
    let stat
    try {
      stat = await fs.lstat(filePath)
    } catch (error) {
      if (isMissing(error)) return ""
      throw error
    }
    if (stat.isSymbolicLink() || !stat.isFile()) throw unsafePathError()
    const realFile = await fs.realpath(filePath)
    if (!isInside(realRoot, realFile)) throw unsafePathError()
    return fs.readFile(filePath, "utf8")
  }

  // -- artifacts --------------------------------------------------------------

  async writeArtifact(projectKey: string, meetingId: string, name: string, content: string): Promise<void> {
    // Basename only: assertSafeSegment rejects any path separator, so a name
    // is confined to the meeting's artifacts directory by construction (and
    // #resolveInside double-checks the lexical result).
    assertSafeSegment(name, "artifact name")
    if (typeof content !== "string") throw invalidInputError("Artifact content must be a string.")
    const filePath = this.#resolveInside(
      assertSafeSegment(projectKey, "project key"),
      "meetings",
      assertSafeSegment(meetingId, "meeting id"),
      "artifacts",
      name,
    )
    await this.#serialize(filePath, () => this.#atomicWrite(filePath, content))
  }

  // -- retention ----------------------------------------------------------------

  /**
   * Delete audio files older than `olderThanDays` (relative to `now`, default
   * `Date.now()`) across all projects. Only files directly inside each
   * meeting's `audio/` directory are considered — transcripts, artifacts and
   * frames are never touched. Returns the number of files deleted.
   */
  async pruneAudio(olderThanDays: number, now?: number): Promise<number> {
    if (!isFiniteNumber(olderThanDays) || olderThanDays < 0) {
      throw invalidInputError("Retention days must be a non-negative number.")
    }
    const nowMs = now ?? Date.now()
    if (!isFiniteNumber(nowMs)) throw invalidInputError("Invalid reference time for audio pruning.")
    const cutoff = nowMs - olderThanDays * 86_400_000
    const pruneKey = `${this.#root}::prune-audio`

    return this.#serialize(pruneKey, async () => {
      const realRoot = await this.#existingRealRoot()
      if (!realRoot) return 0

      let projectEntries
      try {
        projectEntries = await fs.readdir(this.#root, { withFileTypes: true })
      } catch {
        return 0
      }

      let deleted = 0
      for (const projectEntry of projectEntries) {
        if (projectEntry.isSymbolicLink() || !projectEntry.isDirectory()) continue
        try {
          assertSafeSegment(projectEntry.name, "project key")
        } catch {
          continue
        }
        const meetingsDir = this.#resolveInside(projectEntry.name, "meetings")
        let meetingEntries
        try {
          meetingEntries = await fs.readdir(meetingsDir, { withFileTypes: true })
        } catch {
          continue
        }
        for (const meetingEntry of meetingEntries) {
          if (meetingEntry.isSymbolicLink() || !meetingEntry.isDirectory()) continue
          try {
            assertSafeSegment(meetingEntry.name, "meeting id")
          } catch {
            continue
          }
          const audioDir = this.#resolveInside(projectEntry.name, "meetings", meetingEntry.name, "audio")
          let audioEntries
          try {
            audioEntries = await fs.readdir(audioDir, { withFileTypes: true })
          } catch {
            continue
          }
          for (const audioEntry of audioEntries) {
            if (audioEntry.isSymbolicLink() || !audioEntry.isFile()) continue
            const audioPath = path.join(audioDir, audioEntry.name)
            try {
              const realFile = await fs.realpath(audioPath)
              if (!isInside(realRoot, realFile)) continue
              const stat = await fs.lstat(audioPath)
              if (stat.isSymbolicLink() || !stat.isFile()) continue
              if (stat.mtimeMs < cutoff) {
                await fs.unlink(audioPath)
                deleted += 1
              }
            } catch {
              // A file that vanished or became unreadable mid-sweep is skipped;
              // pruning is best-effort per file and never touches other dirs.
            }
          }
        }
      }
      return deleted
    })
  }
}
