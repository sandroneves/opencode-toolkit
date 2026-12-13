import { For, Show, createEffect, createMemo, createSignal } from "solid-js"
import type { JSX } from "solid-js"
import type { DialogHandle, MountedSession } from "@opencode/plugin/gui"
import type { ReusablePromptsApi } from "../contract"
import { promptVariables, renderPrompt } from "../core"
import { missingPromptVariables, promptOriginMatches } from "../invocation"
import type { PromptOrigin } from "../invocation"
import type { PromptRecord } from "../types"
import { filterPrompts, listPromptTags } from "./filter"

export type PromptInvocationTranslator = (
  key: string,
  variables?: Record<string, string | number>,
) => string

export interface PromptPickerProps {
  api: ReusablePromptsApi
  origin: PromptOrigin
  currentSession: () => MountedSession | undefined
  t: PromptInvocationTranslator
  onSelect: (prompt: PromptRecord) => void
  onRouteChange: () => void
  dismiss?: () => void
}

function usePromptPickerData(props: PromptPickerProps) {
  const [prompts, setPrompts] = createSignal<PromptRecord[]>([])
  const [loading, setLoading] = createSignal(true)
  const [failed, setFailed] = createSignal(false)
  const [query, setQuery] = createSignal("")
  const [activeTag, setActiveTag] = createSignal("")
  const [requestID, setRequestID] = createSignal(0)
  let routeCancelled = false

  const filteredPrompts = createMemo(() => filterPrompts(prompts(), query(), activeTag()))
  const sortedPrompts = createMemo(() => filterPrompts(prompts(), "", undefined))
  const tags = createMemo(() => listPromptTags(prompts()))

  const load = async () => {
    const request = requestID() + 1
    setRequestID(request)
    setLoading(true)
    setFailed(false)
    try {
      const snapshot = await props.api.list()
      if (request === requestID()) setPrompts(snapshot.prompts)
    } catch {
      if (request === requestID()) setFailed(true)
    } finally {
      if (request === requestID()) setLoading(false)
    }
  }

  createEffect(() => {
    if (routeCancelled) return
    const current = props.currentSession()
    if (promptOriginMatches(props.origin, current)) return

    routeCancelled = true
    props.onRouteChange()
    props.dismiss?.()
  })

  void load()

  return {
    prompts,
    loading,
    failed,
    query,
    setQuery,
    activeTag,
    setActiveTag,
    filteredPrompts,
    sortedPrompts,
    tags,
    load,
  }
}

export function PromptPicker(props: PromptPickerProps) {
  const {
    prompts,
    loading,
    failed,
    query,
    setQuery,
    activeTag,
    setActiveTag,
    filteredPrompts,
    tags,
    load,
  } = usePromptPickerData(props)

  return (
    <section class="reusable-prompt-picker" aria-label={props.t("reusable.picker.title")}>
      <header class="reusable-prompt-picker-header">
        <h2>{props.t("reusable.picker.title")}</h2>
        <p>{props.t("reusable.picker.description")}</p>
      </header>

      <div class="reusable-prompt-picker-filters">
        <label>
          <span>{props.t("reusable.picker.search")}</span>
          <input
            type="search"
            value={query()}
            onInput={(event) => setQuery(event.currentTarget.value)}
          />
        </label>
        <label>
          <span>{props.t("reusable.picker.tagFilter")}</span>
          <select value={activeTag()} onChange={(event) => setActiveTag(event.currentTarget.value)}>
            <option value="">{props.t("reusable.picker.allTags")}</option>
            <For each={tags()}>{(tag) => <option value={tag}>{tag}</option>}</For>
          </select>
        </label>
      </div>

      <Show when={loading()}>
        <p class="reusable-prompt-picker-status" role="status">{props.t("reusable.panel.loading")}</p>
      </Show>
      <Show when={failed()}>
        <div class="reusable-prompt-picker-error" role="alert">
          <p>{props.t("reusable.picker.loadFailed")}</p>
          <button type="button" onClick={() => void load()}>{props.t("reusable.panel.retry")}</button>
        </div>
      </Show>
      <Show when={!loading() && !failed() && prompts().length === 0}>
        <p class="reusable-prompt-picker-status" role="note">{props.t("reusable.picker.empty")}</p>
      </Show>
      <Show when={!loading() && !failed() && prompts().length > 0 && filteredPrompts().length === 0}>
        <p class="reusable-prompt-picker-status" role="note">{props.t("reusable.picker.noMatches")}</p>
      </Show>
      <ol class="reusable-prompt-picker-list" aria-busy={loading()}>
        <For each={filteredPrompts()}>
          {(prompt) => (
            <li>
              <button
                type="button"
                class="reusable-prompt-picker-option"
                disabled={loading() || failed()}
                onClick={() => props.onSelect(prompt)}
              >
                <span class="reusable-prompt-picker-option-title">{prompt.title}</span>
                <Show when={prompt.tags.length > 0}>
                  <span class="reusable-prompt-picker-option-tags">
                    <For each={prompt.tags}>{(tag) => <span>{tag}</span>}</For>
                  </span>
                </Show>
              </button>
            </li>
          )}
        </For>
      </ol>
    </section>
  )
}

