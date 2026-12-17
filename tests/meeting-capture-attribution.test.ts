import { describe, expect, it } from "vitest"
import { applySpeakerCorrections, attributeSegments } from "../src/meeting-capture/attribution"
import type { AttributionEvent } from "../src/meeting-capture/attribution"
import { SEED_PROMPTS, renderTemplate } from "../src/meeting-capture/seeds"
import type { TranscriptSegment } from "../src/meeting-capture/types"

const segment = (overrides: Partial<TranscriptSegment> = {}): TranscriptSegment => ({
  start: 10,
  end: 20,
  text: "texto",
  source: "stt-mic",
  ...overrides,
})

describe("attributeSegments", () => {
  it("prefers uia-caption over uia-tile and diarization inside the window, even when farther from the start", () => {
    const events: AttributionEvent[] = [
      { at: 10, speaker: "Diarized", source: "diarization" },
      { at: 11, speaker: "Tile", source: "uia-tile" },
      { at: 19, speaker: "Caption", source: "uia-caption" },
    ]

    const [result] = attributeSegments([segment()], events)
    expect(result).toMatchObject({ speaker: "Caption", source: "uia-caption", provisional: false })
  })

  it("prefers uia-tile over diarization when no caption is in the window", () => {
    const events: AttributionEvent[] = [
      { at: 10, speaker: "Diarized", source: "diarization" },
      { at: 15, speaker: "Tile", source: "uia-tile" },
    ]

    const [result] = attributeSegments([segment()], events)
    expect(result).toMatchObject({ speaker: "Tile", source: "uia-tile", provisional: true })
  })

  it("picks the nearest event to the segment start within the winning source tier", () => {
    const events: AttributionEvent[] = [
      { at: 18, speaker: "Late", source: "uia-caption" },
      { at: 12, speaker: "Early", source: "uia-caption" },
    ]

    const [result] = attributeSegments([segment()], events)
    expect(result).toMatchObject({ speaker: "Early", provisional: false })
  })

  it("includes events exactly on the segment boundaries", () => {
    const atStart = attributeSegments(
      [segment({ start: 10, end: 20 })],
      [{ at: 10, speaker: "Start", source: "uia-caption" }],
    )[0]
    const atEnd = attributeSegments(
      [segment({ start: 10, end: 20 })],
      [{ at: 20, speaker: "End", source: "uia-caption" }],
    )[0]

    expect(atStart.speaker).toBe("Start")
    expect(atEnd.speaker).toBe("End")
  })

  it("marks tile attributions confirmed only for confirmed speakers", () => {
    const events: AttributionEvent[] = [{ at: 12, speaker: "Ana", source: "uia-tile" }]

    expect(attributeSegments([segment()], events)[0].provisional).toBe(true)
    expect(attributeSegments([segment()], events, { confirmedSpeakers: ["Ana"] })[0].provisional).toBe(false)
    expect(attributeSegments([segment()], events, { confirmedSpeakers: ["Bruno"] })[0].provisional).toBe(true)
  })

  it("always marks diarization-only attributions provisional, even for confirmed names", () => {
    const events: AttributionEvent[] = [{ at: 12, speaker: "Ana", source: "diarization" }]

    const [result] = attributeSegments([segment()], events, { confirmedSpeakers: ["Ana"] })
    expect(result).toMatchObject({ speaker: "Ana", source: "diarization", provisional: true })
  })

  it("keeps the existing speaker/source when no event falls in the window", () => {
    const events: AttributionEvent[] = [
      { at: 0, speaker: "Before", source: "uia-caption" },
      { at: 99, speaker: "After", source: "uia-caption" },
    ]

    const [unattributed] = attributeSegments([segment()], events)
    expect(unattributed.speaker).toBeUndefined()
    expect(unattributed.source).toBe("stt-mic")
    expect(unattributed.provisional).toBe(true)

    const [preserved] = attributeSegments(
      [segment({ speaker: "Ana", source: "stt-system" })],
      events,
      { confirmedSpeakers: ["Ana"] },
    )
    expect(preserved).toMatchObject({ speaker: "Ana", source: "stt-system", provisional: false })

    const [diarized] = attributeSegments([segment({ speaker: "SPEAKER_00", source: "diarization" })], events)
    expect(diarized).toMatchObject({ speaker: "SPEAKER_00", source: "diarization", provisional: true })
  })

  it("is deterministic regardless of event order and does not mutate inputs", () => {
    const segments = [segment(), segment({ start: 30, end: 40, text: "outro" })]
    const events: AttributionEvent[] = [
      { at: 15, speaker: "Bruno", source: "uia-tile" },
      { at: 15, speaker: "Ana", source: "uia-tile" },
    ]
    const segmentsSnapshot = JSON.stringify(segments)
    const eventsSnapshot = JSON.stringify(events)

    const forward = attributeSegments(segments, events)
    const reversed = attributeSegments(segments, [...events].reverse())

    expect(reversed).toEqual(forward)
    expect(forward[0].speaker).toBe("Ana")
    expect(JSON.stringify(segments)).toBe(segmentsSnapshot)
    expect(JSON.stringify(events)).toBe(eventsSnapshot)
    expect(forward[0]).not.toBe(segments[0])
  })
})

