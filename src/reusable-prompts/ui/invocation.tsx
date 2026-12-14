import { For, Show, createEffect, createMemo, createSignal, createUniqueId } from "solid-js"
import type { JSX } from "solid-js"
import type { DialogHandle, MountedSession } from "@opencode/plugin/gui"
import { promptVariables, renderPrompt } from "../core"
import { createPromptRouteMonitor, missingPromptVariables } from "../invocation"
import type { PromptOrigin } from "../invocation"
import type { PromptRecord } from "../types"
import { createReusablePromptLibrary, promptIssueKey } from "./library"
import type { PromptLibraryApi, PromptManagerTranslator, ReusablePromptChanges } from "./library"
import { ReusablePromptEditor } from "./manager"
import type { ReusablePromptsManagerProps } from "./manager"
import { ReusablePromptCard } from "./prompt-card"

export type PromptInvocationTranslator = PromptManagerTranslator
export { promptExcerpt } from "./prompt-card"

export interface PromptPickerProps {
  ui: ReusablePromptsManagerProps["ui"] & {
    Icon(props: { name: "magnifying-glass" }): JSX.Element
  }
  api: PromptLibraryApi
  changes?: ReusablePromptChanges
  origin: PromptOrigin
  locale: string
  currentSession: () => MountedSession | undefined
  activeTab: () => string | undefined
  t: PromptInvocationTranslator
  confirm: NonNullable<ReusablePromptsManagerProps["confirm"]>
  onSelect: (prompt: PromptRecord) => void
  canUse?: () => boolean
  onRouteChange: () => void
  dismiss?: () => void
  hideHeader?: boolean
}

function watchPromptRoute(
  origin: PromptOrigin,
  currentSession: () => MountedSession | undefined,
  activeTab: () => string | undefined,
  onRouteChange: () => void,
  dismiss: () => void,
): void {
  const monitor = createPromptRouteMonitor(origin, onRouteChange, dismiss)
  createEffect(() => {
    monitor.routeChanged(currentSession(), activeTab())
  })
}

export function PromptPicker(props: PromptPickerProps) {
  const library = createReusablePromptLibrary(props)
  const tags = () => {
    const selected = library.activeTag()
    const tags = library.tags()
    return selected && !tags.includes(selected) ? ["", ...tags, selected] : ["", ...tags]
  }
  watchPromptRoute(
    props.origin,
    props.currentSession,
    props.activeTab,
    props.onRouteChange,
    () => props.dismiss?.(),
  )

  return (
    <section
      class="reusable-prompt-picker"
      aria-label={props.hideHeader ? undefined : props.t("reusable.picker.title")}
      aria-busy={library.loading() || library.saving() || Boolean(library.deletingID())}
    >
      <div class="reusable-prompt-picker-search">
        <span class="reusable-prompt-picker-search-icon" aria-hidden="true">
          <props.ui.Icon name="magnifying-glass" />
        </span>
        <input
          type="search"
          autofocus
          aria-label={props.t("reusable.picker.search")}
          placeholder={props.t("reusable.picker.search")}
          value={library.query()}
          disabled={Boolean(library.editor())}
          onInput={(event) => library.setQuery(event.currentTarget.value)}
        />
      </div>

      <Show when={library.actionError()}>
        <div class="reusable-prompts-error" role="alert">
          <p>{library.actionError()}</p>
          <props.ui.Button disabled={library.loading()} onClick={() => void library.refresh()}>
            {props.t("reusable.panel.retry")}
          </props.ui.Button>
        </div>
      </Show>
      <ReusablePromptEditor ui={props.ui} library={library} t={props.t} />
      <div class="reusable-prompt-picker-results" hidden={Boolean(library.editor())}>
        <Show when={tags().length > 1}>
          <div class="reusable-prompt-picker-filters" role="group" aria-label={props.t("reusable.picker.tagFilter")}>
            <For each={tags()}>
              {(tag) => (
                <button type="button" aria-pressed={library.activeTag() === tag} onClick={() => library.setActiveTag(tag)}>
                  {tag || props.t("reusable.picker.allTags")}
                </button>
              )}
            </For>
          </div>
        </Show>
        <Show when={library.loading()}>
          <p class="reusable-prompts-status" role="status">{props.t("reusable.panel.loading")}</p>
        </Show>
        <Show when={library.loadFailed()}>
          <div class="reusable-prompts-error" role="alert">
            <p>{props.t("reusable.picker.loadFailed")}</p>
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
                <li><span>{props.t(promptIssueKey(issue.code))}</span> <code>{issue.id}.md</code></li>
              )}</For>
            </ul>
          </section>
        </Show>
        <Show when={library.loaded() && !library.loading() && !library.loadFailed() && library.filteredPrompts().length === 0}>
          <p class="reusable-prompts-status" role="note">
            {props.t(library.snapshot.prompts.length ? "reusable.picker.noMatches" : "reusable.picker.empty")}
          </p>
        </Show>
        <ol class="reusable-prompts-list">
          <For each={library.filteredPrompts()}>{(prompt) => (
            <li>
              <ReusablePromptCard prompt={prompt} ui={props.ui} t={props.t} locale={props.locale}
                library={library} onUse={props.onSelect} canUse={props.canUse} />
            </li>
          )}</For>
        </ol>
      </div>
    </section>
  )
}

