import { promises as fs } from "node:fs"
import { homedir } from "node:os"
import path from "node:path"
import {
  DEFAULT_MEETING_CAPTURE_SETTINGS,
  MeetingCapture,
  MeetingCaptureSettingsStorageSchema,
  normalizeMeetingCaptureSettings,
  type CaptureJobSnapshot,
  type MeetingCaptureSettings,
} from "./contract"
import { formatTimestamp, generateArtifact } from "./artifacts"
import {
  CaptureSupervisor,
  createExecRunner,
  killAllTracked,
  transcribeAudio,
  type HelperRunner,
} from "./pipeline"
import { applySpeakerCorrections, attributeSegments } from "./attribution"
import { parseDailyText } from "./daily-parse"
import { SEED_PROMPTS } from "./seeds"
import { MeetingStore } from "./store"
import type { MeetingType, TranscriptSegment } from "./types"

/**
 * GUI-main wiring for meeting capture (Update 015, tasks 015-09..015-11,
 * 015-13, 015-15). Thin by design: the supervisor state machine lives in
 * `pipeline.ts`, generation prompting in `artifacts.ts`, and the store in
 * `store.ts`; this module owns lifecycle/IPC registration, settings
 * storage, helper health, job bookkeeping, and the dispatch seam probe.
 *
 * Capability gates (spikes 015-02..015-07 still pending): no UIA watcher,
 * audio recorder, or frame sampler is started here — those helper routes
 * are spike-chosen. The supervisor is exposed over IPC and settings-armed;
 * a future watcher feeds it debounced `onCallSignal` values.
 */

const SETTINGS_KEY = "meeting-capture.settings.v1"
const HEALTH_TTL_MS = 60_000
const HEALTH_PROBE_TIMEOUT_MS = 5_000

type AnyFn = (...args: any[]) => Promise<any>

/**
 * Structural view of the parallel lane's `MeetingStore`. Only the method
 * names from the agreed API are pinned; argument/return shapes are passed
 * through defensively (concrete record shapes belong to `store.ts`/`types.ts`).
 */
interface MeetingStoreLike {
  listProjects: AnyFn
  getProject: AnyFn
  saveProject: AnyFn
  createMeeting: AnyFn
  getMeeting: AnyFn
  listMeetings: AnyFn
  saveMeeting: AnyFn
  ensureMeetingDirs: AnyFn
  appendDaily: AnyFn
  readDaily: AnyFn
  writeArtifact: AnyFn
  pruneAudio: AnyFn
}

interface HelperHealth {
  ok: boolean
  path: string
  reason?: string
  version?: string
}

interface JobRecord extends CaptureJobSnapshot {
  cancelled: boolean
}

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function todayIso(now: number): string {
  return new Date(now).toISOString().slice(0, 10)
}

/** Seeds lane template lookup, tolerant of keyed-record or list shapes. */
function seedTemplateFor(kind: string, promptRef?: string): string | undefined {
  const seeds = SEED_PROMPTS as unknown
  const fromEntry = (entry: unknown): string | undefined => {
    if (typeof entry === "string") return entry
    if (!isRecord(entry)) return undefined
    const text = entry.template ?? entry.body ?? entry.prompt ?? entry.text
    return typeof text === "string" && text ? text : undefined
  }
  if (Array.isArray(seeds)) {
    const byRef = promptRef
      ? seeds.find((entry) => isRecord(entry) && (entry.id === promptRef || entry.promptId === promptRef))
      : undefined
    const entry = byRef ?? seeds.find((candidate) =>
      isRecord(candidate) &&
      (candidate.type === kind || candidate.kind === kind || candidate.meetingType === kind || candidate.id === kind))
    return fromEntry(entry)
  }
  if (isRecord(seeds)) {
    if (promptRef) {
      for (const entry of Object.values(seeds)) {
        if (isRecord(entry) && (entry.id === promptRef || entry.promptId === promptRef)) {
          const text = fromEntry(entry)
          if (text) return text
        }
      }
    }
    return fromEntry(seeds[kind]) ?? fromEntry(seeds[promptRef ?? ""])
  }
  return undefined
}

function meetingSegments(meeting: Record<string, any>): TranscriptSegment[] {
  const candidates = [meeting.segments, meeting.transcriptSegments, meeting.transcript]
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate as TranscriptSegment[]
  }
  return []
}

