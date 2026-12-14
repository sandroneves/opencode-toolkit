import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")

describe("scheduled prompt session picker and settings layout", () => {
  it("loads sessions from listed servers even without a mounted chat or existing task", () => {
    expect(source("../src/scheduled-prompts/ui/register.tsx")).toMatch(/availableServerIDs=\{\(\) => ctx\.servers\.list\(\)\}/)
    expect(source("../src/scheduled-prompts/ui/panel.tsx")).toMatch(/loadScheduledPromptSessions/)
  })

  it("keeps successful server results while marking partial failures", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    expect(panel).toMatch(/Promise\.allSettled/)
    expect(panel).toMatch(/failed/)
  })

  it("offers a searchable session selector with explicit empty and no-match states", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    expect(editor).toMatch(/filterScheduledPromptSessions/)
    expect(editor).toMatch(/form\.searchChats/)
    expect(editor).toMatch(/form\.noChats/)
    expect(editor).toMatch(/form\.noMatchingChats/)
    expect(editor).toMatch(/encodeScheduledPromptSessionKey\(session\.serverID,\s*session\.id\)/)
  })

  it("uses one settings heading and one create action", () => {
    const register = source("../src/scheduled-prompts/ui/register.tsx")
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    expect(register).toMatch(/SettingsLayout title=\{t\("panel\.title"\)\}/)
    expect(panel.match(/props\.t\("panel\.create"\)/g)).toHaveLength(1)
    expect(panel).toMatch(/!props\.hideHeader/)
    expect(panel).not.toMatch(/scheduled-prompts-empty[\s\S]*?panel\.create/)
  })

  it("adds scheduled prompts to the session Actions menu using its existing panel", () => {
    const gui = source("../src/gui.tsx")
    const register = source("../src/scheduled-prompts/ui/register.tsx")

    expect(gui).toMatch(/label: t\("menu\.scheduledPrompts"\)[\s\S]*?onSelect: \(\) => ctx\.layout\.open\(scheduledPromptsPanelKey\(ctx\.id\), input\.session\)/)
    expect(register).toContain("export function scheduledPromptsPanelKey")
    expect(register).toContain("ctx.add(SettingsPage")
  })

  it("features the scheduler command in the command palette without requiring a session", () => {
    const register = source("../src/scheduled-prompts/ui/register.tsx")

    expect(register).toMatch(/ctx\.add\(Command,\s*\{[\s\S]*?id: "scheduled-prompts-open"[\s\S]*?featured: true[\s\S]*?else ctx\.toast\.show\(\{ title: t\("panel\.openChat"\) \}\)/)
  })

  it("hides the create action while its editor is open", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    expect(panel).toMatch(/<Show when={!editorOpen\(\)}>[\s\S]*?props\.t\("panel\.create"\)[\s\S]*?<\/Show>/)
  })

  it("does not reload chats after a successful save", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    expect(panel).toMatch(/const save = async[\s\S]*?setEditorOpen\(false\)\s*await refresh\(false\)/)
  })

  it("submits the tracked destination and retains its option when the list changes", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    expect(editor).toMatch(/decodeScheduledPromptSessionKey\(selectedSessionKey\(\)\)/)
    expect(editor).toMatch(/onChange=\{\(event\) => setSelectedSessionKey\(event\.currentTarget\.value\)\}/)
    expect(editor).toMatch(/<Show when=\{retainedSession\(\)\}>/)
  })

  it("uses a save-failure message when the write rejects", () => {
    expect(source("../src/scheduled-prompts/ui/panel.tsx"))
      .toMatch(/catch \{\s*setFormError\(props\.t\("error\.saveFailed"\)\)/)
  })

  it("does not create a second nested scroll area for expanded prompt text", () => {
    const styles = source("../src/scheduled-prompts/ui/scheduled-prompts.css")
    const prompt = styles.match(/\.scheduled-prompts-prompt pre \{([^}]+)\}/)?.[1] ?? ""
    expect(prompt).not.toMatch(/overflow\s*:\s*auto/)
    expect(prompt).not.toMatch(/max-height/)
  })

  it("uses the asynchronous host confirmation service for deletions", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const register = source("../src/scheduled-prompts/ui/register.tsx")
    expect(panel).toMatch(/await props\.confirm\(/)
    expect(register).toMatch(/ctx\.dialogs\.confirm\(\{\s*title: message,\s*confirm: t\("task\.delete"\),\s*danger: true/)
    expect(register).not.toContain("window.confirm")
  })

  it("uses host-native actions and controls while retaining native semantic exceptions", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    expect(panel).toContain("<UI.Button")
    expect(editor).toContain("<UI.TextInput")
    expect(editor).toContain("<UI.Select")
    expect(editor).toContain("<textarea")
    expect(editor).toContain('type="datetime-local"')
  })

  it("keeps scheduled-prompt styling on the host type and action system", () => {
    const styles = source("../src/scheduled-prompts/ui/scheduled-prompts.css")
    expect(styles).not.toMatch(/font-size:\s*(?:[0-9]|1[01](?:\.\d+)?)px/)
    expect(styles).not.toMatch(/\.scheduled-prompts-(?:primary|danger-action)\b/)
    expect(styles).toMatch(/container-type:\s*inline-size/)
    expect(styles).toMatch(/prefers-reduced-motion:\s*reduce/)
    expect(styles).toMatch(/--v2-text-text-muted/)
    expect(styles).not.toMatch(/text-text-weak/)
  })

  it("gives the session search and native session selector distinct translated names", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    expect(editor).toMatch(/UI\.TextInput[^>]*label=\{props\.t\("form\.searchChats"\)\}/)
    expect(editor).toMatch(/<select name="session"[^>]*aria-label=\{props\.t\("form\.chat"\)\}/)
    const picker = editor.match(/<div class="scheduled-prompts-session-picker">([\s\S]*?)<\/div>\s*<label>/)?.[1] ?? ""
    expect(picker).toContain('<UI.TextInput')
    expect(picker).toContain('<select name="session"')
    expect(picker).not.toContain("<label>")
  })
})
