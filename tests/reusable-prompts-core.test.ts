import { describe, expect, it } from "vitest"
import {
  normalizePromptDraft,
  parsePromptFile,
  promptVariables,
  renderPrompt,
  serializePromptFile,
} from "../src/reusable-prompts/core"

describe("reusable prompt codec", () => {
  it("normalizes titles and deduplicates trimmed tags case-insensitively without changing the body", () => {
    expect(normalizePromptDraft({
      title: "  Revisão de código  ",
      tags: [" revisão ", "Testes", "REVISÃO", "", "  "],
      body: "  Preserve this body.\r\n\n",
    })).toEqual({
      title: "Revisão de código",
      tags: ["revisão", "Testes"],
      body: "  Preserve this body.\r\n\n",
    })
  })

  it.each([
    { title: " \t", tags: [], body: "body" },
    { title: "title", tags: [], body: " \r\n\t " },
  ])("rejects a blank title or body without echoing prompt content", (draft) => {
    expect(() => normalizePromptDraft(draft)).toThrow()
  })

  it("round-trips quoted metadata safely and preserves Markdown body bytes", () => {
    const draft = {
      title: '  A: "quoted"\nline  ',
      tags: [" pt-BR ", "café, data", "PT-br"],
      body: "# Heading\r\n\r\nRaw text: {{value}}.\r\n",
    }
    const normalized = normalizePromptDraft(draft)
    const raw = serializePromptFile(draft)
    expect(raw).toContain('title: "A: \\"quoted\\"\\nline"')
    expect(raw).toContain("use-history: []")
    expect(parsePromptFile("f7c63052-66cc-4e79-8c1f-4b5ad2ff5c10", raw)).toEqual({
      id: "f7c63052-66cc-4e79-8c1f-4b5ad2ff5c10",
      ...normalized,
      useHistory: [],
    })
  })

  it("reads the documented simple unquoted YAML example", () => {
    const raw = [
      "---",
      "title: Revisão de código",
      "tags: [revisão, testes]",
      "---",
      "Revise o trecho abaixo para {{cliente}}:",
      "",
      "{{trecho}}",
      "",
      "Resuma os riscos para {{cliente}}. Para explicar a sintaxe, mostre \\{{exemplo}}.",
      "",
    ].join("\n")
    expect(parsePromptFile("f7c63052-66cc-4e79-8c1f-4b5ad2ff5c10", raw)).toEqual({
      id: "f7c63052-66cc-4e79-8c1f-4b5ad2ff5c10",
      title: "Revisão de código",
      tags: ["revisão", "testes"],
      useHistory: [],
      body: [
        "Revise o trecho abaixo para {{cliente}}:",
        "",
        "{{trecho}}",
        "",
        "Resuma os riscos para {{cliente}}. Para explicar a sintaxe, mostre \\{{exemplo}}.",
        "",
      ].join("\n"),
    })
  })

  it("round-trips only the latest 20 canonical use timestamps", () => {
    const history = Array.from({ length: 22 }, (_, index) =>
      `2026-01-01T00:00:${String(index).padStart(2, "0")}.000Z`)
    const draft = { title: "Recent uses", tags: ["test"], body: "Body" }
    const raw = serializePromptFile(draft, history)

    expect(raw).toContain("use-history: [")
    expect(parsePromptFile("f7c63052-66cc-4e79-8c1f-4b5ad2ff5c10", raw)).toEqual({
      id: "f7c63052-66cc-4e79-8c1f-4b5ad2ff5c10",
      ...draft,
      useHistory: history.slice(-20),
    })
  })

  it.each([
    "not front matter",
    "---\ntitle: Missing tags\n---\nBody",
    "---\ntitle: Good\ntitle: Duplicate\ntags: []\n---\nBody",
    "---\ntitle: [bad]\ntags: []\n---\nBody",
    "---\ntitle: Good\ntags: [one, two\n---\nBody",
    "---\ntitle: Good\ntags: [one, 3]\n---\nBody",
    "---\ntitle: Good\ntags: []\nunknown: value\n---\nBody",
    '---\ntitle: Good\ntags: []\nuse-history: ["not-a-timestamp"]\n---\nBody',
    '---\ntitle: Good\ntags: []\nuse-history: ["2026-02-30T00:00:00.000Z"]\n---\nBody',
    "---\ntitle: Good\ntags: []\n---\n \n",
  ])("rejects unsupported or invalid front matter: %s", (raw) => {
    expect(() => parsePromptFile("f7c63052-66cc-4e79-8c1f-4b5ad2ff5c10", raw)).toThrow()
  })

  it("finds ASCII variables in first-seen order, case-sensitively, ignoring escapes and invalid markers", () => {
    expect(promptVariables(
      "{{client}} {{Client}} {{client}} {{_part2}} {{9bad}} {{has space}} {{é}} \\{{literal}} {{broken",
    )).toEqual(["client", "Client", "_part2"])
  })

  it("renders repeated and escaped markers in one pass, preserving multiline and marker-like values", () => {
    expect(renderPrompt(
      "A={{name}} / {{name}}; escaped=\\{{other}}; invalid={{9x}}",
      { name: "first line\n{{other}}", other: "should not be used" },
    )).toBe("A=first line\n{{other}} / first line\n{{other}}; escaped={{other}}; invalid={{9x}}")
  })

  it("rejects missing and whitespace-only values with safe, content-free errors", () => {
    const cases: ReadonlyArray<Readonly<Record<string, string>>> = [
      {},
      { secret: "\t \n" },
    ]
    for (const values of cases) {
      let message = ""
      try {
        renderPrompt("Sensitive body {{secret}}", values)
      } catch (error) {
        message = error instanceof Error ? error.message : String(error)
      }
      expect(message).toBeTruthy()
      expect(message).not.toContain("Sensitive body")
      expect(message).not.toContain("secret")
    }
  })
})