function speakersConfirmed(meeting: Record<string, any>): boolean {
  return meeting.speakersConfirmed === true ||
    meeting.speakerConfirmed === true ||
    meeting.attributionConfirmed === true ||
    meeting.attribution?.confirmed === true ||
    meeting.speakers?.confirmed === true
}

function pickAudio(meeting: Record<string, any>): { path: string; mic: boolean } | undefined {
  const audio = isRecord(meeting.audio) ? meeting.audio : undefined
  const systemCandidates = [
    meeting.systemAudioPath,
    meeting.audioPathSystem,
    audio?.systemPath,
    audio?.systemAudioPath,
    meeting.audioPath,
    audio?.path,
    audio?.file,
  ]
  for (const candidate of systemCandidates) {
    if (typeof candidate === "string" && candidate.trim()) return { path: candidate, mic: false }
  }
  const micCandidates = [
    meeting.micAudioPath,
    meeting.microphoneAudioPath,
    meeting.microphonePath,
    audio?.micPath,
    audio?.microphonePath,
    audio?.micAudioPath,
  ]
  for (const candidate of micCandidates) {
    if (typeof candidate === "string" && candidate.trim()) return { path: candidate, mic: true }
  }
  return undefined
}

/**
 * Attribution lane corrections are a `Record<provisionalLabel, confirmedName>`;
 * accept that map directly or an array of `{from,to}`/`{speaker,name}` items
 * from the panel, and pass anything else through untouched (no-op lane-side).
 */
function normalizeCorrections(corrections: unknown): Record<string, string> {
  if (isRecord(corrections)) {
    const map: Record<string, string> = {}
    for (const [from, to] of Object.entries(corrections)) {
      if (typeof to === "string" && to.trim()) map[from] = to
    }
    return map
  }
  if (Array.isArray(corrections)) {
    const map: Record<string, string> = {}
    for (const item of corrections) {
      if (!isRecord(item)) continue
      const from = item.from ?? item.speaker ?? item.cluster ?? item.label
      const to = item.to ?? item.name ?? item.confirmedName ?? item.speakerName
      if (typeof from === "string" && from && typeof to === "string" && to.trim()) map[from] = to
    }
    return map
  }
  return {}
}

function meetingKind(meeting: Record<string, any>): string {
  const raw = meeting.type ?? meeting.kind ?? meeting.meetingType
  return raw === "daily" || raw === "minutes" || raw === "process-detail" ? raw : "minutes"
}

/** Strips transcript/audio payloads before a meeting record crosses IPC. */
function panelMeeting(meeting: unknown): unknown {
  if (!isRecord(meeting)) return meeting
  const { segments, transcript, transcriptSegments, audio, ...metadata } = meeting
  const segmentCount = [segments, transcriptSegments, transcript].find(Array.isArray)?.length
  return {
    ...metadata,
    ...(typeof segmentCount === "number" ? { segmentCount } : {}),
  }
}

function extractDispatchedText(result: unknown): string | undefined {
  if (typeof result === "string" && result.trim()) return result
  if (!isRecord(result)) return undefined
  for (const field of ["text", "content", "output", "response", "result"]) {
    if (typeof result[field] === "string" && result[field].trim()) return result[field]
  }
  if (typeof result.message === "string" && result.message.trim()) return result.message
  if (isRecord(result.message) && typeof result.message.content === "string") return result.message.content
  if (Array.isArray(result.parts)) {
    const text = result.parts
      .map((part) => (isRecord(part) && typeof part.text === "string" ? part.text : ""))
      .join("")
    if (text.trim()) return text
  }
  if (Array.isArray(result.content)) {
    const text = result.content
      .map((part) => (isRecord(part) && typeof part.text === "string" ? part.text : ""))
      .join("")
    if (text.trim()) return text
  }
  return undefined
}

const NOT_WIRED =
  "meeting artifact generation dispatch is not wired: MainContext exposes no synchronous session dispatch seam and meeting-capture settings carry no target session (serverID/targetSessionID) for the scheduled-prompts session.prompt path"

