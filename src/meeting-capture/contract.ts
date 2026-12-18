import { Ipc } from "@opencode/plugin/gui/main"
import { Schema } from "effect"
import type { MeetingType } from "./types"

/**
 * Renderer <-> main IPC contract for meeting capture (Update 015, task 015-09).
 *
 * Mirrors `src/scheduled-prompts/contract.ts`: Effect `Ipc.define` with
 * schemas cast through method definitions, payloads are JSON metadata only.
 * Media bytes (audio, frames) never cross IPC — files live in the meeting
 * store and only paths/metadata travel here.
 */

export const CAPTURE_STATES = ["idle", "armed", "recording", "paused", "processing"] as const
export type CaptureStatus = (typeof CAPTURE_STATES)[number]

export const JOB_STATUSES = ["running", "done", "failed", "cancelled"] as const
export type CaptureJobStatus = (typeof JOB_STATUSES)[number]

export interface MeetingCaptureSettings {
  audioHelperPath: string
  sttHelperPath: string
  sttModel: string
  retentionDays: number
  promptRefs: Partial<Record<MeetingType, string>>
  armed: boolean
}

export const DEFAULT_RETENTION_DAYS = 7

export const DEFAULT_MEETING_CAPTURE_SETTINGS: MeetingCaptureSettings = {
  audioHelperPath: "",
  sttHelperPath: "",
  sttModel: "",
  retentionDays: DEFAULT_RETENTION_DAYS,
  promptRefs: {},
  armed: false,
}

const MEETING_TYPES: MeetingType[] = ["daily", "minutes", "process-detail"]

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function cleanString(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : ""
}

function cleanRetentionDays(value: unknown): number {
  const numeric = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN
  if (!Number.isFinite(numeric)) return DEFAULT_RETENTION_DAYS
  return Math.min(3650, Math.max(0, Math.round(numeric)))
}

function cleanPromptRefs(value: unknown): Partial<Record<MeetingType, string>> {
  const refs: Partial<Record<MeetingType, string>> = {}
  if (!isRecord(value)) return refs
  for (const type of MEETING_TYPES) {
    const ref = cleanString(value[type], 512)
    if (ref) refs[type] = ref
  }
  return refs
}

/**
 * Normalizes a persisted/legacy/partial settings record instead of throwing,
 * mirroring scheduled-task restore behavior (`scheduledTaskStorage`).
 * Unknown fields are dropped; missing fields fall back to defaults.
 */
export function normalizeMeetingCaptureSettings(input: unknown): MeetingCaptureSettings {
  if (!isRecord(input)) return { ...DEFAULT_MEETING_CAPTURE_SETTINGS, promptRefs: {} }
  return {
    audioHelperPath: cleanString(input.audioHelperPath, 4096),
    sttHelperPath: cleanString(input.sttHelperPath, 4096),
    sttModel: cleanString(input.sttModel, 256),
    retentionDays: cleanRetentionDays(input.retentionDays),
    promptRefs: cleanPromptRefs(input.promptRefs),
    armed: input.armed === true,
  }
}

export const MeetingCaptureSettingsSchema = Schema.Struct({
  audioHelperPath: Schema.String,
  sttHelperPath: Schema.String,
  sttModel: Schema.String,
  retentionDays: Schema.Number,
  promptRefs: Schema.Struct({
    daily: Schema.optional(Schema.String),
    minutes: Schema.optional(Schema.String),
    "process-detail": Schema.optional(Schema.String),
  }),
  armed: Schema.Boolean,
})

export const MeetingCaptureSettingsStorageSchema = Schema.Struct({
  settings: MeetingCaptureSettingsSchema,
})
// Alias mirroring `ScheduledTasksStorageSchema` naming for storage wiring.
export const MeetingCaptureStorageSchema = MeetingCaptureSettingsStorageSchema

const HelperHealthSchema = Schema.Struct({
  ok: Schema.Boolean,
  path: Schema.String,
  reason: Schema.optional(Schema.String),
  version: Schema.optional(Schema.String),
})

export const MeetingCaptureJobSchema = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals(["transcribe", "generate"]),
  status: Schema.Literals(JOB_STATUSES),
  projectKey: Schema.optional(Schema.String),
  meetingId: Schema.optional(Schema.String),
  progress: Schema.optional(Schema.Number),
  segmentCount: Schema.optional(Schema.Number),
  chunks: Schema.optional(Schema.Number),
  artifactPath: Schema.optional(Schema.String),
  reason: Schema.optional(Schema.String),
  startedAt: Schema.optional(Schema.Number),
  finishedAt: Schema.optional(Schema.Number),
})

