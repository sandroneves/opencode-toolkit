import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { translate } from "../src/i18n"
import { filterPrompts, listPromptTags } from "../src/reusable-prompts/ui/filter"
import { isPromptTitleValid } from "../src/reusable-prompts/ui/manager"
import { promptExcerpt } from "../src/reusable-prompts/ui/invocation"

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8")

const prompts = [
  {
    id: "id-3",
    title: "Zebra",
    tags: ["Research"],
    body: "body",
    useHistory: [],
    revision: "3",
  },
  {
    id: "id-2",
    title: "Alpha Notes",
    tags: ["Writing", "research"],
    body: "body",
    useHistory: [],
    revision: "2",
  },
  {
    id: "id-1",
    title: "Alpha",
    tags: ["Writing"],
    body: "body",
    useHistory: [],
    revision: "1",
  },
]

describe("reusable prompt manager filters", () => {
  it("normalizes and truncates the visible prompt excerpt to 160 characters", () => {
    expect(promptExcerpt("  First line\n second line  ")).toBe("First line second line")
    const excerpt = promptExcerpt("é".repeat(180))
    expect(Array.from(excerpt)).toHaveLength(160)
    expect(excerpt.endsWith("…")).toBe(true)
  })

  it("sorts prompts alphabetically by title", () => {
    expect(filterPrompts(prompts, "", undefined).map((prompt) => prompt.title))
      .toEqual(["Alpha", "Alpha Notes", "Zebra"])
  })

  it("searches title substrings case-insensitively", () => {
    expect(filterPrompts(prompts, "ALPHA", undefined).map((prompt) => prompt.id))
      .toEqual(["id-1", "id-2"])
  })

  it("intersects title search with one exact case-insensitive tag filter", () => {
    expect(filterPrompts(prompts, "alpha", "RESEARCH").map((prompt) => prompt.id))
      .toEqual(["id-2"])
    expect(filterPrompts(prompts, "", "research").map((prompt) => prompt.id))
      .toEqual(["id-2", "id-3"])
    expect(filterPrompts(prompts, "", "search").map((prompt) => prompt.id))
      .toEqual([])
  })

  it("restores all alphabetized prompts when both filters are cleared", () => {
    expect(filterPrompts(prompts, "", "").map((prompt) => prompt.id))
      .toEqual(["id-1", "id-2", "id-3"])
  })

  it("lists unique tags alphabetically without case-only duplicates", () => {
    expect(listPromptTags(prompts)).toEqual(["Research", "Writing"])
  })
})

