import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { translate } from "../src/i18n"
import { filterPrompts, listPromptTags } from "../src/reusable-prompts/ui/filter"
import { tagFilterOption, tagFromFilterOption } from "../src/ui/tag-filter"
import { isPromptTitleValid } from "../src/reusable-prompts/ui/manager"
import { newestUseFirst } from "../src/reusable-prompts/ui/prompt-card"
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
  it("composes the same card and library state in both surfaces, with a separate Settings filter row", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const picker = source("../src/reusable-prompts/ui/invocation.tsx")
    for (const surface of [manager, picker]) {
      expect(surface).toContain("<ReusablePromptCard")
      expect(surface).toContain("createReusablePromptLibrary(props)")
    }
    expect(manager).toMatch(/<PromptToolbar[\s\S]*?<\/PromptToolbar>\s*<div class="reusable-prompts-filters toolkit-prompt-filters">/)
    expect(picker).not.toMatch(/data-slot="(?:search-list|text-input-v2)/)
  })

  it("uses canonical API types and passes revisions to updates and deletes", () => {
    const library = source("../src/reusable-prompts/ui/library.ts")
    expect(library).toMatch(/import type\s*\{\s*PromptDraft,\s*PromptLibrarySnapshot,\s*PromptRecord\s*\}\s*from\s*"\.\.\/types"/)
    expect(library).toMatch(/api\.update\(\{[\s\S]*?id:[\s\S]*?revision:[\s\S]*?draft/)
    expect(library).toMatch(/api\.delete\(\{[\s\S]*?id:[\s\S]*?revision:/)
    expect(library).toContain("props.confirm")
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
    const library = source("../src/reusable-prompts/ui/library.ts")
    expect(library).toContain('setFormError(props.t("reusable.error.saveFailed"))')
    expect(manager).toMatch(/<Show when={library\.actionError\(\)}>[\s\S]*?onClick=\{\(\) => void library\.refresh\(\)\}/)
    expect(manager).toMatch(/<Show when={props\.error}>[\s\S]*?onClick=\{props\.onReload\}/)
    expect(manager).toContain('props.t("reusable.panel.retry")')
    expect(manager).not.toContain("error.message")
  })

  it("offers search, exact-tag filtering, use, edit, delete, and all documented list states", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const combined = manager + source("../src/reusable-prompts/ui/library.ts") + source("../src/reusable-prompts/ui/prompt-card.tsx")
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
      expect(combined).toContain(`"${key}"`)
    }
    expect(manager).not.toMatch(/props\.t\([^)]*"(?:panel|form|error|confirm)\./)
    expect(manager).toContain("onUse")
    expect(manager).toContain("role=\"alert\"")
    expect(manager).toContain("role=\"status\"")
  })

  it("maps invalid, unreadable, and unsafe files to distinct issue messages", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const library = source("../src/reusable-prompts/ui/library.ts")
    const mapping = library.match(/const issueTranslationKeys = \{([\s\S]*?)\n\}/)?.[1] ?? ""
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
    expect(manager).toContain("error={props.library.formError()}")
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

  it("groups the title and tag fields in a responsive 70/30 row for create and edit", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const editor = manager.slice(manager.indexOf('<form class="reusable-prompts-form"'))
    const identityStart = editor.indexOf('<div class="reusable-prompts-identity-fields">')
    const bodyStart = editor.indexOf('<label class="reusable-prompts-field reusable-prompts-body-field">')
    const identity = editor.slice(identityStart, bodyStart)
    const styles = source("../src/reusable-prompts/ui/reusable-prompts.css")
    const identityRule = styles.match(/\.reusable-prompts-identity-fields\s*\{([^}]+)\}/)?.[1] ?? ""

    expect(identityStart).toBeGreaterThanOrEqual(0)
    expect(bodyStart).toBeGreaterThan(identityStart)
    expect(identity).toContain('props.t("reusable.form.title")')
    expect(identity).toContain('props.t("reusable.form.tags")')
    expect(identityRule).toMatch(/display:\s*grid/)
    expect(identityRule).toMatch(/grid-template-columns:\s*minmax\(0,\s*7fr\)\s+minmax\(0,\s*3fr\)/)
    expect(styles).toMatch(/@container \(max-width:\s*460px\)\s*\{[\s\S]*?\.reusable-prompts-identity-fields\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/)
  })

  it("makes the prompt body the main writing area and separates it without nested cards", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const styles = source("../src/reusable-prompts/ui/reusable-prompts.css")
    const bodyField = manager.match(/<label class="reusable-prompts-field reusable-prompts-body-field">([\s\S]*?)<\/label>/)?.[1] ?? ""
    const bodyRule = styles.match(/\.reusable-prompts-body-field\s*\{([^}]+)\}/)?.[1] ?? ""
    const bodyTextareaRule = styles.match(/\.reusable-prompts-field > textarea\s*\{([^}]+)\}/)?.[1] ?? ""
    const variablesRule = styles.match(/\.reusable-prompts-variables\s*\{([^}]+)\}/)?.[1] ?? ""

    expect(bodyField).toContain('props.t("reusable.form.body")')
    expect(bodyField).toContain("<textarea")
    expect(bodyRule).toMatch(/border-block-start:\s*1px solid var\(--v2-border-border-muted\)/)
    expect(bodyRule).toMatch(/padding-block-start:\s*12px/)
    expect(bodyTextareaRule).toMatch(/min-height:\s*220px/)
    expect(variablesRule).toMatch(/border-block-start:\s*1px solid var\(--v2-border-border-muted\)/)
    expect(variablesRule).not.toMatch(/background:|border-radius:|padding:\s*12px/)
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

  it("lets search grow while pinning the tag selector right and stacking filters narrowly", () => {
    const styles = source("../src/ui/prompt-surfaces.css")
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const scheduled = source("../src/scheduled-prompts/ui/panel.tsx")
    const filters = styles.match(/\.toolkit-prompt-filters\s*\{([^}]+)\}/)?.[1] ?? ""
    const secondControl = styles.match(/\.toolkit-prompt-filters > :last-child\s*\{([^}]+)\}/)?.[1] ?? ""

    expect(filters).toMatch(/display:\s*grid/)
    expect(filters).toMatch(/width:\s*100%/)
    expect(filters).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(140px,\s*220px\)/)
    expect(secondControl).toMatch(/justify-self:\s*stretch/)
    expect(secondControl).not.toMatch(/max-width:\s*220px/)
    expect(styles).toMatch(/@container \(max-width:\s*460px\)\s*\{[^}]*\.toolkit-prompt-filters\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/)
    expect(manager).toContain('class="reusable-prompts-filters toolkit-prompt-filters"')
    expect(scheduled).toContain('class="scheduled-prompts-filters toolkit-prompt-filters"')
  })

  it("keeps the All tags selection visible with a non-empty shared select value", () => {
    const allTags = tagFilterOption("")
    const research = tagFilterOption("Research")

    expect(allTags).not.toBe("")
    expect(tagFromFilterOption(allTags)).toBe("")
    expect(tagFromFilterOption(research)).toBe("Research")
    expect(tagFilterOption("all")).not.toBe(allTags)
  })

  it("keeps saved prompt cards concise and aligned with scheduled prompt cards", () => {
    const reusable = source("../src/reusable-prompts/ui/prompt-card.tsx")
    const scheduled = source("../src/scheduled-prompts/ui/panel.tsx")
    const reusableStyles = source("../src/reusable-prompts/ui/reusable-prompts.css")
    for (const surface of [reusable, scheduled]) {
      for (const part of ["PromptCard", "PromptActions", "PromptDisclosure", "PromptHistory"]) {
        expect(surface).toContain(`<${part}`)
      }
    }
    expect(reusable).toContain("promptExcerpt(props.prompt.body)")
    expect(reusable).toContain("<Show when={props.onUse}>")
    for (const surface of [reusable, scheduled]) expect(surface).toContain("size={promptCardActionSize}")
    expect(reusableStyles).not.toMatch(/\.reusable-prompts-primary|\.reusable-prompts (?:button|input|select)\b/)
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
    expect(styles).toMatch(/\[role="dialog"\]:has\(\.reusable-prompt-picker\)\s+\[data-slot="dialog-header"\]\s*\{[^}]*clip-path:\s*inset\(50%\)/)
  })

  it("provides a localized inline search and a named, resettable exact tag group", () => {
    const invocation = source("../src/reusable-prompts/ui/invocation.tsx")
    expect(invocation).toContain('<props.ui.Icon name="magnifying-glass"')
    expect(invocation).not.toMatch(/data-(?:component|slot)=/)
    expect(invocation).toContain('aria-label={props.t("reusable.picker.search")}')
    expect(invocation).toContain('placeholder={props.t("reusable.picker.search")}')
    expect(invocation).toContain("setQuery(event.currentTarget.value)")
    expect(invocation).toContain('aria-label={props.t("reusable.picker.tagFilter")}')
    expect(invocation).toContain('props.t("reusable.picker.allTags")')
    expect(invocation).toContain("aria-pressed={library.activeTag() === tag}")
    expect(invocation).toContain("setActiveTag(tag)")
  })

  it("matches native selector autofocus without boxing the search input in standard themes", () => {
    const invocation = source("../src/reusable-prompts/ui/invocation.tsx")
    const styles = source("../src/reusable-prompts/ui/invocation.css")
    expect(invocation).toMatch(/type="search"\s+autofocus/)
    expect(styles).toMatch(/@media \(forced-colors: none\)\s*\{\s*\.reusable-prompt-picker-search > input:focus-visible\s*\{[^}]*outline:\s*none/)
    expect(styles).not.toMatch(/\.reusable-prompt-picker-search:focus-within/)
    expect(styles).toMatch(/@media \(forced-colors: active\)\s*\{\s*\.reusable-prompt-picker-search > input:focus-visible\s*\{[^}]*outline:\s*2px solid Highlight/)
  })

  it("uses the native compact selector search spacing and full-width hairline", () => {
    const styles = source("../src/reusable-prompts/ui/invocation.css")
    expect(styles).toMatch(/\.reusable-prompt-picker-search\s*\{[^}]*gap:\s*6px;[^}]*margin-inline:\s*-1rem;[^}]*padding:\s*6px 12px 2px;/)
    expect(styles).toMatch(/\.reusable-prompt-picker-search::after\s*\{[^}]*grid-column:\s*1 \/ -1;[^}]*height:\s*1px;[^}]*margin-inline:\s*-12px;[^}]*background:\s*var\(--v2-border-border-base\);[^}]*transform:\s*scaleY\(0\.5\)/)
  })

  it("renders picker cards with explicit actions, prompt disclosure, and usage history", () => {
    const options = source("../src/reusable-prompts/ui/prompt-card.tsx")
    const useLabelPosition = options.indexOf('props.t("reusable.panel.use")')
    const editLabelPosition = options.indexOf('props.t("reusable.panel.edit")')
    const useButton = options.slice(options.lastIndexOf("<props.ui.Button", useLabelPosition), options.indexOf("</props.ui.Button>", useLabelPosition))
    const editButton = options.slice(options.lastIndexOf("<props.ui.Button", editLabelPosition), options.indexOf("</props.ui.Button>", editLabelPosition))

    expect(options).toContain("<PromptCard")
    expect(options).toContain("prompt.title")
    expect(options).toContain("prompt.tags")
    expect(options).not.toMatch(/<PromptCard[^>]*onClick/)
    expect(options).toMatch(/promptExcerpt\(props\.prompt\.body\)/)
    expect(options).toMatch(/<PromptDisclosure[^>]*showLabel=[\s\S]*?hideLabel=[\s\S]*?\{props\.prompt\.body\}/)
    expect(options).toMatch(/<PromptHistory[^>]*reusable\.picker\.useHistory[\s\S]*?reusable\.picker\.notUsedYet/)
    expect(newestUseFirst([
      "2026-12-01T10:00:00.000Z", "2026-12-03T10:00:00.000Z", "2026-12-02T10:00:00.000Z",
    ])).toEqual([
      "2026-12-03T10:00:00.000Z", "2026-12-02T10:00:00.000Z", "2026-12-01T10:00:00.000Z",
    ])
    expect(useButton).toMatch(/variant="neutral"/)
    expect(editButton).toMatch(/variant="neutral"/)
    expect(useButton).toMatch(/size=\{promptCardActionSize\}/)
    expect(editButton).toMatch(/size=\{promptCardActionSize\}/)
    const useEditGroup = options.match(/<PromptActions[^>]*>([\s\S]*?)<\/PromptActions>/)?.[1] ?? ""
    expect(useEditGroup.indexOf('props.t("reusable.panel.use")')).toBeGreaterThanOrEqual(0)
    expect(useEditGroup.indexOf('props.t("reusable.panel.edit")')).toBeGreaterThan(useEditGroup.indexOf('props.t("reusable.panel.use")'))
    expect(useButton).toContain("props.onUse?.(props.prompt)")
    expect(editButton).toContain("props.library.openEdit")
    expect(options.indexOf('props.t("reusable.panel.use")')).toBeLessThan(options.indexOf('props.t("reusable.panel.edit")'))
    expect(options.indexOf('props.t("reusable.panel.edit")')).toBeLessThan(options.indexOf('props.t("reusable.panel.delete")'))
    expect(options).toContain("new Intl.DateTimeFormat")
  })

  it("uses host controls for supported text, choice, and action controls", () => {
    const manager = source("../src/reusable-prompts/ui/manager.tsx")
    const invocation = source("../src/reusable-prompts/ui/invocation.tsx")
    const surfaces = source("../src/ui/prompt-surfaces.tsx")
    expect(manager).toContain("ui.TextInput")
    expect(surfaces).toContain("ui.Select")
    expect(manager).toContain("ui.Button")
    expect(source("../src/reusable-prompts/ui/prompt-card.tsx")).toContain('variant="danger"')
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
    expect(managerStyles).toMatch(/@container/)
    expect(`${managerStyles}\n${invocationStyles}`).not.toMatch(/animation:|transition:|scroll-behavior:\s*smooth/)
  })
})
