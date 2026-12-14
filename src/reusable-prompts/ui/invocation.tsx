import { For, Show, createEffect, createMemo, createSignal, onCleanup } from "solid-js"
import type { JSX } from "solid-js"
import type { DialogHandle, MountedSession } from "@opencode/plugin/gui"
import type { ReusablePromptsApi } from "../contract"
import { promptVariables, renderPrompt } from "../core"
import { createPromptRouteMonitor, missingPromptVariables } from "../invocation"
import type { PromptOrigin } from "../invocation"
import type { PromptDraft, PromptRecord } from "../types"
import { filterPrompts, listPromptTags } from "./filter"
import { PromptEditor } from "./manager"
import type { PromptEditorProps, ReusablePromptsManagerProps } from "./manager"

export type PromptInvocationTranslator = (
  key: string,
  variables?: Record<string, string | number>,
) => string

export function promptExcerpt(body: string): string {
  const text = body.replace(/\s+/g, " ").trim()
  const characters = Array.from(text)
  return characters.length > 160 ? `${characters.slice(0, 159).join("").trimEnd()}…` : text
}

export interface PromptPickerProps {
  ui: Pick<ReusablePromptsManagerProps["ui"], "Button" | "TextInput" | "Select"> & {
    Icon(props: { name: "magnifying-glass" }): JSX.Element
  }
  api: ReusablePromptsApi
  origin: PromptOrigin
  locale: string
  currentSession: () => MountedSession | undefined
  t: PromptInvocationTranslator
  confirm: NonNullable<ReusablePromptsManagerProps["confirm"]>
  onSelect: (prompt: PromptRecord) => void
  onRouteChange: () => void
  dismiss?: () => void
  hideHeader?: boolean
}

function watchPromptRoute(
  origin: PromptOrigin,
  currentSession: () => MountedSession | undefined,
  onRouteChange: () => void,
  dismiss: () => void,
): void {
  const monitor = createPromptRouteMonitor(origin, onRouteChange, dismiss)
  let initialCheckScheduled = false
  let disposed = false
  onCleanup(() => { disposed = true })

  createEffect(() => {
    const current = currentSession()
    if (!initialCheckScheduled) {
      initialCheckScheduled = true
      requestAnimationFrame(() => {
        if (!disposed) monitor.settleInitial(currentSession())
      })
      return
    }
    monitor.routeChanged(current)
  })
}

function usePromptPickerData(props: PromptPickerProps) {
  const [prompts, setPrompts] = createSignal<PromptRecord[]>([])
  const [loading, setLoading] = createSignal(true)
  const [failed, setFailed] = createSignal(false)
  const [query, setQuery] = createSignal("")
  const [activeTag, setActiveTag] = createSignal("")
  const [requestID, setRequestID] = createSignal(0)

  const filteredPrompts = createMemo(() => filterPrompts(prompts(), query(), activeTag()))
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

  watchPromptRoute(
    props.origin,
    props.currentSession,
    props.onRouteChange,
    () => props.dismiss?.(),
  )

  void load()

  return {
    prompts,
    setPrompts,
    loading,
    failed,
    query,
    setQuery,
    activeTag,
    setActiveTag,
    filteredPrompts,
    tags,
    load,
  }
}