export function PromptCompactPicker(props: PromptPickerProps) {
  const { sortedPrompts, loading, failed, load } = usePromptPickerData(props)

  return (
    <section class="reusable-prompt-compact-picker" aria-label={props.t("reusable.picker.title")}>
      <header class="reusable-prompt-compact-picker-header">
        <h2>{props.t("reusable.picker.title")}</h2>
      </header>

      <Show when={loading()}>
        <p class="reusable-prompt-picker-status" role="status">{props.t("reusable.panel.loading")}</p>
      </Show>
      <Show when={failed()}>
        <div class="reusable-prompt-picker-error" role="alert">
          <p>{props.t("reusable.picker.loadFailed")}</p>
          <button type="button" onClick={() => void load()}>{props.t("reusable.panel.retry")}</button>
        </div>
      </Show>
      <Show when={!loading() && !failed() && sortedPrompts().length === 0}>
        <p class="reusable-prompt-picker-status" role="note">{props.t("reusable.picker.empty")}</p>
      </Show>
      <ol class="reusable-prompt-picker-list" aria-busy={loading()}>
        <For each={sortedPrompts()}>
          {(prompt) => (
            <li>
              <button
                type="button"
                class="reusable-prompt-picker-option"
                disabled={loading() || failed()}
                onClick={() => props.onSelect(prompt)}
              >
                <span class="reusable-prompt-picker-option-title">{prompt.title}</span>
              </button>
            </li>
          )}
        </For>
      </ol>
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
  }
  dialog: DialogHandle
  prompt: PromptRecord
  origin: PromptOrigin
  currentSession: () => MountedSession | undefined
  t: PromptInvocationTranslator
  onRouteChange: () => void
  onInsert: (text: string) => void
}

export function PromptVariableForm(props: PromptVariableFormProps) {
  const variables = promptVariables(props.prompt.body)
  const [values, setValues] = createSignal<Record<string, string>>({})
  const [invalid, setInvalid] = createSignal(false)
  const missingVariables = createMemo(() => missingPromptVariables(variables, values()))
  const fieldID = (index: number) => `reusable-prompt-variable-${index}`
  const errorID = (index: number) => `${fieldID(index)}-error`
  const isMissing = (name: string) => invalid() && missingVariables().includes(name)
  let summaryRef: HTMLDivElement | undefined
  let routeCancelled = false

  createEffect(() => {
    if (routeCancelled) return
    const current = props.currentSession()
    if (promptOriginMatches(props.origin, current)) return

    routeCancelled = true
    props.onRouteChange()
    props.dialog.close()
  })

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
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
          <div class="reusable-prompt-variable-actions">
            <button type="submit">{props.t("reusable.variables.insert")}</button>
            <button type="button" onClick={() => props.dialog.close()}>
              {props.t("reusable.variables.cancel")}
            </button>
          </div>
        </form>
      </section>
    </props.ui.Dialog>
  )
}
