import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")

const gui = source("../src/gui.tsx")
const scheduled = source("../src/scheduled-prompts/ui/register.tsx")
const reusable = source("../src/reusable-prompts/ui/register.tsx")

describe("Update 014 provider launcher and side-panel tabs", () => {
  it("shows the localized provider account total only after usage has loaded", () => {
    const menuItemStart = gui.indexOf("ctx.add(MenuItem", gui.indexOf("const providerUsagePanelTab"))
    const launcher = gui.slice(menuItemStart, gui.indexOf("ctx.add(Slot", menuItemStart))

    expect(gui).toContain("connectedAccountCountLabel")
    expect(launcher).toMatch(/const accountCount = usage\(\)\?\.accounts\.length/)
    expect(launcher).toMatch(
      /description: accountCount === undefined\s*\?\s*undefined\s*:\s*\(\)\s*=>\s*connectedAccountCountLabel\(ctx\.locale\.locale\(\), accountCount\)/,
    )
  })

  it.each([
    ["provider usage", gui, "providerUsagePanelTab", "PROVIDER_USAGE_PANEL_ID", "{ctx.icons.quota}", "menu.providerUsage"],
    ["scheduled prompts", scheduled, "scheduledPromptsPanelTab", "panelID", '"clock"', "panel.title"],
    ["reusable prompts", reusable, "reusablePromptsPanelTab", "REUSABLE_PROMPTS_PANEL_ID", '"file-document"', "panel.title"],
  ])("uses a stable icon-left, title-left %s tab", (_feature, registration, tabName, tabID, iconName, titleKey) => {
    const tabStart = registration.indexOf(`const ${tabName} = {`)
    const panelStart = registration.indexOf("ctx.add(Panel", tabStart)
    const tab = registration.slice(tabStart, panelStart)
    const label = tab.match(/label: \(\) => \(([\s\S]*?)\n\s*\),\s*fallback: false/)?.[1]

    expect(tabStart).toBeGreaterThanOrEqual(0)
    expect(tab).toContain(`id: ${tabID}`)
    expect(tab).toContain(`return t("${titleKey}")`)
    expect(registration).toContain(`list: () => [${tabName}]`)
    expect(label).toBeDefined()
    expect(label).toContain(`<ctx.ui.Icon name=${iconName} size="small" />`)
    expect(label).toContain(`<span>{t("${titleKey}")}</span>`)
    expect(label).toContain('display: "flex"')
    expect(label).toContain('"justify-content": "flex-start"')
    expect(label).toContain('"text-align": "left"')
    expect(label).toContain('width: "100%"')
    expect(label!.indexOf("<ctx.ui.Icon")).toBeLessThan(label!.indexOf("<span>"))
  })
})
