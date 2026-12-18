import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { createSavedPromptsLoader } from "../src/scheduled-prompts/ui/panel"

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")

describe("scheduled prompt session picker and panel layout", () => {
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

  it("keeps scheduled-prompt management in the panel without registering Settings", () => {
    const register = source("../src/scheduled-prompts/ui/register.tsx")
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    expect(register).toContain("ctx.add(Panel")
    expect(register).not.toContain("SettingsPage")
    expect(register).not.toContain("SettingsLayout")
    expect(panel).not.toContain("hideHeader")
    expect(panel).toMatch(/<header class="scheduled-prompts-header">/)
    expect(panel.match(/props\.t\("panel\.create"\)/g)).toHaveLength(1)
    expect(panel).not.toMatch(/scheduled-prompts-empty[\s\S]*?panel\.create/)
  })

  it("uses a compact, accessible refresh icon button in the scheduled prompts header", () => {
    const header = source("../src/scheduled-prompts/ui/panel.tsx")
      .match(/<header class="scheduled-prompts-header">([\s\S]*?)<\/header>/)?.[1] ?? ""

    expect(header).toMatch(
      /<UI\.Tooltip value=\{props\.t\("panel\.refresh"\)\}>[\s\S]*?<UI\.IconButton[\s\S]*?icon="refresh"[\s\S]*?label=\{props\.t\("panel\.refresh"\)\}[\s\S]*?size="small"[\s\S]*?busy=\{loading\(\)\}[\s\S]*?disabled=\{loading\(\)\}[\s\S]*?onClick=\{\(\) => void refresh\(\)\}[\s\S]*?\/>[\s\S]*?<\/UI\.Tooltip>/,
    )
    expect(header).not.toMatch(/<UI\.Button/)
  })

  it("adds scheduled prompts to the session Actions menu using its existing panel", () => {
    const gui = source("../src/gui.tsx")
    const register = source("../src/scheduled-prompts/ui/register.tsx")

    expect(gui).toMatch(/label: t\("menu\.scheduledPrompts"\)[\s\S]*?onSelect: \(\) => ctx\.layout\.open\(scheduledPromptsPanelKey\(ctx\.id\), input\.session\)/)
    expect(register).toContain("export function scheduledPromptsPanelKey")
    expect(register).toContain("ctx.add(Panel")
    expect(register).not.toContain("SettingsPage")
  })

  it("shows a count of every scheduled task and refreshes it with panel data", () => {
    const register = source("../src/scheduled-prompts/ui/register.tsx")
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")

    expect(register).toMatch(/createPromptCount\(async \(\) =>[\s\S]*?const tasks = await ipc\.list\(\)[\s\S]*?return tasks\.length/)
    expect(register).toContain("void promptCount.refresh()")
    expect(register).toContain("onCountChange={setPromptCount}")
    expect(register).toContain("promptCount.update(count)")
    expect(register).toContain("promptCount.dispose()")
    expect(panel).toContain("props.onCountChange?.(result.length)")
    expect(panel).toContain("props.onCountChange?.(undefined)")
  })

  it("filters scheduled prompts by title, prompt text, and one tag while retaining the total count", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    const contract = source("../src/scheduled-prompts/contract.ts")

    for (const key of [
      "panel.search", "panel.tagFilter", "panel.allTags", "panel.noMatches",
      "panel.filteredCount", "form.tags", "form.tagHint",
    ]) {
      expect(`${panel}\n${editor}`).toContain(`"${key}"`)
    }
    expect(panel).toContain("filterScheduledTasks")
    expect(panel).toContain("listScheduledTaskTags")
    expect(panel).toContain('type="search"')
    expect(panel).toContain('class="scheduled-prompts-filters toolkit-prompt-filters"')
    expect(panel).toContain('class="scheduled-prompts-filtered-count"')
    expect(panel).toContain('class="scheduled-prompts-tags"')
    expect(panel).toContain('count: tasks().length')
    expect(panel).toContain("filteredTasks().length")
    expect(editor).toContain("tags: nextTags")
    expect(editor).toContain("setTags")
    expect(contract).toMatch(/tags:\s*Schema\.optional\(Schema\.Array\(Schema\.String\)\)/)
  })

  it("uses the same visible tag-filter selection and shared layout as reusable prompts", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const reusable = source("../src/reusable-prompts/ui/manager.tsx")

    expect(panel).toContain('class="scheduled-prompts-filters toolkit-prompt-filters"')
    expect(reusable).toContain('class="reusable-prompts-filters toolkit-prompt-filters"')
    expect(panel).toContain("<PromptTagFilter")
    expect(reusable).toContain("<PromptTagFilter")
    expect(source("../src/ui/prompt-surfaces.tsx")).toContain("tagFilterOption(props.activeTag)")
  })

  it("matches scheduled/reusable root padding and compact panel spacing", () => {
    const scheduled = source("../src/scheduled-prompts/ui/scheduled-prompts.css")
    const reusable = source("../src/reusable-prompts/ui/reusable-prompts.css")
    const scheduledRoot = scheduled.match(/\.scheduled-prompts-panel\s*\{([^}]+)\}/)?.[1] ?? ""
    const reusableRoot = reusable.match(/\.reusable-prompts\s*\{([^}]+)\}/)?.[1] ?? ""

    expect(scheduledRoot).toMatch(/padding:\s*12px/)
    expect(reusableRoot).toMatch(/padding:\s*12px/)
    expect(scheduledRoot).toMatch(/gap:\s*12px/)
    expect(reusableRoot).toMatch(/gap:\s*12px/)
    expect(scheduled).not.toContain("clamp(12px, 4%, 16px)")
    expect(scheduled).toMatch(/\.scheduled-prompts-header,\s*\.scheduled-prompts-editor-head,[\s\S]*?\{[^}]*gap:\s*12px/)
    expect(reusable).toMatch(/\.reusable-prompts-header\s*\{[^}]*padding-bottom:\s*12px/)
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
    const styles = source("../src/ui/prompt-surfaces.css")
    const prompt = styles.match(/\.toolkit-prompt-body\s*\{([^}]+)\}/)?.[1] ?? ""
    expect(prompt).toMatch(/white-space:\s*pre-wrap/)
    expect(prompt).toMatch(/overflow-wrap:\s*anywhere/)
    expect(prompt).not.toMatch(/(?:overflow(?:-[xy])?\s*:\s*(?:auto|scroll|hidden)|max-(?:height|block-size))/)
  })

  it("keeps the scheduled prompt body behind a fixed localized disclosure label", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const shared = source("../src/ui/prompt-surfaces.tsx")

    expect(panel).toMatch(/<Show when=\{!task\.promptRef\}>[\s\S]*?<PromptDisclosure showLabel=\{props\.t\("message\.label"\)\}>\{task\.prompt\}<\/PromptDisclosure>/)
    expect(panel).toMatch(/<Show when=\{task\.promptRef\}>[\s\S]*?savedPromptById\(promptRef\(\)\.promptId\)\?\.title \?\? promptRef\(\)\.promptId/)
    expect(panel.match(/task\.prompt\b/g)).toHaveLength(1)
    expect(shared).toMatch(/<details class="toolkit-prompt-disclosure" onToggle=\{\(event\) => setIsOpen\(event\.currentTarget\.open\)\}>\s*<summary>\{isOpen\(\) \? props\.hideLabel \?\? props\.showLabel : props\.showLabel\}<\/summary>\s*<pre[^>]*>\{props\.children\}<\/pre>/)
  })

  it("uses the canonical toolbar, card surface and action group with a host contrast create action", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const shared = source("../src/ui/prompt-surfaces.tsx")
    const styles = source("../src/ui/prompt-surfaces.css")
    const scheduledStyles = source("../src/scheduled-prompts/ui/scheduled-prompts.css")
    const card = styles.match(/\.toolkit-prompt-card\s*\{([^}]+)\}/)?.[1] ?? ""
    const actions = styles.match(/\.toolkit-prompt-actions\s*\{([^}]+)\}/)?.[1] ?? ""

    expect(panel).toMatch(/<PromptToolbar count=\{\([\s\S]*?props\.t\("panel\.count", \{ count: tasks\(\)\.length \}\)[\s\S]*?<PromptCreateButton ui=\{UI\}[^>]*>/)
    expect(shared).toMatch(/<props\.ui\.Button[^>]*variant="contrast"[^>]*size="normal"/)
    expect(panel).toMatch(/<li>\s*<PromptCard class=\{`scheduled-prompts-\$\{task\.status\}`\}>/)
    expect(panel).toMatch(/<PromptActions label=\{props\.t\("task\.actions"/)
    expect(shared).toMatch(/class="toolkit-prompt-actions" role="group" aria-label=\{props\.label\}/)
    expect(scheduledStyles).toMatch(/\.scheduled-prompts-list\s*\{[^}]*gap:\s*12px/)
    expect(scheduledStyles).not.toMatch(/\.scheduled-prompts-(?:toolbar|count|card|actions)\s*[,{]/)
    expect(card).toMatch(/gap:\s*12px/)
    expect(card).toMatch(/border:\s*1px solid var\(--v2-border-border-muted\)/)
    expect(card).toMatch(/border-radius:\s*8px/)
    expect(card).toMatch(/background:\s*var\(--v2-background-bg-layer-02\)/)
    expect(card).not.toMatch(/box-shadow|overflow:\s*(?:hidden|clip)/)
    expect(actions).toMatch(/flex-wrap:\s*wrap/)
    expect(actions).toMatch(/gap:\s*8px/)
    expect(styles).toMatch(/\.toolkit-prompt-toolbar\s*\{[^}]*flex-wrap:\s*wrap/)
    expect(styles).toMatch(/\.toolkit-prompt-count\s*\{[^}]*margin-inline-end:\s*auto/)
    expect(styles).toMatch(/\.toolkit-prompt-disclosure > summary:focus-visible,\s*\.toolkit-prompt-history > summary:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--v2-text-text-accent\)/)
  })

  it("shows divided run history only for scheduled tasks with recorded runs, newest first", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const styles = source("../src/ui/prompt-surfaces.css")

    expect(panel).toMatch(/<Show when=\{task\.history\?\.length\}>\s*<PromptHistory label=\{props\.t\("history\.title", \{ count: task\.history\.length \}\)\}>/)
    expect(panel).toMatch(/<ol[^>]*>\s*<For each=\{\[\.\.\.task\.history\]\.reverse\(\)\}>/)
    expect(styles).toMatch(/\.toolkit-prompt-history\s*\{[^}]*border-block-start:\s*1px solid var\(--v2-border-border-muted\)/)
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
    const picker = editor.match(/<fieldset class="scheduled-prompts-session-picker">([\s\S]*?)<\/fieldset>\s*<fieldset class="scheduled-prompts-session-picker scheduled-prompts-saved-picker">/)?.[1] ?? ""
    expect(picker).toContain('<UI.TextInput')
    expect(picker).toContain('<select name="session"')
    expect(picker).not.toContain("<label>")
  })

  it("exposes the opt-in scheduled-prompt pause policy in provider settings", () => {
    const settings = source("../src/provider-usage/ui/settings.tsx")

    expect(settings).toMatch(/checked=\{policy\(\)\.pauseScheduledPrompts\}[\s\S]*?onChange=\{\(selected\) => setPauseScheduledPrompts\(provider\.id, selected\)\}/)
    expect(settings).toMatch(/writePolicy\(\{ \.\.\.policy, version: 1, providerID, pauseScheduledPrompts \}\)/)
    expect(settings).toMatch(/prompts vencidos são verificados antes do envio/)
    expect(settings).toMatch(/pausada com o motivo e pode ser retomada manualmente/)
    expect(settings).toMatch(/Sem prova de atribuição à cota, nada é pausado/)
    expect(settings).not.toMatch(/Indisponível até que a atribuição/)
  })

  it("offers a searchable saved-prompt picker with per-variable fields for new tasks", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const contract = source("../src/scheduled-prompts/contract.ts")

    for (const [surface, key] of [
      [editor, "form.searchSavedPrompts"], [editor, "form.noSavedPrompts"],
      [editor, "form.noMatchingSavedPrompts"], [editor, "form.chooseSavedPrompt"],
      [editor, "form.savedPrompt"], [editor, "form.promptVariables"],
    ] as const) {
      expect(surface).toContain(`"${key}"`)
    }
    expect(editor).toContain("filterSavedPromptSummaries")
    expect(editor).toMatch(/<select[\s\S]*?name="savedPrompt"[\s\S]*?required=\{!isLegacyTask\(\)\}[\s\S]*?disabled=\{props\.savedPromptsLoading \|\| props\.savedPromptsFailed\}/)
    expect(editor).toContain("props.task?.promptRef?.promptId ??")
    expect(editor).toContain("props.task?.promptRef?.variables ?? {}")
    expect(editor).toMatch(/promptRef = Object\.keys\(values\)\.length > 0 \? \{ promptId, variables: values \} : \{ promptId \}/)
    expect(editor).toContain("...(promptRef ? { promptRef } : {})")
    expect(editor).toContain("label={`{{${name}}}`}")
    // The free-text textarea survives only for editing a legacy embedded task.
    expect(editor).toMatch(/<Show when=\{!selectedPromptId\(\) && props\.task\?\.prompt\}>[\s\S]*?<textarea name="prompt"/)
    expect(panel).toContain("input.promptRef?.promptId")
    expect(panel).toContain("savedPrompts?:")
    expect(contract).toMatch(/savedPrompts:\s*\{ output:/)
    expect(contract).toMatch(/promptRef: Schema\.optional\(PromptRef\)/)
    expect(contract).toMatch(/promptId: Schema\.optional\(Schema\.String\), revision: Schema\.optional\(Schema\.String\)/)
  })

  it("places the tag hint in the input placeholder and keeps only search plus picker in the saved-prompt row", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    const styles = source("../src/scheduled-prompts/ui/scheduled-prompts.css")
    const tagField = editor.match(/<div class="scheduled-prompts-tag-field">([\s\S]*?)<\/div>/)?.[1] ?? ""
    const savedPicker = editor.match(/<fieldset class="scheduled-prompts-session-picker scheduled-prompts-saved-picker">([\s\S]*?)<\/fieldset>\s*<Show when=\{selectedPromptId\(\)\}>/)?.[1] ?? ""

    expect(tagField).toMatch(/<UI\.TextInput[\s\S]*?placeholder=\{props\.t\("form\.tagHint"\)\}/)
    expect(tagField).not.toContain("scheduled-prompts-tag-hint")
    expect(savedPicker).toContain('type="search"')
    expect(savedPicker).toContain('name="savedPrompt"')
    expect(savedPicker.match(/<select\b/g)).toHaveLength(1)
    expect(savedPicker).not.toContain("PromptTagFilter")
    expect(savedPicker).not.toContain("<UI.Select")
    expect(styles).not.toContain(".scheduled-prompts-tag-hint")
  })

  it("coalesces saved-prompt loads and allows retry after a rejected request", async () => {
    let rejectFirst!: (reason?: unknown) => void
    const firstRequest = new Promise<never>((_resolve, reject) => { rejectFirst = reject })
    const savedPrompts = vi.fn<() => Promise<never[]>>()
      .mockImplementationOnce(() => firstRequest)
      .mockResolvedValueOnce([])
    const onLoaded = vi.fn()
    const onFailed = vi.fn()
    const onLoading = vi.fn()
    const load = createSavedPromptsLoader(
      { savedPrompts },
      { onLoaded, onFailed, onLoading },
    )

    const initial = load()
    const overlapping = load()
    expect(overlapping).toBe(initial)
    expect(savedPrompts).toHaveBeenCalledTimes(1)
    rejectFirst(new Error("temporary failure"))
    await expect(initial).resolves.toBe(false)
    expect(onFailed).toHaveBeenCalledTimes(1)

    await expect(load()).resolves.toBe(true)
    expect(savedPrompts).toHaveBeenCalledTimes(2)
    expect(onLoaded).toHaveBeenCalledWith([])
    expect(onLoading).toHaveBeenNthCalledWith(1, true)
    expect(onLoading).toHaveBeenLastCalledWith(false)
  })

  it("announces saved-prompt load failure by toast and exposes an unavailable retry state", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const register = source("../src/scheduled-prompts/ui/register.tsx")

    expect(editor).not.toContain('props.t("error.savedPrompts")')
    expect(editor).toMatch(/onRetrySavedPrompts/)
    expect(editor).toMatch(/disabled=\{props\.savedPromptsLoading \|\| props\.savedPromptsFailed\}/)
    expect(editor).toMatch(/form\.retrySavedPrompts/)
    expect(panel).toMatch(/onSavedPromptsError\?\.\(\)/)
    expect(register).toMatch(/onSavedPromptsError=\{\(\) => ctx\.toast\.show\(\{[\s\S]*?title: t\("error\.savedPrompts"\)[\s\S]*?variant: "error"/)
    expect(register).toContain('"form.retrySavedPrompts"')
  })

  it("keeps the editor heading while removing its subtitle and pairs responsive form controls", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    const styles = source("../src/scheduled-prompts/ui/scheduled-prompts.css")

    expect(editor).toMatch(/<h2 id="scheduled-prompts-editor-title">\{props\.t\(props\.task \? "form\.edit" : "form\.new"\)\}<\/h2>/)
    expect(editor).not.toMatch(/<p>\{props\.t\("form\.description"\)\}<\/p>/)
    expect(editor).toContain("scheduled-prompts-form-title-tags")
    expect(editor).toContain("scheduled-prompts-picker-controls")
    expect(editor).toContain("scheduled-prompts-form-destination-row")
    expect(styles).toMatch(/grid-template-columns:\s*minmax\(0,\s*7fr\)\s+minmax\(0,\s*3fr\)/)
    expect(styles).toMatch(/\.scheduled-prompts-editor\s*\{[^}]*min-height:\s*0[^}]*overflow-y:\s*auto/)
    expect(styles).toMatch(/\.scheduled-prompts-picker-controls[^}]*grid-template-columns/)
    expect(styles).toMatch(/@container \(max-width:\s*420px\)[\s\S]*?scheduled-prompts-form-title-tags[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/)
  })

  it("visibly groups the chat and saved-prompt pickers in bordered responsive sections", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    const styles = source("../src/scheduled-prompts/ui/scheduled-prompts.css")
    const pickerGroups = [...editor.matchAll(/<fieldset class="scheduled-prompts-session-picker(?: scheduled-prompts-saved-picker)?">([\s\S]*?)<\/fieldset>/g)]
      .map((match) => match[1])
    const pickerGroupRule = styles.match(/\.scheduled-prompts-form \.scheduled-prompts-session-picker\s*\{([^}]+)\}/)?.[1] ?? ""
    const fieldsetRule = styles.match(/\.scheduled-prompts-form fieldset\s*\{([^}]+)\}/)?.[1] ?? ""

    expect(pickerGroups).toHaveLength(2)
    expect(pickerGroups[0]).toMatch(/<legend>\{props\.t\("form\.chat"\)\}<\/legend>/)
    expect(pickerGroups[0]).toContain('type="search"')
    expect(pickerGroups[0]).toContain('name="session"')
    expect(pickerGroups[1]).toMatch(/<legend>\{props\.t\("form\.savedPrompt"\)\}<\/legend>/)
    expect(pickerGroups[1]).toContain('type="search"')
    expect(pickerGroups[1]).toContain('name="savedPrompt"')
    expect(pickerGroupRule).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)/)
    expect(fieldsetRule).toMatch(/border:\s*1px solid var\(--v2-border-border-muted\)/)
    expect(fieldsetRule).toMatch(/padding:\s*12px/)
    expect(fieldsetRule).toMatch(/border-radius:\s*8px/)
    expect(fieldsetRule).not.toContain("background:")
    expect(styles).toMatch(/@container \(max-width:\s*420px\)[\s\S]*?scheduled-prompts-picker-controls[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/)
  })

  it("converts a legacy task through the scheduled main contract", () => {
    const editor = source("../src/scheduled-prompts/ui/editor.tsx")
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const contract = source("../src/scheduled-prompts/contract.ts")
    const main = source("../src/scheduled-prompts/main.ts")

    expect(editor).toContain('"form.convertLegacy"')
    expect(editor).toContain("onConvertLegacy")
    expect(panel).toContain("convertLegacy({ id: task.id })")
    expect(contract).toMatch(/convertLegacy:\s*\{/)
    expect(main).toContain("convertLegacy: async")
    expect(main).toContain("title: task.title")
  })

  it("flags dangling prompt references with a repair path and shows run snapshots", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const register = source("../src/scheduled-prompts/ui/register.tsx")

    expect(panel).toContain("isDanglingPromptRef")
    expect(panel).toContain('"task.promptRefMissing"')
    expect(panel).toContain('"task.repair"')
    expect(panel).toMatch(/task\.pauseReason === "prompt-ref-missing"/)
    expect(panel).toContain('"prompt-ref-missing": "reason.prompt-ref-missing"')
    expect(panel).toContain('"prompt-variable-missing": "reason.prompt-variable-missing"')
    expect(panel).toMatch(/run\.promptId[\s\S]*?history\.prompt/)
    expect(panel).toMatch(/run\.revision/)
    for (const key of [
      "reason.prompt-ref-missing", "reason.prompt-variable-missing", "task.promptRefMissing",
      "task.repair", "history.prompt", "history.revision", "form.savedPromptMissing",
      "form.convertLegacyHint", "error.convertFailed", "error.savedPrompts",
    ]) {
      expect(register).toContain(`"${key}"`)
    }
  })

  it("shows the localized quota pause reason without changing resume behavior", () => {
    const panel = source("../src/scheduled-prompts/ui/panel.tsx")
    const register = source("../src/scheduled-prompts/ui/register.tsx")

    expect(panel).toMatch(/task\.pauseReason === "quota-exhausted"/)
    expect(panel).toMatch(/props\.t\("reason\.quota-exhausted"\)/)
    expect(panel).toMatch(/"quota-exhausted": "reason\.quota-exhausted"/)
    expect(register).toContain('"reason.quota-exhausted"')
    expect(register).toMatch(/"quota-exhausted": "reason\.quota-exhausted"/)
    expect(panel).toMatch(/task\.status === "paused" \? props\.t\("task\.resume"\) : props\.t\("task\.pause"\)/)
  })
})