export interface PromptVariableFormProps {
  ui: {
    Dialog(props: {
      title: string
      description?: string
      size?: "fit" | "normal" | "large" | "x-large"
      children?: JSX.Element
    }): JSX.Element
    Button(props: { children: JSX.Element; onClick?(event: MouseEvent): void; type?: "button" | "submit"; variant?: "neutral" | "contrast" | "danger" | "ghost" | "ghost-muted"; disabled?: boolean; busy?: boolean; class?: string }): JSX.Element
  }
  dialog: DialogHandle
  prompt: PromptRecord
  origin: PromptOrigin
  currentSession: () => MountedSession | undefined
  activeTab: () => string | undefined
  t: PromptInvocationTranslator
  onRouteChange: () => void
  onInsert: (text: string) => void
  canUse?: () => boolean
}

export function PromptVariableForm(props: PromptVariableFormProps) {
  const variables = promptVariables(props.prompt.body)
  const [values, setValues] = createSignal<Record<string, string>>({})
  const [invalid, setInvalid] = createSignal(false)
  const reasonID = createUniqueId()
  const unavailable = () => props.canUse?.() === false
  const missingVariables = createMemo(() => missingPromptVariables(variables, values()))
  const fieldID = (index: number) => `reusable-prompt-variable-${index}`
  const errorID = (index: number) => `${fieldID(index)}-error`
  const isMissing = (name: string) => invalid() && missingVariables().includes(name)
  let summaryRef: HTMLDivElement | undefined
  watchPromptRoute(props.origin, props.currentSession, props.activeTab, props.onRouteChange, () => props.dialog.close())

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    if (unavailable()) return
    const currentValues = values()
    if (missingPromptVariables(variables, currentValues).length > 0) {
      setInvalid(true)
      queueMicrotask(() => summaryRef?.focus())
      return
    }

    try {
      props.onInsert(renderPrompt(props.prompt.body, currentValues))
    } catch {
      setInvalid(true)
      queueMicrotask(() => summaryRef?.focus())
    }
  }

  return (
    <props.ui.Dialog
      title={props.t("reusable.variables.title")}
      description={props.t("reusable.variables.description")}
      size="large"
    >
      <section class="reusable-prompt-variable-form">
        <form novalidate onSubmit={submit}>
          <Show when={invalid() && missingVariables().length > 0}>
            <div
              ref={summaryRef}
              class="reusable-prompt-variable-summary"
              role="alert"
              tabIndex={-1}
            >
              <p>{props.t("reusable.variables.invalid")}</p>
              <ul>
                <For each={missingVariables()}>
                  {(name) => (
                    <li>
                      <a href={`#${fieldID(variables.indexOf(name))}`}>{`{{${name}}}`}</a>
                    </li>
                  )}
                </For>
              </ul>
            </div>
          </Show>
          <For each={variables}>
            {(name, index) => (
              <div class="reusable-prompt-variable-field">
                <label for={fieldID(index())}>
                  <span>
                    <code>{`{{${name}}}`}</code>
                    <span class="reusable-prompt-variable-required">{props.t("reusable.variables.required")}</span>
                  </span>
                </label>
                <textarea
                  id={fieldID(index())}
                  required
                  autofocus={index() === 0}
                  value={values()[name] ?? ""}
                  aria-invalid={isMissing(name)}
                  aria-describedby={isMissing(name) ? errorID(index()) : undefined}
                  onInput={(event) => setValues((current) => ({
                    ...current,
                    [name]: event.currentTarget.value,
                  }))}
                />
                <Show when={isMissing(name)}>
                  <span id={errorID(index())} class="reusable-prompt-variable-field-error">
                    {props.t("reusable.variables.invalid")}
                  </span>
                </Show>
              </div>
            )}
          </For>
          <div class="reusable-prompt-variable-actions" role="group" aria-describedby={unavailable() ? reasonID : undefined}>
            <props.ui.Button type="submit" variant="contrast" disabled={unavailable()}>{props.t("reusable.variables.insert")}</props.ui.Button>
            <props.ui.Button onClick={() => props.dialog.close()}>
              {props.t("reusable.variables.cancel")}
            </props.ui.Button>
          </div>
          <Show when={unavailable()}>
            <p class="reusable-prompts-status" id={reasonID} role="status">{props.t("reusable.panel.useUnavailable")}</p>
          </Show>
        </form>
      </section>
    </props.ui.Dialog>
  )
}
