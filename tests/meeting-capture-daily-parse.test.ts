import { describe, expect, it } from "vitest"
import { parseDailyText } from "../src/meeting-capture/daily-parse"

describe("parseDailyText", () => {
  it("returns [] for empty input", () => {
    expect(parseDailyText("")).toEqual([])
    expect(parseDailyText("  \n\n")).toEqual([])
  })

  it("parses per-person sections with the four buckets", () => {
    const text = [
      "# 2026-12-16",
      "## Ana",
      "**Feito:**",
      "- Ajustou o indicador Fee",
      "- Publicou a view de resumo",
      "**Em andamento:**",
      "- Teste de regressão no app",
      "**Pontos de atenção:**",
      "- Aguardando acesso ao DW",
      "**À Fazer:**",
      "- Validar com o faturamento",
      "## Bruno",
      "Feito:",
      "- Executou o processo manual",
      "À Fazer:",
      "- Compilar pendências",
    ].join("\n")
    const parsed = parseDailyText(text)
    expect(parsed).toEqual([
      {
        person: "Ana",
        done: ["Ajustou o indicador Fee", "Publicou a view de resumo"],
        inProgress: ["Teste de regressão no app"],
        attention: ["Aguardando acesso ao DW"],
        todo: ["Validar com o faturamento"],
      },
      {
        person: "Bruno",
        done: ["Executou o processo manual"],
        inProgress: [],
        attention: [],
        todo: ["Compilar pendências"],
      },
    ])
  })

  it("captures inline content after a bucket label and tolerates missing headings", () => {
    const parsed = parseDailyText("Feito: primeira entrega\n- segunda entrega\n")
    expect(parsed).toHaveLength(1)
    expect(parsed[0].done).toEqual(["primeira entrega", "segunda entrega"])
  })

  it("ignores preamble lines before any bucket", () => {
    const parsed = parseDailyText("Resumo do dia\n\n## Ana\nFeito:\n- item\n")
    expect(parsed).toEqual([{ person: "Ana", done: ["item"], inProgress: [], attention: [], todo: [] }])
  })
})
