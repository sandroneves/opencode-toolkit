import { renderTemplate } from "./seeds"
import type { TranscriptSegment } from "./types"

/**
 * Meeting artifact generation (Update 015, task 015-15): pure map-reduce
 * over transcript segments with mandatory `[hh:mm:ss]` timestamp citations.
 * No fs and no provider imports — the caller injects `dispatch(text)`, so
 * idle-only/quota guards and prompt-reference resolution stay in main.ts
 * (scheduled-dispatch seam) while this module owns chunking, prompting,
 * and the provisional-until-confirmed status rule.
 */

export const DEFAULT_BLOCK_MINUTES = 30

function segmentStart(segment: TranscriptSegment): number {
  const start = (segment as { start?: unknown }).start
  return typeof start === "number" && Number.isFinite(start) ? start : 0
}

function segmentSpeaker(segment: TranscriptSegment): string {
  const speaker = (segment as { speaker?: unknown }).speaker
  return typeof speaker === "string" && speaker.trim() ? speaker.trim() : "Unknown"
}

function segmentText(segment: TranscriptSegment): string {
  const text = (segment as { text?: unknown }).text
  return typeof text === "string" ? text : ""
}

/** Formats a second offset as `hh:mm:ss` (hours may exceed two digits). */
export function formatTimestamp(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "00:00:00"
  const total = Math.floor(sec)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`
}

/**
 * Splits segments into ~`blockMinutes` blocks anchored at each block's
 * first segment start (sorted by start first; a segment starting exactly
 * at the boundary opens the next block).
 */
export function chunkSegments(
  segments: TranscriptSegment[],
  blockMinutes: number = DEFAULT_BLOCK_MINUTES,
): TranscriptSegment[][] {
  const blockSeconds = (Number.isFinite(blockMinutes) && blockMinutes > 0
    ? blockMinutes
    : DEFAULT_BLOCK_MINUTES) * 60
  const sorted = [...segments].sort((a, b) => segmentStart(a) - segmentStart(b))
  const chunks: TranscriptSegment[][] = []
  let current: TranscriptSegment[] = []
  let anchor: number | undefined
  for (const segment of sorted) {
    const start = segmentStart(segment)
    if (anchor === undefined || start >= anchor + blockSeconds) {
      if (current.length > 0) chunks.push(current)
      current = [segment]
      anchor = start
    } else {
      current.push(segment)
    }
  }
  if (current.length > 0) chunks.push(current)
  return chunks
}

function transcriptLines(chunk: TranscriptSegment[]): string {
  return chunk
    .map((segment) => `[${formatTimestamp(segmentStart(segment))}] ${segmentSpeaker(segment)}: ${segmentText(segment)}`)
    .join("\n")
}

/**
 * Renders the owner template with `vars` (via the seeds lane's
 * `renderTemplate`), appends the chunk transcript as
 * `[hh:mm:ss] speaker: text` lines, and pins the chunk's contract:
 * non-final chunks summarize ONLY the block; the final prompt produces
 * the complete artifact. Both keep facts/numbers/commitments verbatim
 * and cite timestamps.
 */
export function buildChunkPrompt(
  template: string,
  vars: Record<string, string>,
  chunk: TranscriptSegment[],
  opts: { final: boolean },
): string {
  const rendered = renderTemplate(template, vars)
  const instruction = opts.final
    ? "Produce the complete artifact for this transcript. Keep facts, numbers, and commitments verbatim, and cite timestamps as [hh:mm:ss] for every statement taken from the transcript."
    : "Summarize ONLY this block, keep facts/numbers/commitments verbatim, cite timestamps as [hh:mm:ss] for every statement taken from the transcript. Do not use anything outside this block."
  return [
    rendered,
    "",
    "Transcript:",
    transcriptLines(chunk),
    "",
    instruction,
  ].join("\n")
}

export interface ArtifactInput {
  template: string
  vars: Record<string, string>
  segments: TranscriptSegment[]
  speakersConfirmed: boolean
  kind: "minutes" | "process-detail" | "daily" | "weekly"
}

/**
 * Builds the reduce (synthesis) prompt from per-chunk outputs. Block
 * summaries already carry `[hh:mm:ss]` citations; synthesis must keep
 * them attached to the facts they came from.
 */
export function buildSynthesisPrompt(
  template: string,
  vars: Record<string, string>,
  blockOutputs: string[],
  input: Pick<ArtifactInput, "speakersConfirmed" | "kind">,
): string {
  const rendered = renderTemplate(template, vars)
  const blocks = blockOutputs
    .map((output, index) => `--- Block ${index + 1} ---\n${output}`)
    .join("\n\n")
  return [
    rendered,
    "",
    `Block summaries for a ${input.kind} artifact:`,
    "",
    blocks,
    "",
    "Synthesize the final artifact from these block summaries only. Keep facts, numbers, and commitments verbatim; preserve the [hh:mm:ss] timestamp citations from the block summaries wherever a statement originates in the transcript, and do not invent facts, names, numbers, or timestamps.",
    ...(input.speakersConfirmed
      ? []
      : ["Speaker attribution is unconfirmed: present this artifact as provisional/draft and do not present speaker names as confirmed."]),
  ].join("\n")
}

/**
 * Map-reduce generation: one dispatch per ~30-minute block, then one
 * synthesis dispatch over the block outputs. A single block is already
 * final, so it dispatches once with the final-chunk prompt instead of
 * paying for a redundant synthesis. Status stays `"draft"` while speaker
 * attribution is unconfirmed. Empty transcripts dispatch nothing.
 */
export async function generateArtifact(
  input: ArtifactInput,
  dispatch: (text: string) => Promise<string>,
): Promise<{ content: string; status: "draft" | "ready"; chunks: number }> {
  const status: "draft" | "ready" = input.speakersConfirmed ? "ready" : "draft"
  const chunks = chunkSegments(input.segments)
  if (chunks.length === 0) return { content: "", status, chunks: 0 }

  if (chunks.length === 1) {
    const content = await dispatch(
      buildChunkPrompt(input.template, input.vars, chunks[0], { final: true }),
    )
    return { content: String(content ?? ""), status, chunks: 1 }
  }

  const blockOutputs: string[] = []
  for (const chunk of chunks) {
    const output = await dispatch(
      buildChunkPrompt(input.template, input.vars, chunk, { final: false }),
    )
    blockOutputs.push(String(output ?? ""))
  }
  const content = await dispatch(
    buildSynthesisPrompt(input.template, input.vars, blockOutputs, input),
  )
  return { content: String(content ?? ""), status, chunks: chunks.length }
}