export function PromptPicker(props: PromptPickerProps) {
  const {
    prompts,
    setPrompts,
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
  const [editingPrompt, setEditingPrompt] = createSignal<PromptRecord>()
  const [saving, setSaving] = createSignal(false)
  const [editorError, setEditorError] = createSignal("")
  const [actionError, setActionError] = createSignal("")
  const [deletingID, setDeletingID] = createSignal("")

  const saveEdit: PromptEditorProps["onSave"] = async (draft: PromptDraft) => {
    const prompt = editingPrompt()
    if (!prompt || saving()) return

    setSaving(true)
    setEditorError("")
    try {
      const saved = await props.api.update({ id: prompt.id, revision: prompt.revision, draft })
      setPrompts((current) => [...current.filter((item) => item.id !== saved.id), saved])
      setEditingPrompt(undefined)
    } catch {
      setEditorError(props.t("reusable.error.saveFailed"))
    } finally {
      setSaving(false)
    }
  }

  const requestDelete = async (prompt: PromptRecord) => {
    if (deletingID()) return
    setActionError("")
    setDeletingID(prompt.id)
    try {
      if (!await props.confirm(props.t("reusable.confirm.delete", { title: prompt.title }))) return
      await props.api.delete({ id: prompt.id, revision: prompt.revision })
      setPrompts((current) => current.filter((item) => item.id !== prompt.id))
    } catch {
      setActionError(props.t("reusable.error.deleteFailed"))
    } finally {
      setDeletingID("")
    }
  }

  const formatUseTime = (timestamp: string) => new Intl.DateTimeFormat(props.locale || undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(timestamp))

  return (
    <section
      class="reusable-prompt-picker"
      aria-label={props.hideHeader ? undefined : props.t("reusable.picker.title")}
    >
      <Show when={!props.hideHeader}>
        <header class="reusable-prompt-picker-header">
          <h2>{props.t("reusable.picker.title")}</h2>
          <p>{props.t("reusable.picker.description")}</p>
        </header>
      </Show>

      <div class="reusable-prompt-picker-search" data-component="search-list">
        <div data-slot="search-list-search">
          <label data-component="text-input-v2" data-appearance="large" data-leading-icon="">
            <span data-slot="text-input-v2-leading-icon" aria-hidden="true">
              <props.ui.Icon name="magnifying-glass" />
            </span>
            <input
              data-slot="text-input-v2-input"
              type="search"
              autofocus
              aria-label={props.t("reusable.picker.search")}
              placeholder={props.t("reusable.picker.search")}
              value={query()}
              onInput={(event) => setQuery(event.currentTarget.value)}
            />
          </label>
        </div>
      </div>

      <Show when={actionError()}>
        <div class="reusable-prompt-picker-error" role="alert">{actionError()}</div>
      </Show>
      <Show when={!editingPrompt()}>
        <Show when={tags().length > 0}>
          <div class="reusable-prompt-picker-filters" role="group" aria-label={props.t("reusable.picker.tagFilter")}>
            <For each={["", ...tags()]}>
              {(tag) => (
                <button type="button" aria-pressed={activeTag() === tag} onClick={() => setActiveTag(tag)}>
                  {tag || props.t("reusable.picker.allTags")}
                </button>
              )}
            </For>
          </div>
        </Show>

        <Show when={loading()}>
          <p class="reusable-prompt-picker-status" role="status">{props.t("reusable.panel.loading")}</p>
        </Show>
        <Show when={failed()}>
          <div class="reusable-prompt-picker-error" role="alert">
            <p>{props.t("reusable.picker.loadFailed")}</p>
            <props.ui.Button onClick={() => void load()}>{props.t("reusable.panel.retry")}</props.ui.Button>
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
                <article class="reusable-prompt-picker-option" aria-busy={deletingID() === prompt.id}>
                  <span class="reusable-prompt-picker-option-title">{prompt.title}</span>
                  <Show when={prompt.tags.length > 0}>
                    <span class="reusable-prompt-picker-option-tags">
                      <For each={prompt.tags}>{(tag) => <span>{tag}</span>}</For>
                    </span>
                  </Show>
                  <p class="reusable-prompt-picker-option-excerpt">{promptExcerpt(prompt.body)}</p>
                  <details class="reusable-prompt-picker-prompt">
                    <summary>{props.t("reusable.picker.showFullPrompt")}</summary>
                    <pre>{prompt.body}</pre>
                  </details>
                  <div class="reusable-prompt-picker-actions">
                    <props.ui.Button
                      variant="contrast"
                      disabled={loading() || failed() || Boolean(deletingID()) || saving()}
                      onClick={() => props.onSelect(prompt)}
                    >
                      {props.t("reusable.panel.use")}
                    </props.ui.Button>
                    <props.ui.Button
                      disabled={loading() || failed() || Boolean(deletingID()) || saving()}
                      onClick={() => {
                        setEditorError("")
                        setEditingPrompt(prompt)
                      }}
                    >
                      {props.t("reusable.panel.edit")}
                    </props.ui.Button>
                    <props.ui.Button
                      variant="danger"
                      busy={deletingID() === prompt.id}
                      disabled={loading() || failed() || Boolean(deletingID()) || saving()}
                      onClick={() => void requestDelete(prompt)}
                    >
                      {props.t("reusable.panel.delete")}
                    </props.ui.Button>
                  </div>
                  <Show when={prompt.useHistory.length > 0}>
                    <details class="reusable-prompt-picker-history">
                      <summary>{props.t("reusable.picker.useHistory", { count: prompt.useHistory.length })}</summary>
                      <ol>
                        <For each={[...prompt.useHistory].reverse()}>
                          {(timestamp) => (
                            <li><time datetime={timestamp}>{formatUseTime(timestamp)}</time></li>
                          )}
                        </For>
                      </ol>
                    </details>
                  </Show>
                  <Show when={prompt.useHistory.length === 0}>
                    <p class="reusable-prompt-picker-history-empty">{props.t("reusable.picker.notUsedYet")}</p>
                  </Show>
                </article>
              </li>
            )}
          </For>
        </ol>
      </Show>
      <Show when={editingPrompt()} keyed>
        {(prompt) => (
          <PromptEditor
            prompt={prompt}
            ui={props.ui}
            saving={saving()}
            reloading={loading()}
            error={editorError()}
            t={props.t}
            onReload={() => void load()}
            onCancel={() => {
              if (saving()) return
              setEditingPrompt(undefined)
              setEditorError("")
            }}
            onSave={saveEdit}
          />
        )}
      </Show>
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
  watchPromptRoute(props.origin, props.currentSession, props.onRouteChange, () => props.dialog.close())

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
            <props.ui.Button type="submit" variant="contrast">{props.t("reusable.variables.insert")}</props.ui.Button>
            <props.ui.Button onClick={() => props.dialog.close()}>
              {props.t("reusable.variables.cancel")}
            </props.ui.Button>
          </div>
        </form>
      </section>
    </props.ui.Dialog>
  )
}