describe("reusable prompt manager component contract", () => {
  it("uses canonical API types and passes revisions to updates and deletes", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    expect(manager).toMatch(/import type\s*\{\s*PromptDraft,\s*PromptLibrarySnapshot,\s*PromptRecord\s*\}\s*from\s*"\.\.\/types"/)
    expect(manager).not.toContain("export interface PromptRecord")
    expect(manager).not.toContain("export interface PromptDraft")
    expect(manager).not.toContain("export interface PromptLibrarySnapshot")
    expect(manager).toMatch(/api\.update\(\{[\s\S]*?id:[\s\S]*?revision:[\s\S]*?draft/)
    expect(manager).toMatch(/api\.delete\(\{[\s\S]*?id:[\s\S]*?revision:/)
    expect(manager).toContain("props.confirm")
  })

  it("keeps failed edits in place and explains the safe save and delete recovery path", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const saveFailure = translate("en", "reusable.error.saveFailed")
    const deleteFailure = translate("en", "reusable.error.deleteFailed")

    expect(saveFailure).toMatch(/copy your edits/i)
    expect(saveFailure).toMatch(/cancel/i)
    expect(saveFailure).toMatch(/reopen the latest prompt/i)
    expect(saveFailure).toMatch(/reapply/i)
    expect(deleteFailure).toMatch(/reload|reopen/i)
    expect(manager).toContain('setFormError(props.t("reusable.error.saveFailed"))')
    expect(manager).toMatch(/<Show when={actionError\(\)}>[\s\S]*?onClick=\{\(\) => void refresh\(\)\}/)
    expect(manager).toMatch(/<Show when={props\.error}>[\s\S]*?onClick=\{props\.onReload\}/)
    expect(manager).toContain('props.t("reusable.panel.retry")')
    expect(manager).not.toContain("error.message")
  })

  it("offers search, exact-tag filtering, use, edit, delete, and all documented list states", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    for (const key of [
      "reusable.panel.title", "reusable.panel.description", "reusable.panel.create", "reusable.panel.empty",
      "reusable.panel.loading", "reusable.panel.failure", "reusable.panel.retry", "reusable.panel.search",
      "reusable.panel.tagFilter", "reusable.panel.allTags", "reusable.panel.noMatches", "reusable.panel.count",
      "reusable.panel.use", "reusable.panel.edit", "reusable.panel.delete", "reusable.panel.issues",
      "reusable.error.invalidFile", "reusable.error.unreadableFile", "reusable.error.unsafeFile",
      "reusable.error.loadFailed",
      "reusable.error.deleteFailed", "reusable.error.saveFailed", "reusable.form.new", "reusable.form.edit",
      "reusable.form.title", "reusable.form.tags", "reusable.form.tagHint", "reusable.form.body",
      "reusable.form.variables", "reusable.form.saving", "reusable.form.save", "reusable.form.cancel",
      "reusable.confirm.delete",
    ]) {
      expect(manager).toContain(`"${key}"`)
    }
    expect(manager).not.toMatch(/props\.t\([^)]*"(?:panel|form|error|confirm)\./)
    expect(manager).toContain("onUse")
    expect(manager).toContain("role=\"alert\"")
    expect(manager).toContain("role=\"status\"")
  })

  it("maps invalid, unreadable, and unsafe files to distinct issue messages", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const mapping = manager.match(/const issueTranslationKeys:[\s\S]*?= \{([\s\S]*?)\n  \}/)?.[1] ?? ""
    const issueKeys = [
      ["invalid-file", "reusable.error.invalidFile"],
      ["unreadable-file", "reusable.error.unreadableFile"],
      ["unsafe-file", "reusable.error.unsafeFile"],
    ] as const

    for (const [code, key] of issueKeys) {
      expect(mapping).toContain(`"${code}": "${key}"`)
    }
    const mappedKeys = [...mapping.matchAll(/"(reusable\.error\.[^"]+)"/g)].map((match) => match[1])
    expect(mappedKeys).toHaveLength(3)
    expect(new Set(mappedKeys).size).toBe(3)
    expect(manager).toContain("<code>{issue.id}.md</code>")
    expect(manager).not.toMatch(/(?:innerHTML|dangerouslySetInnerHTML)/)
  })

  it("shows detected variables in the editor and keeps semantic multiline form controls", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    expect(manager).toMatch(/import\s*\{\s*promptVariables\s*\}\s*from\s*"\.\.\/core"/)
    expect(manager).toContain('props.t("reusable.form.variables")')
    expect(manager).toContain("<textarea")
    expect(manager).toContain('props.t("reusable.form.title")')
    expect(manager).toContain('props.t("reusable.form.tags")')
    expect(manager).toContain('props.t("reusable.form.body")')
    expect(manager).toContain('props.t("reusable.error.saveFailed")')
  })

  it("blocks blank and whitespace-only titles and announces the field error", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const editor = manager.slice(manager.indexOf("function PromptEditor"))
    expect(editor).toContain("titleInvalid")
    expect(editor).toMatch(/if \(!isPromptTitleValid\(title\(\)\)\)[\s\S]*?setTitleInvalid\(true\)[\s\S]*?return/)
    expect(editor).toContain('invalid={titleInvalid() && !isPromptTitleValid(title())}')
    expect(editor).toContain('role="alert"')
    expect(editor).toContain('props.t("reusable.variables.invalid")')
    expect(isPromptTitleValid("")).toBe(false)
    expect(isPromptTitleValid(" \t\n ")).toBe(false)
    expect(isPromptTitleValid("A prompt")).toBe(true)
    expect(editor.indexOf("if (!isPromptTitleValid(title()))")).toBeLessThan(editor.indexOf("props.onSave({"))
  })

  it("links invalid whitespace-only variable fields from a focusable submit summary", () => {
    const invocationUi = source("../src/reusable-prompts/ui/invocation.tsx")
    const variableForm = invocationUi.slice(invocationUi.indexOf("export function PromptVariableForm"))
    const summaryPosition = variableForm.indexOf('class="reusable-prompt-variable-summary"')
    const fieldsPosition = variableForm.indexOf("<For each={variables}>")

    expect(invocationUi).toContain("missingPromptVariables(variables, currentValues)")
    expect(invocationUi).toContain("novalidate")
    expect(invocationUi).toContain("aria-invalid={isMissing(name)}")
    expect(invocationUi).toContain("aria-describedby={isMissing(name) ? errorID(index()) : undefined}")
    expect(invocationUi).toContain('role="alert"')
    expect(invocationUi).toContain("tabIndex={-1}")
    expect(invocationUi).toContain("summaryRef?.focus()")
    expect(invocationUi).toContain("href={`#${fieldID(variables.indexOf(name))}`}")
    expect(invocationUi).toContain("<textarea")
    expect(summaryPosition).toBeGreaterThanOrEqual(0)
    expect(summaryPosition).toBeLessThan(fieldsPosition)
  })

  it("styles the shared manager with host theme tokens and a narrow-container layout", () => {
    const styles = source("../src/reusable-prompts/ui/reusable-prompts.css")
    expect(styles).toContain("--v2-text-text-base")
    expect(styles).toContain("--v2-background-bg-layer-01")
    expect(styles).toMatch(/@container/)
    expect(styles).not.toMatch(/#[\da-f]{3,8}\b/i)
    expect(styles).not.toMatch(/\b(?:rgb|hsl)a?\s*\(/i)
  })

  it("keeps saved prompt cards concise and aligned with scheduled prompt cards", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const reusableStyles = source("../src/reusable-prompts/ui/reusable-prompts.css")
    const scheduledStyles = source("../src/scheduled-prompts/ui/scheduled-prompts.css")
    const promptRow = manager.slice(manager.indexOf("function PromptRow"))
    const reusableCard = reusableStyles.match(/\.reusable-prompts-card,\s*\.reusable-prompts-editor\s*\{([^}]+)\}/)?.[1] ?? ""
    const scheduledCard = scheduledStyles.match(/\.scheduled-prompts-card,\s*\.scheduled-prompts-editor\s*\{([^}]+)\}/)?.[1] ?? ""
    const reusableActions = reusableStyles.match(/\.reusable-prompts-actions\s*\{([^}]+)\}/)?.[1] ?? ""
    const scheduledActions = scheduledStyles.match(/\.scheduled-prompts-actions\s*\{([^}]+)\}/)?.[1] ?? ""

    expect(promptRow).not.toContain("prompt.body")
    expect(reusableStyles).toMatch(/\.reusable-prompts-list\s*\{[^}]*gap:\s*12px/)
    expect(reusableCard).toMatch(/gap:\s*12px/)
    expect(reusableCard).toMatch(/border:\s*1px solid var\(--v2-border-border-muted\)/)
    expect(reusableCard).toMatch(/border-radius:\s*8px/)
    expect(reusableCard).toMatch(/background:\s*var\(--v2-background-bg-layer-02\)/)
    expect(scheduledCard).toMatch(/gap:\s*12px/)
    expect(scheduledCard).toMatch(/border:\s*1px solid var\(--v2-border-border-muted\)/)
    expect(scheduledCard).toMatch(/border-radius:\s*8px/)
    expect(scheduledCard).toMatch(/background:\s*var\(--v2-background-bg-layer-02\)/)
    expect(reusableActions).toMatch(/gap:\s*8px/)
    expect(scheduledActions).toMatch(/gap:\s*8px/)
    expect(reusableStyles).not.toMatch(/\.reusable-prompts-card\s*\{[^}]*box-shadow/i)
  })

  it("fills the large dialog and keeps search visible in the host's single scrollport", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")
    const styles = source("../src/reusable-prompts/ui/invocation.css")
    const picker = styles.match(/\.reusable-prompt-picker\s*\{([^}]+)\}/)?.[1] ?? ""
    expect(registration).toMatch(/<ctx\.ui\.Dialog title=\{t\("picker.title"\)\}[^>]*size="large"/)
    expect(picker).toMatch(/width:\s*100%/)
    expect(picker).toMatch(/max-width:\s*100%/)
    expect(picker).not.toMatch(/max-height|overflow/)
    expect(styles).toMatch(/\.reusable-prompt-picker-search\s*\{[^}]*position:\s*sticky/)
    expect(styles).toMatch(/\.reusable-prompt-picker-search\s*\{[^}]*background:\s*var\(--v2-background-bg-base\)/)
  })

  it("hides the saved-picker dialog header and close control without dropping its accessible name", () => {
    const registration = source("../src/reusable-prompts/ui/register.tsx")
    const styles = source("../src/reusable-prompts/ui/invocation.css")
    expect(registration).toMatch(/<ctx\.ui\.Dialog title=\{t\("picker\.title"\)\} closable=\{false\} size="large">/)
    expect(registration).not.toContain('description={t("picker.description")}')
    expect(styles).toMatch(/\[role="dialog"\]:has\(\.reusable-prompt-picker\)\s+\[data-slot="dialog-header"\]\s*\{[^}]*display:\s*none/)
  })

  it("provides a localized inline search and a named, resettable exact tag group", () => {
    const invocation = source("../src/reusable-prompts/ui/invocation.tsx")
    expect(invocation).toContain('<props.ui.Icon name="magnifying-glass"')
    expect(invocation).toContain('data-component="search-list"')
    expect(invocation).toContain('data-slot="search-list-search"')
    expect(invocation).toContain('data-component="text-input-v2"')
    expect(invocation).toContain('data-slot="text-input-v2-leading-icon"')
    expect(invocation).toContain('data-slot="text-input-v2-input"')
    expect(invocation).toContain('aria-label={props.t("reusable.picker.search")}')
    expect(invocation).toContain('placeholder={props.t("reusable.picker.search")}')
    expect(invocation).toContain("setQuery(event.currentTarget.value)")
    expect(invocation).toContain('aria-label={props.t("reusable.picker.tagFilter")}')
    expect(invocation).toContain('props.t("reusable.picker.allTags")')
    expect(invocation).toContain("aria-pressed={activeTag() === tag}")
    expect(invocation).toContain("setActiveTag(tag)")
    expect(invocation).toContain("filterPrompts(prompts(), query(), activeTag())")
  })

  it("renders picker cards with explicit actions, prompt disclosure, and usage history", () => {
    const invocation = source("../src/reusable-prompts/ui/invocation.tsx")
    const styles = source("../src/reusable-prompts/ui/invocation.css")
    const optionStart = invocation.indexOf("<For each={filteredPrompts()}>")
    const options = invocation.slice(
      optionStart,
      invocation.indexOf("</article>", optionStart),
    )
    expect(options).toMatch(/<article class="reusable-prompt-picker-option"/)
    expect(options).toContain("prompt.title")
    expect(options).toContain("prompt.tags")
    expect(options).not.toMatch(/<button[^>]*class="reusable-prompt-picker-option"/)
    expect(options).toMatch(/promptExcerpt\(prompt\.body\)/)
    expect(options).toMatch(/<details class="reusable-prompt-picker-prompt">[\s\S]*?reusable\.picker\.showFullPrompt[\s\S]*?<pre>\{prompt\.body\}<\/pre>/)
    expect(options).toMatch(/<Show when=\{prompt\.useHistory\.length > 0\}>[\s\S]*?<details class="reusable-prompt-picker-history">[\s\S]*?reusable\.picker\.useHistory[\s\S]*?prompt\.useHistory[\s\S]*?<\/details>[\s\S]*?<\/Show>/)
    expect(options).toContain("[...prompt.useHistory].reverse()")
    expect(options).toMatch(/<Show when=\{prompt\.useHistory\.length === 0\}>[\s\S]*?reusable\.picker\.notUsedYet/)
    expect(options.indexOf('props.t("reusable.panel.use")')).toBeLessThan(options.indexOf('props.t("reusable.panel.edit")'))
    expect(options.indexOf('props.t("reusable.panel.edit")')).toBeLessThan(options.indexOf('props.t("reusable.panel.delete")'))
    expect(invocation).toContain("PromptEditor")
    expect(invocation).toContain('props.api.update({')
    expect(invocation).toContain('props.api.delete({')
    expect(invocation).toContain("new Intl.DateTimeFormat(props.locale")
    const card = styles.match(/\.reusable-prompt-picker-option\s*\{([^}]+)\}/)?.[1] ?? ""
    for (const rule of ["display: flex", "flex-direction: column", "height: auto", "white-space: normal", "text-align: left", "gap: 12px", "padding: 12px",
      "border: 1px solid var(--v2-border-border-muted)", "border-radius: 8px", "background: var(--v2-background-bg-layer-02)"]) {
      expect(card).toContain(rule)
    }
    expect(styles).toMatch(/\.reusable-prompt-picker-option-tags\s*\{[^}]*flex-wrap:\s*wrap/)
    expect(styles).toMatch(/\.reusable-prompt-picker-history\s*\{[^}]*border-top:\s*1px solid var\(--v2-border-border-muted\)/)
    expect(styles).toMatch(/\.reusable-prompt-picker-option-excerpt\s*\{[^}]*overflow-wrap:\s*anywhere/)
  })

  it("uses host controls for supported text, choice, and action controls", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const invocation = source("../src/reusable-prompts/ui/invocation.tsx")
    expect(manager).toContain("ui.TextInput")
    expect(manager).toContain("ui.Select")
    expect(manager).toContain("ui.Button")
    expect(manager).toContain('variant="danger"')
    expect(manager).toContain('variant="contrast"')
    expect(invocation).toContain("ui.Button")
    expect(manager).not.toMatch(/<button|<input|<select/)
    expect(invocation.match(/<input\b/g)).toHaveLength(1)
    expect(invocation).toMatch(/<input[\s\S]*?type="search"/)
    expect(invocation).not.toMatch(/<select|ui\.Select|ui\.TextInput/)
    expect(invocation).toContain("<textarea")
  })

  it("inherits host typography and uses reduced-motion-safe panel layouts", () => {
    const managerStyles = source("../src/reusable-prompts/ui/reusable-prompts.css")
    const invocationStyles = source("../src/reusable-prompts/ui/invocation.css")
    expect(managerStyles).not.toMatch(/font-size:\s*(?:10|11|12)(?:px|\.5px)/)
    expect(invocationStyles).not.toMatch(/font-size:\s*(?:10|11|12)(?:px|\.5px)/)
    expect(invocationStyles).toMatch(/@container/)
    expect(invocationStyles).toMatch(/prefers-reduced-motion:\s*reduce/)
  })
})
