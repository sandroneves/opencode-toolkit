export type MeetingType = "daily" | "minutes" | "process-detail"

export interface ProjectContext {
  key: string
  title: string
  client: string
  context: string
  createdAt: number
}

export interface MeetingRecord {
  id: string
  projectKey: string
  title: string
  type: MeetingType
  startedAt: number
  endedAt?: number
  participants: string[]
  status: "recording" | "processing" | "draft" | "confirmed"
  speakersConfirmed: boolean
  createdAt: number
}

export type SegmentSource = "uia-caption" | "uia-tile" | "stt-mic" | "stt-system" | "diarization"

export interface TranscriptSegment {
  start: number
  end: number
  speaker?: string
  text: string
  source: SegmentSource
  provisional?: boolean
}

export interface KeyframeRef {
  at: number
  file: string
  score: number
}

export interface DailyEntryItem {
  person: string
  done: string[]
  inProgress: string[]
  attention: string[]
  todo: string[]
}
