import { describe, expect, it } from "vitest"
import { meanAbsDiff, selectSettledKeyframes } from "../src/meeting-capture/scene-diff"
import type { FrameSampleLike } from "../src/meeting-capture/scene-diff"

const frame = (at: number, value: number): FrameSampleLike => ({ at, features: [value, value] })

const frames = (values: number[], startAt = 0, stepSec = 1): FrameSampleLike[] =>
  values.map((value, index) => frame(startAt + index * stepSec, value))

describe("meanAbsDiff", () => {
  it("computes the mean absolute difference", () => {
    expect(meanAbsDiff([0, 10, 20], [10, 10, 0])).toBeCloseTo((10 + 0 + 20) / 3)
    expect(meanAbsDiff([5, 5], [5, 5])).toBe(0)
  })

  it("returns 0 for two empty vectors and Infinity on length mismatch", () => {
    expect(meanAbsDiff([], [])).toBe(0)
    expect(meanAbsDiff([1], [1, 2])).toBe(Number.POSITIVE_INFINITY)
    expect(meanAbsDiff([], [1])).toBe(Number.POSITIVE_INFINITY)
    expect(meanAbsDiff([1, 2], [])).toBe(Number.POSITIVE_INFINITY)
  })
})

describe("selectSettledKeyframes", () => {
  it("never emits the first sample and emits nothing for a static sequence", () => {
    expect(selectSettledKeyframes(frames([10, 10, 10, 10]))).toEqual([])
    expect(selectSettledKeyframes(frames([10]))).toEqual([])
    expect(selectSettledKeyframes([])).toEqual([])
  })

  it("accepts a settled step change once, scored against the last accepted frame", () => {
    // A persists, then B persists: B at t=3 is the first settled B frame.
    const samples = frames([0, 0, 0, 100, 100, 100, 100])
    expect(selectSettledKeyframes(samples, { minIntervalSec: 0 })).toEqual([
      { at: 3, score: 100 },
    ])
  })

  it("rejects a one-frame flash/popup that does not persist", () => {
    const samples = frames([0, 0, 200, 0, 0, 0])
    expect(selectSettledKeyframes(samples, { minIntervalSec: 0 })).toEqual([])
  })

  it("rejects transition frames between two settled states", () => {
    // 50 is a mid-transition frame: it differs from the next (100) enough
    // that it is not settled; the settled 100 at t=3 is accepted instead.
    const samples = frames([0, 0, 50, 100, 100, 100])
    expect(selectSettledKeyframes(samples, { minIntervalSec: 0 })).toEqual([
      { at: 3, score: 100 },
    ])
  })

  it("does not emit during a slow scroll, only once the scroll settles", () => {
    // Drift of 3/sec: still moving (diff vs next = 3 > 8 * 0.25) until t=5,
    // where the value stops at 15 and persists into t=6.
    const samples = frames([0, 3, 6, 9, 12, 15, 15, 15])
    expect(selectSettledKeyframes(samples, { minIntervalSec: 0 })).toEqual([
      { at: 5, score: 15 },
    ])
  })

  it("honors minIntervalSec with the default of 2.5s", () => {
    // B appears at t=1 but is too soon; the first B frame at/after 2.5s
    // from the baseline (t=0) is t=3.
    const samples = frames([0, 100, 100, 100, 100, 100])
    expect(selectSettledKeyframes(samples)).toEqual([{ at: 3, score: 100 }])
  })

  it("cannot emit the last sample because persistence cannot be proven", () => {
    const samples = frames([0, 0, 0, 100])
    expect(selectSettledKeyframes(samples, { minIntervalSec: 0 })).toEqual([])
  })

  it("accepts multiple settled steps separated by the minimum interval", () => {
    const samples = frames([0, 0, 0, 100, 100, 100, 200, 200, 200])
    expect(selectSettledKeyframes(samples, { minIntervalSec: 2 })).toEqual([
      { at: 3, score: 100 },
      { at: 6, score: 100 },
    ])
  })

  it("respects a custom threshold", () => {
    const samples = frames([0, 0, 30, 30, 30])
    expect(selectSettledKeyframes(samples, { threshold: 50, minIntervalSec: 0 })).toEqual([])
    expect(selectSettledKeyframes(samples, { threshold: 10, minIntervalSec: 0 })).toEqual([
      { at: 2, score: 30 },
    ])
  })

  it("does not mutate the input samples", () => {
    const samples = frames([0, 0, 100, 100, 100])
    const snapshot = JSON.stringify(samples)
    selectSettledKeyframes(samples, { minIntervalSec: 0 })
    expect(JSON.stringify(samples)).toBe(snapshot)
  })
})
