import { For, Show, createMemo, createSignal, createUniqueId, onMount } from "solid-js"
import type { UiButtonProps, UiSelectProps, UiTextInputProps } from "@opencode/plugin/gui"
import type { JSX } from "solid-js"
import { PromptCreateButton, PromptToolbar } from "../../ui/prompt-surfaces"
import { promptVariables } from "../core"
import type { PromptDraft, PromptRecord } from "../types"
import { createReusablePromptLibrary, promptIssueKey, promptTagFromOption, promptTagOption } from "./library"
import type { PromptLibraryApi, PromptManagerTranslator, ReusablePromptChanges } from "./library"
import { ReusablePromptCard } from "./prompt-card"

export type { PromptLibraryApi, PromptManagerTranslator } from "./library"

export function isPromptTitleValid(title: string): boolean {
  return title.trim().length > 0
}

export interface ReusablePromptsManagerProps {
  ui: {
    TextInput(props: UiTextInputProps): JSX.Element
    Select(props: UiSelectProps): JSX.Element
    Button(props: UiButtonProps): JSX.Element
  }
  api: PromptLibraryApi
  changes?: ReusablePromptChanges
  locale: string
  t: PromptManagerTranslator
  hideHeader?: boolean
  onUse?: (prompt: PromptRecord) => void
  canUse?: () => boolean
  confirm?: (message: string) => boolean | Promise<boolean>
}

export function ReusablePromptsManager(props: ReusablePromptsManagerProps) {
  const library = createReusablePromptLibrary(props)
  const total = () => library.snapshot.prompts.length
  // Retain a selected tag across edits even if the last matching prompt changes.
  const tagChoices = () => {
    const selected = library.activeTag()
    const tags = library.tags()
    return selected && !tags.includes(selected) ? [...tags, selected] : tags
  }

  return (
    <section
      class="reusable-prompts"
      classList={{ "reusable-prompts-settings": props.hideHeader }}
      aria-label={props.t("reusable.panel.title")}
      aria-busy={library.loading() || library.saving() || Boolean(library.deletingID())}
    >
      <Show when={!props.hideHeader}>
        <header class="reusable-prompts-header">
          <h1>{props.t("reusable.panel.title")}</h1>
          <p>{props.t("reusable.panel.description")}</p>
        </header>
      </Show>

      <Show when={library.loading()}>
        <p class="reusable-prompts-status" role="status">{props.t("reusable.panel.loading")}</p>
      </Show>
      <Show when={library.loadFailed()}>
        <div class="reusable-prompts-error" role="alert">
          <h2>{props.t("reusable.panel.failure")}</h2>
          <p>{props.t("reusable.error.loadFailed")}</p>
          <props.ui.Button disabled={library.loading()} onClick={() => void library.refresh()}>
            {props.t("reusable.panel.retry")}
          </props.ui.Button>
        </div>
      </Show>
      <Show when={library.actionError()}>
        <div class="reusable-prompts-error" role="alert">
          <p>{library.actionError()}</p>
          <props.ui.Button disabled={library.loading()} onClick={() => void library.refresh()}>
            {props.t("reusable.panel.retry")}
          </props.ui.Button>
        </div>
      </Show>
      <Show when={library.snapshot.issues.length > 0}>
        <section class="reusable-prompts-issues" role="status">
          <h2>{props.t("reusable.panel.issues")}</h2>
          <ul>
            <For each={library.snapshot.issues}>{(issue) => (
              <li>
                <span>{props.t(promptIssueKey(issue.code))}</span>
                <code>{issue.id}.md</code>
              </li>
            )}</For>
          </ul>
        </section>
      </Show>

      <ReusablePromptEditor ui={props.ui} library={library} t={props.t} />
      <Show when={library.loaded()}>
        <div class="reusable-prompts-collection" hidden={Boolean(library.editor())}>
          <PromptToolbar count={(
            <>
              {props.t(total() === 1 ? "reusable.panel.countOne" : "reusable.panel.count", { count: total() })}
              <Show when={library.query().trim() || library.activeTag()}>
                <span class="reusable-prompts-filtered-count">
                  {props.t("reusable.panel.filteredCount", { count: library.filteredPrompts().length })}
                </span>
              </Show>
            </>
          )}>
            <PromptCreateButton
              ui={props.ui}
              disabled={library.actionBlocked()}
              onClick={(event) => library.openCreate(event.currentTarget as HTMLElement)}
            >
              {props.t("reusable.panel.create")}
            </PromptCreateButton>
          </PromptToolbar>
          <div class="reusable-prompts-filters">
            <props.ui.TextInput
              type="search"
              label={props.t("reusable.panel.search")}
              placeholder={props.t("reusable.panel.search")}
              value={library.query()}
              onInput={library.setQuery}
            />
            <props.ui.Select
              label={props.t("reusable.panel.tagFilter")}
              value={promptTagOption(library.activeTag())}
              onChange={(option) => library.setActiveTag(promptTagFromOption(option))}
              options={[
                { value: promptTagOption(""), label: props.t("reusable.panel.allTags") },
                ...tagChoices().map((tag) => ({ value: promptTagOption(tag), label: tag })),
              ]}
            />
          </div>

          <Show when={!library.loading() && !library.loadFailed() && library.filteredPrompts().length === 0}>
            <div class="reusable-prompts-empty" role="note">
              <p>{props.t(total() ? "reusable.panel.noMatches" : "reusable.panel.empty")}</p>
            </div>
          </Show>
          <ol class="reusable-prompts-list">
            <For each={library.filteredPrompts()}>{(prompt) => (
              <li>
                <ReusablePromptCard prompt={prompt} ui={props.ui} t={props.t} locale={props.locale}
                  library={library} onUse={props.onUse} canUse={props.canUse} />
              </li>
            )}</For>
          </ol>
        </div>
      </Show>
    </section>
  )
}

