import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")

describe("reusable prompt GUI registration", () => {
  it("registers side-panel management without exposing a Settings page", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")

    expect(registration).toContain("ctx.add(Panel")
    expect(registration).toContain('region: "side"')
    expect(registration).toContain("ctx.add(MenuItem")
    expect(registration).not.toContain("SettingsPage")
    expect(registration).not.toContain("SettingsLayout")
    expect(registration).not.toContain('manager("settings")')
    expect(registration).toContain("<ReusablePromptsManager")
  })

  it("loads and refreshes the launcher count from the validated saved-prompt library", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")

    expect(registration).toMatch(/createPromptCount\(async \(\) =>[\s\S]*?const snapshot = await api\.list\(\)[\s\S]*?return snapshot\.prompts\.length/)
    expect(registration).toContain('changes.subscribe(() => { void promptCount.refresh() })')
    expect(registration).toContain("void promptCount.refresh()")
    expect(registration).toContain("promptCount.dispose()")
    expect(registration).toContain("count === undefined ? undefined : () => promptCountLabel")
  })

  it("registers the featured /prompt command without a reusable-prompt composer pill", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")

    expect(registration).not.toContain("ComposerPill")
    expect(registration).toMatch(/slash:\s*\{\s*name:\s*"prompt"/)
    expect(registration).toMatch(/ctx\.add\(Command,[\s\S]*?featured:\s*true/)
  })

  it("adds saved prompts to the Actions menu and runs the registered command", () => {
    const gui = source("../src/gui.tsx")
    const actionsMenu = gui.slice(
      gui.indexOf('at: "session.header"'),
      gui.indexOf('at: "session.location.menu"'),
    )

    expect(actionsMenu).toContain('label: t("menu.reusablePrompts")')
    expect(actionsMenu).toContain('ctx.commands.run(`${ctx.id}.reusable-prompts-open`)')
  })

  it("does not repeat the modal title and description inside the picker", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")
    const invocationUi = source("../src/reusable-prompts/ui/invocation.tsx")
    const openPicker = registration.slice(
      registration.indexOf("const openPicker"),
      registration.indexOf("const manager"),
    )
    const picker = invocationUi.slice(
      invocationUi.indexOf("export function PromptPicker"),
      invocationUi.indexOf("export interface PromptVariableFormProps"),
    )

    expect(openPicker).toContain("hideHeader")
    expect(picker).not.toMatch(/<header|<h[12][^>]*>\{props\.t\("reusable\.picker\.title"/)
    expect(picker).toContain(
      'aria-label={props.hideHeader ? undefined : props.t("reusable.picker.title")}',
    )
  })

  it("keeps the searchable picker for the featured command without a compact pill picker", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")
    const invocationUi = source("../src/reusable-prompts/ui/invocation.tsx")

    expect(registration).not.toContain("<PromptCompactPicker")
    expect(invocationUi).not.toContain("export function PromptCompactPicker")
    expect(registration).toMatch(/const openPicker[\s\S]*?<PromptPicker/)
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
    const invocation = source("../src/reusable-prompts/invocation.ts")

    expect(invocationUi).toContain("watchPromptRoute(")
    expect(invocationUi).not.toContain("requestAnimationFrame(")
    expect(invocationUi).toContain("monitor.routeChanged(currentSession(), activeTab())")
    expect(invocation).toContain("promptOriginMatches(origin, current)")
    expect(invocationUi).toContain("props.dialog.close()")
    expect(invocationUi).toContain("missingPromptVariables(variables, currentValues)")
  })

  it("does not log prompt data or persist filled values through the library API", () => {
    const invocationUi = source("../src/reusable-prompts/ui/invocation.tsx")
    const variableForm = invocationUi.slice(invocationUi.indexOf("export function PromptVariableForm"))
    const store = source("../src/reusable-prompts/store.ts")
    const main = source("../src/reusable-prompts/main.ts")

    expect(variableForm).not.toMatch(/api\.(?:create|update|delete)\s*\(/)
    expect(`${store}\n${main}`).not.toMatch(/console\.(?:log|info|warn|error)|ctx\.log\.write/)
  })

  it("records only successful prompt insertions as content-free uses", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")
    const trackedInsert = registration.slice(
      registration.indexOf("const insertAndRecordUse"),
      registration.indexOf("const beginPrompt"),
    )
    const variableInsert = registration.slice(
      registration.indexOf("onInsert={(text)"),
      registration.indexOf("</PromptVariableForm>"),
    )

    expect(trackedInsert).toMatch(/if \(!insert\(origin, text\)\) return/)
    expect(trackedInsert).toContain('api.recordUse({ id: prompt.id })')
    expect(trackedInsert).toContain('t("toast.useHistoryFailed")')
    expect(trackedInsert).not.toMatch(/recordUse\(\{[^}]*text|recordUse\(\{[^}]*session/i)
    expect(registration).toContain("insertAndRecordUse(origin, prompt, renderPrompt(prompt.body, {}))")
    expect(variableInsert).toContain("insertAndRecordUse(origin, prompt, text)")
    expect(registration).not.toMatch(/composer\.send|session\.prompt/)
  })

  it("passes the active locale and host deletion confirmation into the picker", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")
    const picker = registration.slice(
      registration.indexOf("const openPicker"),
      registration.indexOf("const manager"),
    )

    expect(picker).toContain('locale={ctx.locale.locale()}')
    expect(picker).toContain("confirm={(message) => ctx.dialogs.confirm")
    expect(picker).toContain("ctx.dialogs.confirm({")
  })

  it("shares the validated library but only offers Use in chat-facing surfaces", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    expect(registration).toContain("createPromptLibraryApi(ctx.main(ReusablePrompts)")
    expect(registration).toContain("render: () => manager()")
    expect(registration).not.toContain('surface === "settings"')
    expect(manager).not.toContain("hideHeader")
    expect(registration).toContain("onUse={useInCurrentChat}")
    expect(registration).toContain("const useInCurrentChat = (prompt: PromptRecord) => beginPrompt(capturePromptOrigin(ctx.sessions.current()), prompt)")
    expect(registration).toContain(".then(changes.recordChanged, notifyHistoryFailure)")
    expect(registration).toContain("if (insertAndRecordUse(origin, prompt, text)) dialog.close()")
  })

  it("registers the per-user file store only in the GUI main entry", () => {
    const gui = source("../src/gui.tsx")

    expect(gui).toContain("reusablePromptsMain")
    expect(gui).toMatch(/guiMainSetups[^\n]*reusablePromptsMain/)
  })
})
