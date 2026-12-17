import type { TranscriptSegment } from "./types"

/**
 * Speaker attribution fusion.
 *
 * Attribution events come from Teams UI signals (live captions first, then
 * participant-tile state) and, only as a provisional fallback, from audio
 * diarization. The fusion is deliberately conservative: a segment is only
 * re-attributed by an event inside its own [start, end] window, diarization
 * results are always provisional, and nothing is treated as confirmed just
 * because a cluster label looks like a name.
 */

export interface AttributionEvent {
  at: number
  speaker: string
  source: "uia-caption" | "uia-tile" | "diarization"
}

const SOURCE_PRECEDENCE: Record<AttributionEvent["source"], number> = {
  "uia-caption": 0,
  "uia-tile": 1,
  diarization: 2,
}

function isConfirmed(speaker: string | undefined, confirmedSpeakers: string[]): boolean {
  return speaker !== undefined && confirmedSpeakers.includes(speaker)
}

/**
 * Provisional rules:
 * - diarization-only attribution is ALWAYS provisional (even if the label
 *   happens to be in `confirmedSpeakers` — a diarization cluster is not a
 *   confirmed identity until a correction is applied);
 * - uia-caption attribution is confirmed (provisional = false);
 * - uia-tile attribution is provisional unless the speaker is confirmed.
 */
function provisionalFor(source: AttributionEvent["source"], speaker: string, confirmedSpeakers: string[]): boolean {
  if (source === "diarization") return true
  if (source === "uia-caption") return false
  return !isConfirmed(speaker, confirmedSpeakers)
}

/**
 * Attribute STT segments to speakers using timed attribution events.
 *
 * For each segment, candidate events are those with `at` inside the segment
 * window [start, end] (inclusive). When several events fall in the window,
 * source precedence wins first (uia-caption > uia-tile > diarization);
 * within the winning source tier, the event closest to the segment start
 * wins, with deterministic tie-breaks (earliest `at`, then speaker name) so
 * the result never depends on input ordering.
 *
 * Segments with no event in their window keep their existing speaker/source;
 * their provisional flag is recomputed with the same rules (diarization
 * stays provisional, a confirmed speaker clears the flag, an unattributed
 * segment is provisional). Inputs are never mutated and new segment objects
 * are returned.
 */
export function attributeSegments(
  segments: TranscriptSegment[],
  events: AttributionEvent[],
  opts?: { confirmedSpeakers?: string[] },
): TranscriptSegment[] {
  const confirmedSpeakers = opts?.confirmedSpeakers ?? []

  return segments.map((segment) => {
    const inWindow = events
      .filter((event) => event.at >= segment.start && event.at <= segment.end)
      .sort((a, b) =>
        SOURCE_PRECEDENCE[a.source] - SOURCE_PRECEDENCE[b.source]
        || Math.abs(a.at - segment.start) - Math.abs(b.at - segment.start)
        || a.at - b.at
        || a.speaker.localeCompare(b.speaker)
        || a.source.localeCompare(b.source))

    const chosen = inWindow[0]
    if (chosen) {
      return {
        ...segment,
        speaker: chosen.speaker,
        source: chosen.source,
        provisional: provisionalFor(chosen.source, chosen.speaker, confirmedSpeakers),
      }
    }

    // No event in the window: preserve the existing attribution instead of
    // guessing from a distant event, and recompute the provisional flag.
    const provisional =
      segment.source === "diarization"
        ? true
        : segment.speaker !== undefined && isConfirmed(segment.speaker, confirmedSpeakers)
          ? false
          : segment.source === "uia-caption" && segment.speaker !== undefined
            ? false
            : true

    return { ...segment, provisional }
  })
}

/**
 * Apply human speaker corrections: `corrections` maps a provisional speaker
 * label (e.g. a diarization cluster label) to the confirmed name. Segments
 * carrying that label are re-stamped with the confirmed name and
 * `provisional: false`. Segments already confirmed (provisional === false,
 * e.g. a caption attribution) are never rewritten by a correction map, so a
 * stale label map cannot silently rename a confirmed speaker. The lookup is
 * a single step based on the segment's original label (no chaining), and
 * inputs are not mutated.
 */
export function applySpeakerCorrections(
  segments: TranscriptSegment[],
  corrections: Record<string, string>,
): TranscriptSegment[] {
  return segments.map((segment) => {
    if (segment.speaker === undefined || segment.provisional === false) {
      return { ...segment }
    }
    if (!Object.prototype.hasOwnProperty.call(corrections, segment.speaker)) {
      return { ...segment }
    }
    const confirmedName = corrections[segment.speaker]
    if (typeof confirmedName !== "string" || confirmedName.trim().length === 0) {
      return { ...segment }
    }
    return { ...segment, speaker: confirmedName, provisional: false }
  })
}