export function ReusablePromptEditor(props: {
  ui: ReusablePromptsManagerProps["ui"]
  t: PromptManagerTranslator
  library: ReturnType<typeof createReusablePromptLibrary>
}) {
  return (
    <Show when={props.library.editor()} keyed>
      {(currentEditor) => (
        <PromptEditor
          prompt={currentEditor.mode === "edit" ? currentEditor.prompt : undefined}
          ui={props.ui}
          saving={props.library.saving()}
          blocked={props.library.actionBlocked()}
          reloading={props.library.loading()}
          error={props.library.formError()}
          t={props.t}
          onReload={() => void props.library.refresh()}
          onCancel={props.library.cancelEdit}
          onSave={(draft) => void props.library.save(draft)}
        />
      )}
    </Show>
  )
}

export interface PromptEditorProps {
  ui: ReusablePromptsManagerProps["ui"]
  prompt?: PromptRecord
  saving: boolean
  blocked?: boolean
  reloading: boolean
  error: string
  t: PromptManagerTranslator
  onCancel: () => void
  onReload: () => void
  onSave: (draft: PromptDraft) => void
}

export function PromptEditor(props: PromptEditorProps) {
  const [title, setTitle] = createSignal(props.prompt?.title ?? "")
  const [titleInvalid, setTitleInvalid] = createSignal(false)
  const [tags, setTags] = createSignal<string[]>([...(props.prompt?.tags ?? [])])
  const [tagInput, setTagInput] = createSignal("")
  const [body, setBody] = createSignal(props.prompt?.body ?? "")
  const variables = createMemo(() => promptVariables(body()))
  const titleID = createUniqueId()
  let editorRef: HTMLElement | undefined
  onMount(() => editorRef?.querySelector("input")?.focus())

  const addTag = () => {
    const value = tagInput().trim()
    setTagInput("")
    if (!value || tags().some((tag) => tag.trim().toLowerCase() === value.toLowerCase())) return
    setTags((current) => [...current, value])
  }

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (props.blocked) return
    if (!isPromptTitleValid(title())) {
      setTitleInvalid(true)
      return
    }
    const form = event.currentTarget as HTMLFormElement
    if (!form.reportValidity()) return

    const pendingTag = tagInput().trim()
    const nextTags = [...tags()]
    if (pendingTag && !nextTags.some((tag) => tag.trim().toLowerCase() === pendingTag.toLowerCase())) {
      nextTags.push(pendingTag)
    }
    props.onSave({
      title: title().trim(),
      tags: nextTags,
      body: body(),
    })
  }

  return (
    <section ref={editorRef} class="reusable-prompts-editor" aria-labelledby={titleID}>
      <header class="reusable-prompts-editor-head">
        <h2 id={titleID}>
          {props.t(props.prompt ? "reusable.form.edit" : "reusable.form.new")}
        </h2>
      </header>
      <Show when={props.error}>
        <div class="reusable-prompts-error" role="alert">
          <div>{props.error}</div>
          <props.ui.Button disabled={props.reloading} onClick={props.onReload}>
            {props.t("reusable.panel.retry")}
          </props.ui.Button>
        </div>
      </Show>
      <form class="reusable-prompts-form" onSubmit={submit}>
        <div class="reusable-prompts-field">
          <span aria-hidden="true">{props.t("reusable.form.title")}</span>
          <props.ui.TextInput
            label={props.t("reusable.form.title")}
            value={title()}
            onInput={(value) => {
              setTitle(value)
              if (isPromptTitleValid(value)) setTitleInvalid(false)
            }}
            invalid={titleInvalid() && !isPromptTitleValid(title())}
          />
          <Show when={titleInvalid() && !isPromptTitleValid(title())}>
            <span class="reusable-prompts-error" role="alert">
              {props.t("reusable.variables.invalid")}
            </span>
          </Show>
        </div>

        <div class="reusable-prompts-field">
          <span aria-hidden="true">{props.t("reusable.form.tags")}</span>
          <Show when={tags().length > 0}>
            <ul class="reusable-prompts-tag-list" aria-label={props.t("reusable.form.tags")}>
              <For each={tags()}>{(tag, index) => (
                <li>
                  <span>{tag}</span>
                  <props.ui.Button
                    variant="ghost-muted"
                    disabled={props.saving}
                    onClick={() => setTags((current) => current.filter((_, itemIndex) => itemIndex !== index()))}
                  >
                    {props.t("reusable.panel.delete")}: {tag}
                  </props.ui.Button>
                </li>
              )}</For>
            </ul>
          </Show>
          <props.ui.TextInput
            label={props.t("reusable.form.tags")}
            value={tagInput()}
            onInput={setTagInput}
            onSubmit={addTag}
          />
          <span class="reusable-prompts-hint">{props.t("reusable.form.tagHint")}</span>
        </div>

        <label class="reusable-prompts-field">
          <span>{props.t("reusable.form.body")}</span>
          <textarea
            name="body"
            required
            value={body()}
            onInput={(event) => setBody(event.currentTarget.value)}
          />
        </label>

        <Show when={variables().length > 0}>
          <section class="reusable-prompts-variables" aria-label={props.t("reusable.form.variables")}>
            <h3>{props.t("reusable.form.variables")}</h3>
            <ul>
              <For each={variables()}>{(variable) => <li><code>{`{{${variable}}}`}</code></li>}</For>
            </ul>
          </section>
        </Show>

        <div class="reusable-prompts-form-actions">
          <props.ui.Button type="submit" variant="contrast" busy={props.saving} disabled={props.saving || props.blocked}>
            {props.saving ? props.t("reusable.form.saving") : props.t("reusable.form.save")}
          </props.ui.Button>
          <props.ui.Button onClick={props.onCancel} disabled={props.saving}>
            {props.t("reusable.form.cancel")}
          </props.ui.Button>
        </div>
      </form>
    </section>
  )
}
