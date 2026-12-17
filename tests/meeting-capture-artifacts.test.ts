import { describe, expect, it, vi } from "vitest"

// The seeds/types/store lane is built in parallel; stub only the runtime
// `renderTemplate` seam here (types are type-only imports and erase).
vi.mock("../src/meeting-capture/seeds", () => ({
  SEED_PROMPTS: {
    daily: "Daily for {{title}}",
    minutes: "Minutes for {{title}}",
    "process-detail": "Process for {{title}}",
  },
  // Matches the seeds lane: unknown tokens are left untouched.
  renderTemplate: (template: string, vars: Record<string, string>) =>
    template.replace(/\{\{\s*([A-Za-z0-9_-]+)\s*\}\}/g, (match, key) =>
      Object.prototype.hasOwnProperty.call(vars, key) ? vars[key] : match),
}))

import {
  buildChunkPrompt,
  chunkSegments,
  formatTimestamp,
  generateArtifact,
} from "../src/meeting-capture/artifacts"

function seg(start: number, text: string, speaker = "Ana") {
  return { start, end: start + 5, text, speaker, source: "stt-system" } as never
}

describe("formatTimestamp", () => {
  it("formats seconds as hh:mm:ss", () => {
    expect(formatTimestamp(0)).toBe("00:00:00")
    expect(formatTimestamp(61)).toBe("00:01:01")
    expect(formatTimestamp(3723)).toBe("01:02:03")
    expect(formatTimestamp(3600 * 100)).toBe("100:00:00")
  })

  it("floors fractions and clamps invalid input to zero", () => {
    expect(formatTimestamp(3661.9)).toBe("01:01:01")
    expect(formatTimestamp(-5)).toBe("00:00:00")
    expect(formatTimestamp(Number.NaN)).toBe("00:00:00")
    expect(formatTimestamp(Number.POSITIVE_INFINITY)).toBe("00:00:00")
  })
})

describe("chunkSegments", () => {
  it("splits at 30-minute boundaries anchored at the first segment", () => {
    const chunks = chunkSegments([
      seg(0, "a"),
      seg(1799, "b"),
      seg(1800, "c"),
      seg(3599, "d"),
      seg(3600, "e"),
    ])
    expect(chunks.map((chunk) => chunk.map((s) => (s as any).text))).toEqual([
      ["a", "b"],
      ["c", "d"],
      ["e"],
    ])
  })

  it("honors a custom block size and sorts by start first", () => {
    const chunks = chunkSegments([seg(120, "c"), seg(0, "a"), seg(60, "b"), seg(59, "a2")], 1)
    expect(chunks.map((chunk) => chunk.map((s) => (s as any).text))).toEqual([
      ["a", "a2"],
      ["b"],
      ["c"],
    ])
  })

  it("returns no chunks for an empty transcript", () => {
    expect(chunkSegments([])).toEqual([])
  })
})

describe("buildChunkPrompt", () => {
  const template = "Minutes for {{title}} on {{date}}"
  const vars = { title: "Daily sync", date: "2026-12-16" }

  it("renders vars and appends [hh:mm:ss] speaker lines", () => {
    const prompt = buildChunkPrompt(template, vars, [seg(5, "Olá", "Ana"), seg(65, "Oi", "")], { final: true })
    expect(prompt).toContain("Minutes for Daily sync on 2026-12-16")
    expect(prompt).toContain("[00:00:05] Ana: Olá")
    expect(prompt).toContain("[00:01:05] Unknown: Oi")
  })

  it("non-final chunks are scoped to ONLY this block with verbatim citations", () => {
    const prompt = buildChunkPrompt(template, vars, [seg(5, "x")], { final: false })
    expect(prompt).toContain("Summarize ONLY this block")
    expect(prompt).toContain("keep facts/numbers/commitments verbatim")
    expect(prompt).toContain("cite timestamps")
  })

  it("final chunks ask for the complete artifact instead of a block summary", () => {
    const prompt = buildChunkPrompt(template, vars, [seg(5, "x")], { final: true })
    expect(prompt).toContain("complete artifact")
    expect(prompt).not.toContain("Summarize ONLY this block")
  })
})

describe("generateArtifact map-reduce", () => {
  const template = "Artifact template for {{title}}"

  it("dispatches per chunk then a synthesis call, in order, preserving citations", async () => {
    const calls: string[] = []
    const dispatch = vi.fn(async (text: string) => {
      calls.push(text)
      return `block-output-${calls.length}`
    })
    const result = await generateArtifact(
      {
        template,
        vars: { title: "Long meeting" },
        segments: [seg(0, "first block"), seg(1800, "second block"), seg(1805, "still second")],
        speakersConfirmed: true,
        kind: "minutes",
      },
      dispatch,
    )
    expect(result.chunks).toBe(2)
    expect(result.status).toBe("ready")
    expect(result.content).toBe("block-output-3")
    expect(calls).toHaveLength(3)
    expect(calls[0]).toContain("[00:00:00] Ana: first block")
    expect(calls[0]).toContain("Summarize ONLY this block")
    expect(calls[0]).not.toContain("second block")
    expect(calls[1]).toContain("second block")
    const synthesis = calls[2]
    expect(synthesis).toContain("block-output-1")
    expect(synthesis).toContain("block-output-2")
    expect(synthesis).toContain("[hh:mm:ss]")
    expect(synthesis).toMatch(/preserve/i)
    expect(synthesis).toMatch(/citation/i)
  })

  it("stays draft while speakers are unconfirmed, in both chunk and synthesis prompts", async () => {
    const calls: string[] = []
    const dispatch = async (text: string) => {
      calls.push(text)
      return "out"
    }
    const result = await generateArtifact(
      {
        template,
        vars: { title: "T" },
        segments: [seg(0, "a"), seg(1800, "b")],
        speakersConfirmed: false,
        kind: "daily",
      },
      dispatch,
    )
    expect(result.status).toBe("draft")
    expect(calls.at(-1)).toContain("unconfirmed")
    expect(calls.at(-1)).toMatch(/provisional|draft/i)
  })

  it("a single block dispatches once with the final prompt and no synthesis", async () => {
    const dispatch = vi.fn(async (_text: string) => "final-content")
    const result = await generateArtifact(
      {
        template,
        vars: { title: "Short daily" },
        segments: [seg(10, "quick update")],
        speakersConfirmed: true,
        kind: "daily",
      },
      dispatch,
    )
    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(result).toEqual({ content: "final-content", status: "ready", chunks: 1 })
    expect(dispatch.mock.calls[0][0]).toContain("complete artifact")
    expect(dispatch.mock.calls[0][0]).toContain("[00:00:10] Ana: quick update")
  })

  it("dispatches nothing for an empty transcript", async () => {
    const dispatch = vi.fn(async () => "unused")
    const result = await generateArtifact(
      { template, vars: {}, segments: [], speakersConfirmed: false, kind: "weekly" },
      dispatch,
    )
    expect(result).toEqual({ content: "", status: "draft", chunks: 0 })
    expect(dispatch).not.toHaveBeenCalled()
  })
})
