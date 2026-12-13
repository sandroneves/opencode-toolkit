import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")

describe("reusable prompt GUI registration", () => {
  it("registers a side panel and Settings management without requiring a session", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")

    expect(registration).toContain("ctx.add(Panel")
    expect(registration).toContain('region: "side"')
    expect(registration).toContain("ctx.add(SettingsPage")
    expect(registration).toContain("<ctx.ui.SettingsLayout")
    expect(registration).toContain("<ReusablePromptsManager")
  })

  it("registers the composer pill and a distinct /prompt slash-menu entry", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")

    expect(registration).toContain("ctx.add(ComposerPill")
    expect(registration).toMatch(/slash:\s*\{\s*name:\s*"prompt"/)
    expect(registration).toContain("ctx.add(Command")
  })

  it("uses a compact unfiltered picker for the pill and keeps the searchable dialog picker separate", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")
    const invocationUi = source("../src/reusable-prompts/ui/invocation.tsx")
    const pill = registration.slice(registration.indexOf("ctx.add(ComposerPill"))
    const compactPicker = invocationUi.match(
      /export function PromptCompactPicker[\s\S]*?(?=export interface PromptVariableFormProps)/,
    )?.[0] ?? ""

    expect(pill).toContain("<PromptCompactPicker")
    expect(pill).not.toContain("<PromptPicker")
    expect(registration).toMatch(/const openPicker[\s\S]*?<PromptPicker/)
    expect(compactPicker).toContain("reusable-prompt-compact-picker")
    expect(compactPicker).toContain("sortedPrompts()")
    expect(compactPicker).not.toContain('type="search"')
    expect(compactPicker).not.toContain("tagFilter")
    expect(compactPicker).toContain("loading()")
    expect(compactPicker).toContain("failed()")
  })

  it("uses only the current, matching routing visit and inserts without sending", () => {
    const invocation = source("../src/reusable-prompts/invocation.ts")
    const registration = source("../src/reusable-prompts/ui/register.tsx")

    expect(invocation).toContain("current.key === origin.key")
    expect(invocation).toContain("current.visit === origin.visit")
    expect(invocation).toContain("composer.insert(text)")
    expect(registration).toContain("insertPromptAtOrigin")
    expect(registration).toContain("renderPrompt")
    expect(registration).not.toMatch(/composer\.send|session\.prompt/)
  })

  it("cancels open picker and variable forms on a route change", () => {
    const invocationUi = source("../src/reusable-prompts/ui/invocation.tsx")

    expect(invocationUi).toContain("createEffect")
    expect(invocationUi).toContain("promptOriginMatches(props.origin, current)")
    expect(invocationUi).toContain("props.onRouteChange()")
    expect(invocationUi).toContain("props.dismiss?.()")
    expect(invocationUi).toContain("props.dialog.close()")
    expect(invocationUi).toContain("missingPromptVariables(variables, currentValues)")
  })

  it("does not log prompt data or persist filled values through the library API", () => {
    const invocationUi = source("../src/reusable-prompts/ui/invocation.tsx")
    const store = source("../src/reusable-prompts/store.ts")
    const main = source("../src/reusable-prompts/main.ts")

    expect(invocationUi).not.toMatch(/api\.(?:create|update|delete)\s*\(/)
    expect(`${store}\n${main}`).not.toMatch(/console\.(?:log|info|warn|error)|ctx\.log\.write/)
  })

  it("registers the per-user file store only in the GUI main entry", () => {
    const gui = source("../src/gui.tsx")

    expect(gui).toContain("reusablePromptsMain")
    expect(gui).toMatch(/guiMainSetups[^\n]*reusablePromptsMain/)
  })
})