export function registerMeetingCaptureMain(ctx: any): void {
  let disposed = false
  let ipcProvider: any
  let store: MeetingStoreLike | undefined
  let storeRoot = ""
  let activeContext: { projectKey: string; meetingId: string } | undefined
  let jobCounter = 0
  const jobs = new Map<string, JobRecord>()
  let latestJobId: string | undefined
  const timers: ReturnType<typeof setInterval>[] = []

  const log = (level: "info" | "warn" | "error", message: string, data?: Record<string, unknown>) => {
    try {
      ctx.log?.write(level, message, data)
    } catch {
      // Logging must never break capture wiring.
    }
  }

  // --- settings storage (mirror scheduledTaskStorage via ctx.storage.store) ---
  const settingsStore = (() => {
    try {
      if (typeof ctx.storage?.store === "function") {
        const persisted = ctx.storage.store(SETTINGS_KEY, {
          schema: MeetingCaptureSettingsStorageSchema,
          initial: { settings: { ...DEFAULT_MEETING_CAPTURE_SETTINGS } },
        })
        return {
          read: () => persisted.value as { settings?: unknown },
          write: (settings: MeetingCaptureSettings) => persisted.set({ settings }),
        }
      }
    } catch (error) {
      log("warn", "meeting-capture settings storage unavailable; using memory fallback", { error: errorMessage(error) })
    }
    let memory: { settings: MeetingCaptureSettings } = {
      settings: { ...DEFAULT_MEETING_CAPTURE_SETTINGS },
    }
    return {
      read: () => memory,
      write: (settings: MeetingCaptureSettings) => { memory = { settings } },
    }
  })()

  let settings: MeetingCaptureSettings = normalizeMeetingCaptureSettings(settingsStore.read()?.settings)
  const rawSettingsExtra = (): Record<string, any> => {
    const raw = settingsStore.read()?.settings
    return isRecord(raw) ? raw : {}
  }

  const persistSettings = (next: MeetingCaptureSettings): MeetingCaptureSettings => {
    settings = next
    try {
      settingsStore.write(next)
    } catch (error) {
      log("warn", "meeting-capture settings persist failed; keeping in-memory value", { error: errorMessage(error) })
    }
    return settings
  }

  const runner: HelperRunner = createExecRunner()
  const supervisor = new CaptureSupervisor({
    now: () => Date.now(),
    // No watcher feeds signals yet (spike 015-02 gated); when one lands it
    // calls onCallSignal with debounced values and this confirm is its hook.
    confirmCall: async () => true,
  })

  // --- helper health (fs exists + short --version probe, never throws) ---
  const probeHelper = async (helperPath: string): Promise<HelperHealth> => {
    const clean = helperPath.trim()
    if (!clean) return { ok: false, path: "", reason: "not configured" }
    try {
      const stat = await fs.stat(clean)
      if (!stat.isFile()) return { ok: false, path: clean, reason: "helper path is not a file" }
    } catch {
      return { ok: false, path: clean, reason: "helper file not found" }
    }
    try {
      const result = await runner.run(clean, ["--version"], { timeoutMs: HEALTH_PROBE_TIMEOUT_MS })
      if (result.exitCode !== 0) {
        return {
          ok: false,
          path: clean,
          reason: result.stderr.trim().slice(0, 300) || `helper exited with code ${result.exitCode}`,
        }
      }
      const version = result.stdout.trim().split(/\r?\n/)[0]?.slice(0, 200)
      return { ok: true, path: clean, ...(version ? { version } : {}) }
    } catch (error) {
      return { ok: false, path: clean, reason: errorMessage(error) }
    }
  }

  let healthCache: { at: number; value: { audioHelper: HelperHealth; sttHelper: HelperHealth } } | undefined
  let healthInFlight: Promise<void> | undefined
  const refreshHealth = (): Promise<void> => {
    if (healthInFlight) return healthInFlight
    healthInFlight = (async () => {
      try {
        const [audioHelper, sttHelper] = await Promise.all([
          probeHelper(settings.audioHelperPath),
          probeHelper(settings.sttHelperPath),
        ])
        if (!disposed) healthCache = { at: Date.now(), value: { audioHelper, sttHelper } }
      } catch (error) {
        log("warn", "meeting-capture helper health probe failed", { error: errorMessage(error) })
      } finally {
        healthInFlight = undefined
      }
    })()
    return healthInFlight
  }
  const currentHealth = () => {
    if (healthCache && Date.now() - healthCache.at < HEALTH_TTL_MS) return healthCache.value
    void refreshHealth()
    return healthCache?.value ?? {
      audioHelper: { ok: false, path: settings.audioHelperPath, reason: "health check pending" },
      sttHelper: { ok: false, path: settings.sttHelperPath, reason: "health check pending" },
    }
  }

  // --- store root: electron userData shim (reusable-prompts main pattern) ---
  const resolveRoot = async (): Promise<string> => {
    const probes: unknown[] = [
      ctx.userData,
      ctx.app?.userData,
      typeof ctx.app?.getPath === "function" ? safeGetPath(ctx) : undefined,
    ]
    for (const probe of probes) {
      if (typeof probe === "string" && probe && path.isAbsolute(probe)) {
        return path.join(probe, "opencode-toolkit", "meetings")
      }
    }
    try {
      const electron = (await import("electron")) as unknown as {
        app?: { getPath?: (name: string) => unknown }
      }
      const userData = electron.app?.getPath?.("userData")
      if (typeof userData === "string" && userData && path.isAbsolute(userData)) {
        return path.join(userData, "opencode-toolkit", "meetings")
      }
    } catch {
      // Not running under Electron (tests/headless): fall through.
    }
    const extra = rawSettingsExtra()
    const configuredRoot = extra.root ?? extra.storageRoot ?? extra.meetingsRoot
    if (typeof configuredRoot === "string" && configuredRoot && path.isAbsolute(configuredRoot)) {
      // Settings-provided fallback root seam for non-Desktop runtimes.
      return configuredRoot
    }
    return path.join(homedir(), ".opencode-toolkit", "meetings")
  }

  function safeGetPath(target: any): string | undefined {
    try {
      const value = target.app.getPath("userData")
      return typeof value === "string" ? value : undefined
    } catch {
      return undefined
    }
  }

  const ready: Promise<void> = (async () => {
    const root = await resolveRoot()
    storeRoot = root
    store = new MeetingStore(root) as unknown as MeetingStoreLike
    if (settings.armed) supervisor.arm()
    void refreshHealth()
    if (disposed) await killAllTracked().catch(() => {})
  })()

  const requireStore = async (): Promise<MeetingStoreLike> => {
    await ready
    if (!store) throw new Error("meeting store unavailable")
    return store
  }

  /**
   * Fallback when the record carries no audio path fields (MeetingRecord is
   * metadata-only): probe the conventional capture filenames under the
   * meeting's `audio/` directory (`ensureMeetingDirs` layout).
   */
  const resolveAudioPath = async (
    projectKey: string,
    meetingId: string,
  ): Promise<{ path: string; mic: boolean } | undefined> => {
    if (!storeRoot) return undefined
    const audioDir = path.join(storeRoot, projectKey, "meetings", meetingId, "audio")
    const candidates: Array<{ name: string; mic: boolean }> = [
      { name: "system.wav", mic: false },
      { name: "system-audio.wav", mic: false },
      { name: "loopback.wav", mic: false },
      { name: "mic.wav", mic: true },
      { name: "microphone.wav", mic: true },
    ]
    for (const candidate of candidates) {
      const fullPath = path.join(audioDir, candidate.name)
      try {
        const stat = await fs.stat(fullPath)
        if (stat.isFile()) return { path: fullPath, mic: candidate.mic }
      } catch {
        // Try the next conventional name.
      }
    }
    return undefined
  }

  // --- state/job snapshots + events ---
  const jobSnapshot = (job: JobRecord): CaptureJobSnapshot => {
    const { cancelled: _cancelled, ...snapshot } = job
    return snapshot
  }
  const latestJob = (): CaptureJobSnapshot | undefined => {
    const job = latestJobId ? jobs.get(latestJobId) : undefined
    return job ? jobSnapshot(job) : undefined
  }

  const emit = (channel: string, payload: unknown) => {
    try {
      ipcProvider?.emit?.(channel, payload)
    } catch {
      // Event push is best-effort; IPC method replies carry the same data.
    }
  }

  const stateSnapshot = () => {
    const state = supervisor.getState()
    const job = latestJob()
    return {
      state: state.state,
      status: state.status,
      armed: settings.armed,
      ...(state.meetingId ?? activeContext?.meetingId
        ? { meetingId: state.meetingId ?? activeContext?.meetingId }
        : {}),
      ...(activeContext ? { projectKey: activeContext.projectKey } : {}),
      updatedAt: state.updatedAt,
      ...(state.reason ? { reason: state.reason } : {}),
      ...(job ? { job } : {}),
      health: currentHealth(),
    }
  }

  const emitState = () => emit("state", stateSnapshot())

  const createJob = (kind: "transcribe" | "generate", projectKey: string, meetingId: string): JobRecord => {
    const job: JobRecord = {
      id: `job-${Date.now()}-${++jobCounter}`,
      kind,
      status: "running",
      projectKey,
      meetingId,
      progress: 0,
      startedAt: Date.now(),
      cancelled: false,
    }
    jobs.set(job.id, job)
    latestJobId = job.id
    if (jobs.size > 20) {
      for (const id of jobs.keys()) {
        if (jobs.size <= 20) break
        if (id !== job.id) jobs.delete(id)
      }
    }
    emit("job", jobSnapshot(job))
    emitState()
    return job
  }

  const finishJob = (job: JobRecord, patch: Partial<CaptureJobSnapshot>) => {
    Object.assign(job, patch, { finishedAt: Date.now() })
    emit("job", jobSnapshot(job))
    emitState()
  }

  const settleSupervisor = () => {
    if (supervisor.getState().state === "processing") {
      supervisor.finishProcessing()
      if (settings.armed) supervisor.arm()
    }
  }

  const applyArmed = () => {
    const status = supervisor.getState().state
    if (settings.armed) {
      if (status === "idle") supervisor.arm()
    } else if (status === "armed") {
      supervisor.disarm()
    } else if (status === "recording" || status === "paused") {
      supervisor.stop()
    }
  }

  const saveSettingsImpl = (raw: unknown): MeetingCaptureSettings => {
    const rawRecord = isRecord(raw) ? raw : {}
    const normalized = normalizeMeetingCaptureSettings({ ...settings, ...rawRecord })
    persistSettings(normalized)
    applyArmed()
    void refreshHealth()
    // Retention hook (task 015-13): best-effort; store signature is owned by
    // the store lane, so failures never fail the settings save.
    if (store) {
      void Promise.resolve()
        .then(() => store!.pruneAudio(normalized.retentionDays))
        .catch(() => {})
    }
    emitState()
    return normalized
  }

  // --- dispatch seam -------------------------------------------------------
  // The pinned MainContext has no `client` (that is the renderer GuiContext)
  // and scheduled dispatch goes through a server endpoint + explicit target
  // session (`scheduledPromptsMain`), queued rather than synchronous. So:
  // use a synchronous ctx seam if a host provides one; otherwise use the
  // scheduled endpoint seam only when settings carry an explicit target
  // session, and only accept its result when it actually returns text.
  // With neither, generation fails with the clear NOT_WIRED reason instead
  // of prompting an arbitrary session with a transcript.
  const dispatchPrompt = async (text: string): Promise<string> => {
    const directCandidates: Array<unknown> = [
      ctx.dispatch,
      ctx.generate,
      ctx.client?.dispatch,
      ctx.client?.session?.generate,
    ]
    for (const candidate of directCandidates) {
      if (typeof candidate === "function") {
        const result = await (candidate as (input: string) => Promise<unknown>)(text)
        const extracted = extractDispatchedText(result)
        if (extracted !== undefined) return extracted
        throw new Error(`${NOT_WIRED} (a dispatch seam returned no generated text)`)
      }
    }

    const extra = rawSettingsExtra()
    const serverID = typeof extra.serverID === "string" ? extra.serverID : undefined
    const sessionID = typeof extra.targetSessionID === "string"
      ? extra.targetSessionID
      : typeof extra.sessionID === "string"
        ? extra.sessionID
        : undefined
    if (serverID && sessionID) {
      const promptViaClient = async (client: any): Promise<string> => {
        if (typeof client?.session?.prompt !== "function") throw new Error(NOT_WIRED)
        const result = await client.session.prompt({ sessionID, text, delivery: "steer" })
        const extracted = extractDispatchedText(result)
        if (extracted !== undefined) return extracted
        throw new Error(
          `${NOT_WIRED} (session.prompt accepted the prompt but returned no generated text; scheduled dispatch is queued and has no synchronous completion seam here)`,
        )
      }
      if (typeof ctx.client?.session?.prompt === "function") return promptViaClient(ctx.client)
      const endpoint = ctx.serverEndpoints?.get?.(serverID)
      if (endpoint) {
        const { makeServerClient } = await import("../scheduled-prompts/client")
        return promptViaClient(makeServerClient(endpoint.url, endpoint.headers))
      }
    }
    throw new Error(NOT_WIRED)
  }

  // --- job runners ---------------------------------------------------------
  const runTranscribe = async (job: JobRecord, projectKey: string, meetingId: string): Promise<CaptureJobSnapshot> => {
    activeContext = { projectKey, meetingId }
    try {
      if (disposed) throw new Error("meeting capture is disposed")
      const meetingStore = await requireStore()
      const meeting = (await meetingStore.getMeeting(projectKey, meetingId)) as Record<string, any> | undefined
      if (!meeting) throw new Error(`meeting not found: ${projectKey}/${meetingId}`)
      const audio = pickAudio(meeting) ?? (await resolveAudioPath(projectKey, meetingId))
      if (!audio) {
        throw new Error(
          "no recorded audio path on the meeting record (capture helpers are spike-gated: tasks 015-04/015-11)",
        )
      }
      if (!settings.sttHelperPath.trim()) throw new Error("STT helper path is not configured in settings")
      if (!settings.sttModel.trim()) throw new Error("STT model is not configured in settings")
      if (job.cancelled) throw new Error("cancelled")

      let segments = await transcribeAudio(
        { audioPath: audio.path, helperPath: settings.sttHelperPath, model: settings.sttModel },
        runner,
      )
      if (audio.mic) {
        const owner = typeof meeting.ownerName === "string" ? meeting.ownerName : "Local user"
        segments = segments.map((segment) => ({
          ...(segment as unknown as Record<string, unknown>),
          source: "stt-mic",
          speaker: owner,
        }) as unknown as TranscriptSegment)
      }

      let attributed = segments
      try {
        const events = meeting.attributionEvents ?? meeting.speakerEvents ?? meeting.uiEvents ?? []
        const confirmedSpeakers = speakersConfirmed(meeting) && Array.isArray(meeting.participants)
          ? meeting.participants.filter((p: unknown) => typeof p === "string")
          : []
        attributed = (await attributeSegments(
          segments as never,
          events as never,
          { confirmedSpeakers },
        )) as TranscriptSegment[]
      } catch {
        attributed = segments
      }

      const updated: Record<string, any> = {
        ...meeting,
        segments: attributed,
        speakersConfirmed: speakersConfirmed(meeting),
        status: speakersConfirmed(meeting) ? "confirmed" : "draft",
        updatedAt: Date.now(),
      }
      try {
        await meetingStore.writeArtifact(projectKey, meetingId, "transcript.segments.json", JSON.stringify(attributed, null, 2))
      } catch (error) {
        log("warn", "meeting transcript artifact write failed; saving record only", { error: errorMessage(error) })
      }
      await meetingStore.saveMeeting(updated)
      if (job.cancelled) {
        finishJob(job, { status: "cancelled", reason: "cancelled" })
      } else {
        finishJob(job, { status: "done", progress: 1, segmentCount: attributed.length })
      }
    } catch (error) {
      finishJob(job, {
        status: job.cancelled ? "cancelled" : "failed",
        reason: job.cancelled ? "cancelled" : errorMessage(error),
      })
    } finally {
      settleSupervisor()
      emitState()
    }
    return jobSnapshot(job)
  }

  const runGenerate = async (job: JobRecord, projectKey: string, meetingId: string): Promise<CaptureJobSnapshot> => {
    activeContext = { projectKey, meetingId }
    try {
      if (disposed) throw new Error("meeting capture is disposed")
      const meetingStore = await requireStore()
      const meeting = (await meetingStore.getMeeting(projectKey, meetingId)) as Record<string, any> | undefined
      if (!meeting) throw new Error(`meeting not found: ${projectKey}/${meetingId}`)
      const segments = meetingSegments(meeting)
      if (segments.length === 0) throw new Error("no transcript segments; transcribe the meeting first")
      const kind = meetingKind(meeting) as MeetingType
      const promptRef = settings.promptRefs[kind]
      const template = seedTemplateFor(kind, promptRef)
      if (!template) {
        throw new Error(
          promptRef
            ? `saved prompt ${promptRef} could not be resolved to template text (prompt-library resolver not wired)`
            : `no prompt template configured for meeting type ${kind}`,
        )
      }

      let projectName = ""
      try {
        const project = await meetingStore.getProject(projectKey)
        if (isRecord(project)) {
          projectName = String(project.client ?? project.name ?? project.title ?? "")
        }
      } catch {
        projectName = ""
      }
      const participants = Array.isArray(meeting.participants)
        ? meeting.participants
            .map((p: unknown) => (isRecord(p) ? String(p.name ?? p.id ?? "") : String(p ?? "")))
            .filter(Boolean)
            .join(", ")
        : ""
      const dateRaw = typeof meeting.date === "string"
        ? meeting.date.slice(0, 10)
        : typeof meeting.startedAt === "number"
          ? todayIso(meeting.startedAt)
          : todayIso(Date.now())
      const prints = Array.isArray(meeting.keyframes)
        ? meeting.keyframes
            .map((frame: any) => {
              if (!frame || typeof frame !== "object") return ""
              const at = typeof frame.at === "number" ? `[${formatTimestamp(frame.at)}] ` : ""
              const file = typeof frame.file === "string" ? frame.file : ""
              return file ? `- ${at}${file}` : ""
            })
            .filter(Boolean)
            .join("\n")
        : ""
      const title = String(meeting.title ?? meeting.name ?? meetingId)
      const vars: Record<string, string> = {
        projectKey,
        meetingId,
        project: projectName,
        client: projectName,
        title,
        date: dateRaw,
        type: kind,
        kind,
        participants,
        // Seed templates (seeds lane) use Portuguese variable names.
        cliente: projectName,
        projeto: projectName,
        data: dateRaw,
        titulo: title,
        participantes: participants,
        prints,
        // Cleared on purpose: buildChunkPrompt appends the chunk transcript
        // itself, so the full transcript never re-enters every chunk prompt.
        transcricao: "",
      }

      const result = await generateArtifact(
        { template, vars, segments, speakersConfirmed: speakersConfirmed(meeting), kind: kind as "minutes" | "process-detail" | "daily" },
        dispatchPrompt,
      )
      const filename = `${kind}.md`
      let artifactWritten = true
      try {
        await meetingStore.writeArtifact(projectKey, meetingId, filename, result.content)
      } catch (error) {
        artifactWritten = false
        log("warn", "meeting artifact write failed; embedding content in the meeting record", { error: errorMessage(error) })
      }
      if (kind === "daily") {
        // Idempotent per meeting (store marker) — re-generation never duplicates.
        try {
          await meetingStore.appendDaily(projectKey, dateRaw, meetingId, result.content)
        } catch (error) {
          log("warn", "daily register append failed; artifact file still written", { error: errorMessage(error) })
        }
      }
      const existingArtifacts = Array.isArray(meeting.artifacts) ? meeting.artifacts : []
      const updated: Record<string, any> = {
        ...meeting,
        status: result.status === "ready" ? "confirmed" : "draft",
        artifacts: [
          ...existingArtifacts,
          {
            kind,
            path: filename,
            status: result.status,
            chunks: result.chunks,
            promptRef: promptRef ?? null,
            generatedAt: Date.now(),
            ...(artifactWritten ? {} : { content: result.content }),
          },
        ],
        updatedAt: Date.now(),
      }
      await meetingStore.saveMeeting(updated)
      finishJob(job, {
        status: job.cancelled ? "cancelled" : "done",
        progress: 1,
        chunks: result.chunks,
        artifactPath: filename,
        ...(job.cancelled ? { reason: "cancelled" } : {}),
      })
    } catch (error) {
      finishJob(job, {
        status: job.cancelled ? "cancelled" : "failed",
        reason: job.cancelled ? "cancelled" : errorMessage(error),
      })
    } finally {
      settleSupervisor()
      emitState()
    }
    return jobSnapshot(job)
  }

  const impl = {
    getState: async () => stateSnapshot(),
    setArmed: async ({ armed }: { armed: boolean }) => {
      saveSettingsImpl({ armed: armed === true })
      return stateSnapshot()
    },
    pauseToggle: async () => {
      supervisor.pauseToggle()
      emitState()
      return stateSnapshot()
    },
    stop: async () => {
      supervisor.stop()
      emitState()
      return stateSnapshot()
    },
    discard: async () => {
      supervisor.discard()
      activeContext = undefined
      emitState()
      return stateSnapshot()
    },
    getSettings: async () => ({ ...settings, promptRefs: { ...settings.promptRefs } }),
    saveSettings: async (input: { settings: unknown }) => saveSettingsImpl(input?.settings),
    listProjects: async () => {
      try {
        const meetingStore = await requireStore()
        const projects = await meetingStore.listProjects()
        return { projects: Array.isArray(projects) ? projects : [] }
      } catch {
        return { projects: [] }
      }
    },
    saveProject: async (input: { project: unknown }) => {
      try {
        const project = input?.project as Record<string, any> | undefined
        if (!project || typeof project.key !== "string" || !project.key.trim()) {
          return { ok: false, reason: "project key is required" }
        }
        const meetingStore = await requireStore()
        await meetingStore.saveProject({
          key: project.key,
          title: typeof project.title === "string" ? project.title : project.key,
          client: typeof project.client === "string" ? project.client : "",
          context: typeof project.context === "string" ? project.context : "",
          createdAt: typeof project.createdAt === "number" ? project.createdAt : Date.now(),
        })
        return { ok: true }
      } catch (error) {
        return { ok: false, reason: errorMessage(error) }
      }
    },
    getProjectPanel: async ({ projectKey }: { projectKey: string }) => {
      try {
        const meetingStore = await requireStore()
        const [project, meetings, dailyText] = await Promise.all([
          Promise.resolve().then(() => meetingStore.getProject(projectKey)).catch(() => undefined),
          Promise.resolve().then(() => meetingStore.listMeetings(projectKey)).catch(() => []),
          Promise.resolve()
            .then(() => meetingStore.readDaily(projectKey, todayIso(Date.now())))
            .catch(() => undefined),
        ])
        return {
          projectKey,
          ...(project !== undefined ? { project } : {}),
          meetings: (Array.isArray(meetings) ? meetings : []).map(panelMeeting),
          ...(typeof dailyText === "string"
            ? { dailyText, dailyEntries: parseDailyText(dailyText) }
            : {}),
        }
      } catch (error) {
        return { projectKey, meetings: [], reason: errorMessage(error) }
      }
    },
    confirmSpeakers: async ({ projectKey, meetingId, corrections }: {
      projectKey: string
      meetingId: string
      corrections: unknown
    }) => {
      try {
        const meetingStore = await requireStore()
        const meeting = (await meetingStore.getMeeting(projectKey, meetingId)) as Record<string, any> | undefined
        if (!meeting) return { ok: false, projectKey, meetingId, reason: "meeting not found" }
        const corrected = (await applySpeakerCorrections(
          meetingSegments(meeting) as never,
          normalizeCorrections(corrections) as never,
        )) as TranscriptSegment[]
        const updated: Record<string, any> = {
          ...meeting,
          segments: corrected,
          speakersConfirmed: true,
          status: "confirmed",
          updatedAt: Date.now(),
        }
        try {
          await meetingStore.writeArtifact(projectKey, meetingId, "transcript.segments.json", JSON.stringify(corrected, null, 2))
        } catch {
          // Record save below is authoritative; artifact copy is a convenience.
        }
        await meetingStore.saveMeeting(updated)
        activeContext = { projectKey, meetingId }
        emitState()
        return { ok: true, projectKey, meetingId, speakersConfirmed: true }
      } catch (error) {
        return { ok: false, projectKey, meetingId, reason: errorMessage(error) }
      }
    },
    // Fire-and-forget cancellable jobs (storage-backup pattern): start
    // returns the running snapshot; progress/completion publish via the
    // `job`/`state` events and `getState().job` polling.
    transcribe: async ({ projectKey, meetingId }: { projectKey: string; meetingId: string }) => {
      const job = createJob("transcribe", projectKey, meetingId)
      void runTranscribe(job, projectKey, meetingId).catch(() => {})
      return jobSnapshot(job)
    },
    generate: async ({ projectKey, meetingId }: { projectKey: string; meetingId: string }) => {
      const job = createJob("generate", projectKey, meetingId)
      void runGenerate(job, projectKey, meetingId).catch(() => {})
      return jobSnapshot(job)
    },
    cancelJob: async ({ jobId }: { jobId: string }) => {
      const job = jobs.get(jobId)
      if (!job || job.status !== "running") return { jobId, cancelled: false }
      job.cancelled = true
      // Kills the tracked helper child registered by the exec runner.
      await killAllTracked().catch(() => {})
      if (job.status === "running") finishJob(job, { status: "cancelled", reason: "cancelled" })
      settleSupervisor()
      emitState()
      return { jobId, cancelled: true }
    },
  }

  try {
    ipcProvider = ctx.provide?.(MeetingCapture, impl)
  } catch (error) {
    log("error", "meeting-capture IPC registration failed", { error: errorMessage(error) })
  }

  const cleanup = () => {
    if (disposed) return
    disposed = true
    for (const timer of timers) clearInterval(timer)
    timers.length = 0
    try {
      ipcProvider?.dispose?.()
    } catch {
      // Provider withdrawal is host-managed on plugin teardown.
    }
    void killAllTracked().catch(() => {})
  }
  try {
    ctx.onCleanup?.(cleanup)
  } catch {
    // Hosts without onCleanup still get the provider withdrawal above.
  }

  const healthTimer = setInterval(() => { void refreshHealth() }, HEALTH_TTL_MS)
  ;(healthTimer as unknown as { unref?: () => void }).unref?.()
  timers.push(healthTimer)
}