export const MeetingCaptureStateSchema = Schema.Struct({
  // `state` is the supervisor state name; `status` duplicates it for
  // consumers that follow the scheduled-run `status` naming.
  state: Schema.Literals(CAPTURE_STATES),
  status: Schema.Literals(CAPTURE_STATES),
  armed: Schema.Boolean,
  meetingId: Schema.optional(Schema.String),
  projectKey: Schema.optional(Schema.String),
  updatedAt: Schema.optional(Schema.Number),
  reason: Schema.optional(Schema.String),
  job: Schema.optional(MeetingCaptureJobSchema),
  health: Schema.optional(Schema.Struct({
    audioHelper: HelperHealthSchema,
    sttHelper: HelperHealthSchema,
  })),
})

export const MeetingCaptureProjectPanelSchema = Schema.Struct({
  projectKey: Schema.String,
  project: Schema.optional(Schema.Unknown),
  meetings: Schema.Array(Schema.Unknown),
  dailyText: Schema.optional(Schema.String),
  dailyEntries: Schema.optional(Schema.Array(Schema.Unknown)),
  artifacts: Schema.optional(Schema.Array(Schema.Unknown)),
  reason: Schema.optional(Schema.String),
})

const ProjectMeetingInput = Schema.Struct({
  projectKey: Schema.String,
  meetingId: Schema.String,
})

const ConfirmSpeakersOutput = Schema.Struct({
  ok: Schema.Boolean,
  projectKey: Schema.String,
  meetingId: Schema.String,
  speakersConfirmed: Schema.optional(Schema.Boolean),
  reason: Schema.optional(Schema.String),
})

const CancelJobOutput = Schema.Struct({
  jobId: Schema.String,
  cancelled: Schema.Boolean,
})

export interface CaptureJobSnapshot {
  id: string
  kind: "transcribe" | "generate"
  status: CaptureJobStatus
  projectKey?: string
  meetingId?: string
  progress?: number
  segmentCount?: number
  chunks?: number
  artifactPath?: string
  reason?: string
  startedAt?: number
  finishedAt?: number
}

export interface MeetingCaptureApi {
  getState(): Promise<unknown>
  setArmed(input: { armed: boolean }): Promise<unknown>
  pauseToggle(): Promise<unknown>
  stop(): Promise<unknown>
  discard(): Promise<unknown>
  getSettings(): Promise<MeetingCaptureSettings>
  saveSettings(input: { settings: unknown }): Promise<MeetingCaptureSettings>
  listProjects(): Promise<unknown>
  saveProject(input: { project: unknown }): Promise<unknown>
  getProjectPanel(input: { projectKey: string }): Promise<unknown>
  confirmSpeakers(input: { projectKey: string; meetingId: string; corrections: unknown }): Promise<unknown>
  transcribe(input: { projectKey: string; meetingId: string }): Promise<CaptureJobSnapshot>
  generate(input: { projectKey: string; meetingId: string }): Promise<CaptureJobSnapshot>
  cancelJob(input: { jobId: string }): Promise<{ jobId: string; cancelled: boolean }>
}

export const MeetingCapture = Ipc.define({
  id: "opencode-toolkit.meeting-capture",
  methods: {
    getState: { output: MeetingCaptureStateSchema as any },
    setArmed: {
      input: Schema.Struct({ armed: Schema.Boolean }) as any,
      output: MeetingCaptureStateSchema as any,
    },
    pauseToggle: { output: MeetingCaptureStateSchema as any },
    stop: { output: MeetingCaptureStateSchema as any },
    discard: { output: MeetingCaptureStateSchema as any },
    getSettings: { output: MeetingCaptureSettingsSchema as any },
    saveSettings: {
      input: Schema.Struct({ settings: Schema.Unknown }) as any,
      output: MeetingCaptureSettingsSchema as any,
    },
    listProjects: {
      output: Schema.Struct({ projects: Schema.Array(Schema.Unknown) }) as any,
    },
    saveProject: {
      input: Schema.Struct({ project: Schema.Unknown }) as any,
      output: Schema.Struct({
        ok: Schema.Boolean,
        reason: Schema.optional(Schema.String),
      }) as any,
    },
    getProjectPanel: {
      input: Schema.Struct({ projectKey: Schema.String }) as any,
      output: MeetingCaptureProjectPanelSchema as any,
    },
    confirmSpeakers: {
      input: Schema.Struct({
        projectKey: Schema.String,
        meetingId: Schema.String,
        // Speaker-correction shape is owned by the attribution lane
        // (`applySpeakerCorrections`); any JSON correction payload passes.
        corrections: Schema.Unknown,
      }) as any,
      output: ConfirmSpeakersOutput as any,
    },
    transcribe: { input: ProjectMeetingInput as any, output: MeetingCaptureJobSchema as any },
    generate: { input: ProjectMeetingInput as any, output: MeetingCaptureJobSchema as any },
    cancelJob: {
      input: Schema.Struct({ jobId: Schema.String }) as any,
      output: CancelJobOutput as any,
    },
  },
  events: {
    state: MeetingCaptureStateSchema as any,
    job: MeetingCaptureJobSchema as any,
  },
})