describe("applySpeakerCorrections", () => {
  it("rewrites provisional labels to confirmed names and clears the provisional flag", () => {
    const segments: TranscriptSegment[] = [
      segment({ speaker: "SPEAKER_00", source: "diarization", provisional: true }),
      segment({ start: 30, end: 40, speaker: "SPEAKER_00", source: "uia-tile", provisional: true }),
      segment({ start: 50, end: 60, speaker: "SPEAKER_01", source: "diarization", provisional: true }),
    ]

    const result = applySpeakerCorrections(segments, { SPEAKER_00: "Ana" })

    expect(result[0]).toMatchObject({ speaker: "Ana", provisional: false })
    expect(result[1]).toMatchObject({ speaker: "Ana", provisional: false })
    expect(result[2]).toMatchObject({ speaker: "SPEAKER_01", provisional: true })
    // Originals are untouched.
    expect(segments[0].speaker).toBe("SPEAKER_00")
    expect(segments[0].provisional).toBe(true)
  })

  it("does not rewrite already-confirmed (non-provisional) segments", () => {
    const segments: TranscriptSegment[] = [
      segment({ speaker: "Ana", source: "uia-caption", provisional: false }),
    ]

    const result = applySpeakerCorrections(segments, { Ana: "Bruno" })
    expect(result[0]).toMatchObject({ speaker: "Ana", provisional: false })
  })

  it("applies corrections to unflagged segments and ignores unknown/empty corrections", () => {
    const segments: TranscriptSegment[] = [
      segment({ speaker: "SPEAKER_00", source: "diarization" }),
      segment({ start: 30, end: 40, speaker: "SPEAKER_02", source: "diarization", provisional: true }),
    ]

    const result = applySpeakerCorrections(segments, { SPEAKER_00: "Ana", SPEAKER_02: "  " })

    expect(result[0]).toMatchObject({ speaker: "Ana", provisional: false })
    expect(result[1]).toMatchObject({ speaker: "SPEAKER_02", provisional: true })
  })
})

describe("renderTemplate", () => {
  it("replaces known tokens and leaves unknown tokens untouched", () => {
    expect(renderTemplate("Olá {{nome}}, projeto {{projeto}}", { nome: "Ana", projeto: "Acme" }))
      .toBe("Olá Ana, projeto Acme")
    expect(renderTemplate("{{desconhecido}} e {{nome}}", { nome: "Ana" }))
      .toBe("{{desconhecido}} e Ana")
  })

  it("replaces with empty strings, tolerates inner whitespace, and inserts values literally", () => {
    expect(renderTemplate("[{{cliente}}]", { cliente: "" })).toBe("[]")
    expect(renderTemplate("{{ cliente }}", { cliente: "Acme" })).toBe("Acme")
    expect(renderTemplate("{{valor}}", { valor: "$& $1 $$" })).toBe("$& $1 $$")
  })
})

describe("SEED_PROMPTS", () => {
  it("provides the three meeting-type seeds with the required variables", () => {
    expect(Object.keys(SEED_PROMPTS).sort()).toEqual(["daily", "minutes", "process-detail"])

    for (const type of ["daily", "minutes", "process-detail"] as const) {
      const seed = SEED_PROMPTS[type]
      expect(seed.title.length).toBeGreaterThan(0)
      expect(seed.tags.length).toBeGreaterThan(0)
      for (const variable of ["{{cliente}}", "{{projeto}}", "{{data}}", "{{titulo}}", "{{participantes}}", "{{transcricao}}"]) {
        expect(seed.template).toContain(variable)
      }
    }
    expect(SEED_PROMPTS["process-detail"].template).toContain("{{prints}}")
  })

  it("daily seed uses the owner format per person and only transcript-grounded content", () => {
    const { template } = SEED_PROMPTS.daily
    for (const heading of ["**Feito:**", "**Em andamento:**", "**Pontos de atenção:**", "**À Fazer:**"]) {
      expect(template).toContain(heading)
    }
    expect(template).toMatch(/1–2 linhas/)
    expect(template).toMatch(/SOMENTE informações explicitamente presentes na transcrição/)
    expect(template).toMatch(/Não invente/)
  })

  it("minutes seed is a structured ata with decisions, commitments and timestamp citations", () => {
    const { template } = SEED_PROMPTS.minutes
    expect(template).toMatch(/Decisões/)
    expect(template).toMatch(/Compromissos/)
    expect(template).toMatch(/Responsável/)
    expect(template).toMatch(/Prazo/)
    expect(template).toMatch(/\[hh:mm:ss\]/)
    expect(template).toMatch(/Nunca invente um timestamp/)
  })

  it("process-detail seed carries the full document anatomy and anti-invention rules", () => {
    const { template } = SEED_PROMPTS["process-detail"]

    expect(template).toMatch(/Diagnóstico/)
    expect(template).toMatch(/Critérios de aceitação/)
    expect(template).toMatch(/\*\*Critério de regressão:\*\*/)
    expect(template).toMatch(/Passo 1/)
    expect(template).toMatch(/Resultado esperado/)
    expect(template).toMatch(/Alternativa A/)
    expect(template).toMatch(/Alternativa B/)
    expect(template).toMatch(/Roteiro de testes/)
    expect(template).toMatch(/Considerações técnicas/)
    expect(template).toMatch(/Publicação/)
    expect(template).toMatch(/Rollback/)
    expect(template).toContain("models, not executed")
    expect(template).toMatch(/Referências/)

    expect(template).toMatch(/Nunca invente números/)
    expect(template).toMatch(/Nunca invente código/)
    expect(template).toMatch(/a confirmar/)
    expect(template).toMatch(/SOMENTE quando o timestamp existir/)
    expect(template).toMatch(/prints pelo timestamp/)
  })

  it("renders a seed end-to-end with meeting variables", () => {
    const rendered = renderTemplate(SEED_PROMPTS.daily.template, {
      cliente: "Acme",
      projeto: "Site",
      data: "2026-12-16",
      titulo: "Daily",
      participantes: "Ana, Bruno",
      transcricao: "Ana: concluí X",
    })

    expect(rendered).toContain("Cliente: Acme")
    expect(rendered).toContain("## 2026-12-16 — Daily")
    expect(rendered).toContain("Ana: concluí X")
    expect(rendered).not.toContain("{{")
  })
})
