export type TaskStatus = "active" | "paused" | "done"
export type Schedule = { type: "once"; at: number | string } | { type: "interval"; minutes: number }
export type Destination = "target" | "task" | "new"
export type BusyPolicy = "queue" | "idle-only"

export interface RunRecord {
  at: number
  status: string
  reason: string
  responseID?: string
  sessionID?: string
}

export interface ScheduledTask {
  id: string
  title: string
  prompt: string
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
  prompt: string
  destination?: Destination
  busyPolicy?: "queue" | "idle-only"
  history?: RunRecord[]
}

export interface TaskRunDependencies {
  inspect: (sessionID: string) => Promise<ActivitySnapshot | null | undefined>
  validateTarget?: (sessionID: string) => Promise<boolean>
  send: (
    task: TaskForExecution,
    message: string,
    options: { delivery: "queue" | "steer"; destination: Destination },
  ) => Promise<{ sessionID?: string } | undefined>
  persist: (task: TaskForExecution) => Promise<void>
}
