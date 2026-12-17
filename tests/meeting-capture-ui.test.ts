import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")

describe("meeting-capture presentation grouping", () => {
  it("gives settings fields clear single-layer blocks and even heading spacing", () => {
    const settings = source("../src/meeting-capture/ui/settings.tsx")
    const groupStyle = settings.match(/const settingsGroupStyle:[\s\S]*?\n}/)?.[0] ?? ""

    expect(settings.match(/class="meeting-capture-settings-group"/g)).toHaveLength(5)
    expect(groupStyle).toMatch(/gap:\s*"12px"/)
    expect(groupStyle).toMatch(/\bborder:\s*"1px solid var\(--v2-border-border-muted\)"/)
    expect(groupStyle).toMatch(/"border-radius":\s*"8px"/)
    expect(groupStyle).toMatch(/"background-color":\s*"var\(--v2-background-bg-layer-01\)"/)
    expect(groupStyle).toMatch(/padding:\s*"12px"/)
    expect(groupStyle).not.toContain('"border-top"')
    expect(settings).toMatch(/const settingsHeadingStyle:[\s\S]*?margin:\s*"0"/)
    expect(settings).toMatch(/gap:\s*"24px"/)
    for (const title of [
      "Estado da captura",
      "Helpers e transcrição",
      "Retenção",
      "Prompts salvos",
      "Provedor e envio de dados",
    ]) {
      expect(settings).toContain(`aria-label="${title}"`)
    }
    expect(settings).toContain("props.onToggleArmed()")
    expect(settings).toContain("props.onSave({")
  })

  it("keeps daily-panel sections as single-layer blocks with distinct people headings", () => {
    const panel = source("../src/meeting-capture/ui/panel.tsx")
    const groupStyle = panel.match(/const panelGroupStyle:[\s\S]*?\n}/)?.[0] ?? ""
    const personStyle = panel.match(/const personDayStyle:[\s\S]*?\n}/)?.[0] ?? ""

    expect(panel.match(/class="meeting-capture-panel-group"/g)).toHaveLength(4)
    expect(groupStyle).toMatch(/gap:\s*"12px"/)
    expect(groupStyle).toMatch(/\bborder:\s*"1px solid var\(--v2-border-border-muted\)"/)
    expect(groupStyle).toMatch(/"border-radius":\s*"8px"/)
    expect(groupStyle).toMatch(/"background-color":\s*"var\(--v2-background-bg-layer-01\)"/)
    expect(groupStyle).toMatch(/padding:\s*"12px"/)
    expect(groupStyle).not.toContain('"border-top"')
    expect(panel).toMatch(/const headingStyle:[\s\S]*?margin:\s*"0"/)
    expect(panel).toMatch(/gap:\s*"24px"/)
    expect(panel).toMatch(/const bucketBlock[\s\S]*?gap:\s*"8px"/)
    expect(panel).toMatch(/<section aria-label={personDay\.person} style={personDayStyle}>/)
    expect(personStyle).toContain('"flex-direction": "column"')
    expect(personStyle).not.toMatch(/"border"|background-color/)
    expect(panel).toContain('aria-label="Registro de hoje"')
    expect(panel).toContain("personDay.done")
    expect(panel).toContain("personDay.inProgress")
    expect(panel).toContain("personDay.attention")
    expect(panel).toContain("personDay.todo")
    expect(panel).toContain("props.onSaveContext(contextDraft())")
    expect(panel).toContain("props.onOpenMeeting(item.id)")
  })
})
