/**
 * Pure settled-keyframe selection over frame feature vectors.
 *
 * A frame is accepted as a keyframe only when the screen has *settled* on a
 * new state: it differs from the last accepted frame by more than the
 * threshold, and it is (almost) identical to the next sample — i.e. the
 * change persisted instead of being a transition flash, a popup that blinked
 * away, or one step of a continuous slow scroll. The first sample is only
 * the baseline and is never emitted; the last sample cannot be emitted
 * because there is no next sample proving persistence.
 */

export interface FrameSampleLike {
  at: number
  features: number[]
}

export interface SettledKeyframeOptions {
  threshold?: number
  minIntervalSec?: number
}

/**
 * Mean absolute difference between two feature vectors.
 *
 * Returns 0 when both vectors are empty. On a length mismatch (including
 * exactly one empty vector) returns `Number.POSITIVE_INFINITY` instead of
 * throwing: callers treat incompatible frames as "changed", which is the
 * safe direction for keyframe selection, and a hostile/throwing helper
 * would make the sampling pipeline fragile.
 */
export function meanAbsDiff(a: number[], b: number[]): number {
  if (a.length !== b.length) return Number.POSITIVE_INFINITY
  if (a.length === 0) return 0
  let total = 0
  for (let index = 0; index < a.length; index += 1) {
    total += Math.abs(a[index] - b[index])
  }
  return total / a.length
}

/**
 * Select settled keyframes from time-ordered frame samples.
 *
 * Rules (defaults: threshold 8, minIntervalSec 2.5):
 * - diff(candidate, lastAccepted) must be > threshold (a real change);
 * - diff(candidate, nextSample) must be <= threshold * 0.25 (the change
 *   persisted — rejects flashes/transitions and still-moving slow scrolls,
 *   where each frame keeps drifting away from the next one);
 * - candidate.at must be at least minIntervalSec after the last accepted
 *   frame (the first sample counts as the initial baseline);
 * - the first sample is never emitted, and neither is the last (no next
 *   sample exists to prove it settled).
 *
 * Returns `{ at, score }[]` where score is the mean-abs-diff against the
 * previously accepted frame. The input array is not mutated; samples are
 * processed in ascending `at` order.
 */
export function selectSettledKeyframes(
  samples: FrameSampleLike[],
  opts?: SettledKeyframeOptions,
): { at: number; score: number }[] {
  const threshold = opts?.threshold ?? 8
  const minIntervalSec = Math.max(0, opts?.minIntervalSec ?? 2.5)
  const persistenceLimit = threshold * 0.25

  const ordered = [...samples].sort((a, b) => a.at - b.at)
  if (ordered.length < 3) return []

  const accepted: { at: number; score: number }[] = []
  let lastAccepted = ordered[0]

  for (let index = 1; index < ordered.length - 1; index += 1) {
    const candidate = ordered[index]
    if (candidate.at - lastAccepted.at < minIntervalSec) continue

    const score = meanAbsDiff(candidate.features, lastAccepted.features)
    if (!(score > threshold)) continue

    const next = ordered[index + 1]
    if (meanAbsDiff(candidate.features, next.features) > persistenceLimit) continue

    accepted.push({ at: candidate.at, score })
    lastAccepted = candidate
  }

  return accepted
}
