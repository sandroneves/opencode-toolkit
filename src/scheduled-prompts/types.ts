export type TaskStatus = "active" | "paused" | "done"
export type Schedule = { type: "once"; at: number | string } | { type: "interval"; minutes: number }
export type Destination = "target" | "task" | "new"
export type BusyPolicy = "queue" | "idle-only"

export interface PromptReference {
  promptId: string
  variables?: Record<string, string>
}

export interface RunRecord {
  at: number
  status: string
  reason: string
  responseID?: string
  sessionID?: string
  promptId?: string
  revision?: string
}

export interface ScheduledTask {
  id: string
  title: string
  /** Legacy embedded prompt text. Absent on tasks saved with a prompt reference. */
  prompt?: string
  promptRef?: PromptReference
  serverID: string
  targetSessionID: string
  destination: Destination
  busyPolicy: BusyPolicy
  schedule: Schedule
  status: TaskStatus
  nextDueAt: number
  tags?: string[]
  pauseReason?: string
  pauseProviderID?: string
  pausedAt?: number
  createdAt?: number
  taskSessionID?: string
  history: RunRecord[]
}

export type TaskInput = {
  title?: unknown
  prompt?: unknown
  promptRef?: unknown
  targetSessionID?: unknown
  serverID?: unknown
  schedule?: { type?: unknown; at?: unknown; minutes?: unknown } | null
  destination?: unknown
  busyPolicy?: unknown
  status?: unknown
  pauseReason?: unknown
  pauseProviderID?: unknown
  pausedAt?: unknown
  createdAt?: unknown
  nextDueAt?: unknown
  history?: unknown
  id?: unknown
  taskSessionID?: unknown
  tags?: unknown
}

export interface ActivitySnapshot {
  active?: boolean
  background?: unknown[]
  pending?: boolean
  activityVerified?: boolean
}

export interface TaskForExecution {
  id: string
  targetSessionID: string
  serverID: string
  prompt?: string
  promptRef?: PromptReference
  destination?: Destination
  busyPolicy?: "queue" | "idle-only"
  history?: RunRecord[]
}

/** Minimal saved-prompt record the dispatch resolver needs (subset of the library record). */
export interface ResolvedSavedPrompt {
  id: string
  body: string
  revision: string
}

export type PromptLookup = (
  promptId: string,
) => Promise<ResolvedSavedPrompt | null | undefined>

/** Read-only library summary exposed to the scheduled editor picker. */
export interface SavedPromptSummary {
  id: string
  title: string
  tags: string[]
  variables: string[]
  revision: string
}

export const PROMPT_PAUSE_REASONS = ["prompt-ref-missing", "prompt-variable-missing"] as const
export type PromptPauseReason = (typeof PROMPT_PAUSE_REASONS)[number]

export interface TaskRunDependencies {
  inspect: (sessionID: string) => Promise<ActivitySnapshot | null | undefined>
  validateTarget?: (sessionID: string) => Promise<boolean>
  lookupPrompt?: PromptLookup
  send: (
    task: TaskForExecution,
    message: string,
    options: { delivery: "queue" | "steer"; destination: Destination },
  ) => Promise<{ sessionID?: string } | undefined>
  persist: (task: TaskForExecution) => Promise<void>
}
