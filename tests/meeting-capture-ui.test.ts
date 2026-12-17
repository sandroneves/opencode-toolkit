import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")

describe("meeting-capture presentation grouping", () => {
  it("gives settings fields named groups and consistent heading-to-content spacing", () => {
    const settings = source("../src/meeting-capture/ui/settings.tsx")
    const groupStyle = settings.match(/const settingsGroupStyle:[\s\S]*?\n}/)?.[0] ?? ""

    expect(settings.match(/class="meeting-capture-settings-group"/g)).toHaveLength(5)
    expect(settings).toMatch(/const settingsGroupStyle:[\s\S]*?gap:\s*"12px"[\s\S]*?padding:\s*"12px 0 4px"/)
    expect(settings).toMatch(/const settingsHeadingStyle:[\s\S]*?margin:\s*"0"/)
    expect(groupStyle).toMatch(/"border-top":\s*"1px solid var\(--v2-border-border-muted\)"/)
    expect(groupStyle).toContain('padding: "12px 0 4px"')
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

  it("keeps daily-panel sections grouped with breathing room around their headings", () => {
    const panel = source("../src/meeting-capture/ui/panel.tsx")
    const groupStyle = panel.match(/const panelGroupStyle:[\s\S]*?\n}/)?.[0] ?? ""

    expect(panel.match(/class="meeting-capture-panel-group"/g)).toHaveLength(4)
    expect(panel).toMatch(/const panelGroupStyle:[\s\S]*?gap:\s*"12px"[\s\S]*?padding:\s*"12px 0 4px"/)
    expect(panel).toMatch(/const headingStyle:[\s\S]*?margin:\s*"0"/)
    expect(groupStyle).toMatch(/"border-top":\s*"1px solid var\(--v2-border-border-muted\)"/)
    expect(groupStyle).toContain('padding: "12px 0 4px"')
    expect(panel).toMatch(/gap:\s*"24px"/)
    expect(panel).toMatch(/const bucketBlock[\s\S]*?gap:\s*"8px"/)
    expect(panel).toContain('aria-label="Registro de hoje"')
    expect(panel).toContain("personDay.done")
    expect(panel).toContain("personDay.inProgress")
    expect(panel).toContain("personDay.attention")
    expect(panel).toContain("personDay.todo")
    expect(panel).toContain("props.onSaveContext(contextDraft())")
    expect(panel).toContain("props.onOpenMeeting(item.id)")
  })
})
