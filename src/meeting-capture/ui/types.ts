/**
 * View models for the meeting-capture presentational components.
 *
 * These types are the boundary between the orchestrator-owned IPC/wiring
 * layer and the pure UI in `settings.tsx` / `panel.tsx`: the components
 * render only what they receive through props and report user intent
 * through callbacks. No store, IPC, or Solid store imports belong here.
 */

export interface CaptureSettingsView {
  armed: boolean
  state: "idle" | "armed" | "recording" | "processing"
  helperPaths: { audio: string; stt: string }
  sttModel: string
  retentionDays: number
  providerNotice: string
  promptRefs: { daily: string; minutes: string; processDetail: string }
}

export interface HelperHealthView {
  name: string
  path: string
  ok: boolean
  reason?: string
}

export interface SettingsProps {
  settings: CaptureSettingsView
  helpers: HelperHealthView[]
  savedPrompts: { id: string; title: string }[]
  onToggleArmed: () => void
  onPauseToggle: () => void
  onStop: () => void
  onDiscard: () => void
  onSave: (next: CaptureSettingsView) => void
  loading?: boolean
  error?: string
}

export interface PersonDayView {
  person: string
  done: string[]
  inProgress: string[]
  attention: string[]
  todo: string[]
}

export interface OpenCommitmentView {
  person: string
  item: string
  daysOpen: number
}

export interface TimelineItemView {
  id: string
  at: number
  title: string
  typeLabel: string
  confirmed: boolean
}

export interface PanelProps {
  projectTitle: string
  client: string
  context: string
  today: PersonDayView[]
  openCommitments: OpenCommitmentView[]
  timeline: TimelineItemView[]
  provisionalCount: number
  loading?: boolean
  error?: string
  stale?: boolean
  onConfirmSpeakers: () => void
  onOpenMeeting: (id: string) => void
  onSaveContext: (context: string) => void
}
