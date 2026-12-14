import { For, Show, createMemo, createSignal, onMount } from "solid-js"
import type { JSX } from "solid-js"
import { promptVariables } from "../core"
import type { PromptDraft, PromptLibrarySnapshot, PromptRecord } from "../types"
import { filterPrompts, listPromptTags } from "./filter"

export interface PromptLibraryApi {
  list(): Promise<PromptLibrarySnapshot>
  create(draft: PromptDraft): Promise<PromptRecord>
  update(input: { id: string; revision: string; draft: PromptDraft }): Promise<PromptRecord>
  delete(input: { id: string; revision: string }): Promise<void>
}

export type PromptManagerTranslator = (
  key: string,
  variables?: Record<string, string | number>,
) => string

export function isPromptTitleValid(title: string): boolean {
  return title.trim().length > 0
}

export interface ReusablePromptsManagerProps {
  ui: {
    TextInput(props: { value: string; onInput(value: string): void; label: string; type?: "text" | "search"; onSubmit?(value: string): void; disabled?: boolean; invalid?: boolean; class?: string }): JSX.Element
    Select(props: { options: readonly { value: string; label: string }[]; value: string | undefined; onChange(value: string): void; label: string; class?: string }): JSX.Element
    Button(props: { children: JSX.Element; onClick?(event: MouseEvent): void; type?: "button" | "submit"; variant?: "neutral" | "contrast" | "danger" | "ghost" | "ghost-muted"; disabled?: boolean; busy?: boolean; class?: string }): JSX.Element
  }
  api: PromptLibraryApi
  t: PromptManagerTranslator
  hideHeader?: boolean
  onUse?: (prompt: PromptRecord) => void
  confirm?: (message: string) => boolean | Promise<boolean>
}

type EditorState =
  | { mode: "new" }
  | { mode: "edit"; prompt: PromptRecord }

export function ReusablePromptsManager(props: ReusablePromptsManagerProps) {
  const [snapshot, setSnapshot] = createSignal<PromptLibrarySnapshot>()
  const [loading, setLoading] = createSignal(true)
  const [loadFailed, setLoadFailed] = createSignal(false)
  const [saving, setSaving] = createSignal(false)
  const [deletingID, setDeletingID] = createSignal("")
  const [search, setSearch] = createSignal("")
  const [activeTag, setActiveTag] = createSignal("")
  const [editor, setEditor] = createSignal<EditorState>()
  const [formError, setFormError] = createSignal("")
  const [actionError, setActionError] = createSignal("")
  const [confirmingDeleteID, setConfirmingDeleteID] = createSignal("")
  let requestID = 0

  const filteredPrompts = createMemo(() =>
    filterPrompts(snapshot()?.prompts ?? [], search(), activeTag()))
  const tags = createMemo(() => listPromptTags(snapshot()?.prompts ?? []))

  const refresh = async () => {
    const currentRequest = ++requestID
    setLoading(true)
    setLoadFailed(false)
    setActionError("")
    try {
      const result = await props.api.list()
      if (currentRequest === requestID) setSnapshot(result)
    } catch {
      if (currentRequest === requestID) setLoadFailed(true)
    } finally {
      if (currentRequest === requestID) setLoading(false)
    }
  }

  onMount(() => {
    void refresh()
  })

  const openCreate = () => {
    setFormError("")
    setActionError("")
    setEditor({ mode: "new" })
  }

  const openEdit = (prompt: PromptRecord) => {
    setFormError("")
    setActionError("")
    setEditor({ mode: "edit", prompt })
  }

  const save = async (draft: PromptDraft) => {
    const currentEditor = editor()
    if (!currentEditor || saving()) return

    setSaving(true)
    setFormError("")
    setActionError("")
    try {
      const saved = currentEditor.mode === "edit"
        ? await props.api.update({
          id: currentEditor.prompt.id,
          revision: currentEditor.prompt.revision,
          draft,
        })
        : await props.api.create(draft)

      setSnapshot((current) => current
        ? {
          ...current,
          prompts: [...current.prompts.filter((prompt) => prompt.id !== saved.id), saved],
        }
        : current)
      setEditor(undefined)
    } catch {
      setFormError(props.t("reusable.error.saveFailed"))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (prompt: PromptRecord) => {
    if (deletingID()) return
    setDeletingID(prompt.id)
    setActionError("")
    setConfirmingDeleteID("")
    try {
      await props.api.delete({ id: prompt.id, revision: prompt.revision })
      setSnapshot((current) => current
        ? { ...current, prompts: current.prompts.filter((item) => item.id !== prompt.id) }
        : current)
    } catch {
      setActionError(props.t("reusable.error.deleteFailed"))
    } finally {
      setDeletingID("")
    }
  }

  const requestDelete = async (prompt: PromptRecord) => {
    setActionError("")
    setConfirmingDeleteID("")
    if (!props.confirm) {
      setConfirmingDeleteID(prompt.id)
      return
    }

    try {
      if (await props.confirm(props.t("reusable.confirm.delete", { title: prompt.title }))) {
        await remove(prompt)
      }
    } catch {
      setActionError(props.t("reusable.error.deleteFailed"))
    }
  }

  const issueTranslationKeys: Record<PromptLibrarySnapshot["issues"][number]["code"], string> = {
    "invalid-file": "reusable.error.invalidFile",
    "unreadable-file": "reusable.error.unreadableFile",
    "unsafe-file": "reusable.error.unsafeFile",
  }
  const issueKey = (code: PromptLibrarySnapshot["issues"][number]["code"]) => issueTranslationKeys[code]

  return (
    <section
      class="reusable-prompts"
      aria-label={props.t("reusable.panel.title")}
      aria-busy={loading() || saving() || Boolean(deletingID())}
    >
      <Show when={!props.hideHeader}>
        <header class="reusable-prompts-header">
          <div>
            <h1>{props.t("reusable.panel.title")}</h1>
            <p>{props.t("reusable.panel.description")}</p>
          </div>
        </header>
      </Show>

      <Show when={loading()}>
        <p class="reusable-prompts-status" role="status">{props.t("reusable.panel.loading")}</p>
      </Show>

      <Show when={loadFailed()}>
        <div class="reusable-prompts-error" role="alert">
          <h2>{props.t("reusable.panel.failure")}</h2>
          <p>{props.t("reusable.error.loadFailed")}</p>
          <props.ui.Button disabled={loading()} onClick={() => void refresh()}>
            {props.t("reusable.panel.retry")}
          </props.ui.Button>
        </div>
      </Show>

      <Show when={actionError()}>
        <div class="reusable-prompts-error" role="alert">
          <div>{actionError()}</div>
          <props.ui.Button disabled={loading()} onClick={() => void refresh()}>
            {props.t("reusable.panel.retry")}
          </props.ui.Button>
        </div>
      </Show>

      <Show when={snapshot()}>
        <Show when={(snapshot()?.issues.length ?? 0) > 0}>
          <section class="reusable-prompts-issues" role="status">
            <h2>{props.t("reusable.panel.issues")}</h2>
            <ul>
              <For each={snapshot()?.issues ?? []}>
                {(issue) => (
                  <li>
                    <span>{props.t(issueKey(issue.code))}</span>
                    <code>{issue.id}.md</code>
                  </li>
                )}
              </For>
            </ul>
          </section>
        </Show>

        <Show when={editor()} keyed>
          {(currentEditor) => (
            <PromptEditor
              prompt={currentEditor.mode === "edit" ? currentEditor.prompt : undefined}
              ui={props.ui}
              saving={saving()}
              reloading={loading()}
              error={formError()}
              t={props.t}
              onReload={() => void refresh()}
              onCancel={() => {
                if (saving()) return
                setEditor(undefined)
                setFormError("")
              }}
              onSave={(draft) => void save(draft)}
            />
          )}
        </Show>

        <Show when={!editor()}>
          <div class="reusable-prompts-toolbar">
            <label class="reusable-prompts-field reusable-prompts-filter-search">
              <span>{props.t("reusable.panel.search")}</span>
              <props.ui.TextInput
                type="search"
                label={props.t("reusable.panel.search")}
                value={search()}
                onInput={setSearch}
              />
            </label>
            <label class="reusable-prompts-field reusable-prompts-filter-tag">
              <span>{props.t("reusable.panel.tagFilter")}</span>
              <props.ui.Select label={props.t("reusable.panel.tagFilter")} value={activeTag()} onChange={setActiveTag}
                options={[{ value: "", label: props.t("reusable.panel.allTags") }, ...tags().map((tag) => ({ value: tag, label: tag }))]} />
            </label>
            <span class="reusable-prompts-count">
              {props.t("reusable.panel.count", { count: filteredPrompts().length })}
            </span>
            <props.ui.Button
              variant="contrast"
              class="reusable-prompts-primary"
              disabled={loading() || loadFailed()}
              onClick={openCreate}
            >
              {props.t("reusable.panel.create")}
            </props.ui.Button>
          </div>

          <Show when={!loading() && (snapshot()?.prompts.length ?? 0) === 0}>
            <div class="reusable-prompts-empty" role="note">
              <p>{props.t("reusable.panel.empty")}</p>
            </div>
          </Show>
          <Show when={!loading() && (snapshot()?.prompts.length ?? 0) > 0 && filteredPrompts().length === 0}>
            <div class="reusable-prompts-empty" role="note">
              <p>{props.t("reusable.panel.noMatches")}</p>
            </div>
          </Show>

          <ol class="reusable-prompts-list">
            <For each={filteredPrompts()}>
              {(prompt) => (
                <PromptRow
                  prompt={prompt}
                  onUse={props.onUse}
                  onEdit={() => openEdit(prompt)}
                  onDelete={() => void requestDelete(prompt)}
                  onConfirmDelete={() => void remove(prompt)}
                  onCancelDelete={() => setConfirmingDeleteID("")}
                  confirmingDelete={confirmingDeleteID() === prompt.id}
                  deleting={deletingID() === prompt.id}
                  deletingAny={Boolean(deletingID())}
                  t={props.t}
                  ui={props.ui}
                />
              )}
            </For>
          </ol>
        </Show>
      </Show>
    </section>
  )
}

export interface PromptEditorProps {
  ui: ReusablePromptsManagerProps["ui"]
  prompt?: PromptRecord
  saving: boolean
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

  const addTag = () => {
    const value = tagInput().trim()
    setTagInput("")
    if (!value || tags().some((tag) => tag.trim().toLowerCase() === value.toLowerCase())) return
    setTags((current) => [...current, value])
  }

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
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
    <section class="reusable-prompts-editor" aria-labelledby="reusable-prompts-editor-title">
      <header class="reusable-prompts-editor-head">
        <h2 id="reusable-prompts-editor-title">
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
          <label for="reusable-prompts-tags">{props.t("reusable.form.tags")}</label>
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
          <props.ui.TextInput
            label={props.t("reusable.form.tags")}
            value={tagInput()}
            onInput={setTagInput}
            onSubmit={addTag}
          />
          <span id="reusable-prompts-tag-hint" class="reusable-prompts-hint">
            {props.t("reusable.form.tagHint")}
          </span>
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
          <props.ui.Button type="submit" variant="contrast" busy={props.saving} disabled={props.saving}>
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

function PromptRow(props: {
  ui: ReusablePromptsManagerProps["ui"]
  prompt: PromptRecord
  onUse?: (prompt: PromptRecord) => void
  onEdit: () => void
  onDelete: () => void
  onConfirmDelete: () => void
  onCancelDelete: () => void
  confirmingDelete: boolean
  deleting: boolean
  deletingAny: boolean
  t: PromptManagerTranslator
}) {
  return (
    <li class="reusable-prompts-item">
      <article class="reusable-prompts-card">
        <div class="reusable-prompts-card-head">
          <h2>{props.prompt.title}</h2>
          <Show when={props.prompt.tags.length > 0}>
            <ul class="reusable-prompts-tags" aria-label={props.t("reusable.form.tags")}>
              <For each={props.prompt.tags}>{(tag) => <li>{tag}</li>}</For>
            </ul>
          </Show>
        </div>

        <Show when={props.confirmingDelete}>
          <div
            class="reusable-prompts-confirm"
            role="alertdialog"
            aria-label={props.t("reusable.confirm.delete", { title: props.prompt.title })}
          >
            <p>{props.t("reusable.confirm.delete", { title: props.prompt.title })}</p>
            <div class="reusable-prompts-actions">
              <props.ui.Button disabled={props.deleting} onClick={props.onCancelDelete}>
                {props.t("reusable.form.cancel")}
              </props.ui.Button>
              <props.ui.Button
                variant="danger"
                busy={props.deleting}
                disabled={props.deleting}
                onClick={props.onConfirmDelete}
              >
                {props.t("reusable.panel.delete")}
              </props.ui.Button>
            </div>
          </div>
        </Show>

        <Show when={!props.confirmingDelete}>
          <div class="reusable-prompts-actions">
            <Show when={props.onUse}>
              <props.ui.Button
                variant="contrast"
                disabled={props.deletingAny}
                onClick={() => props.onUse?.(props.prompt)}
              >
                {props.t("reusable.panel.use")}
              </props.ui.Button>
            </Show>
            <props.ui.Button disabled={props.deletingAny} onClick={props.onEdit}>
              {props.t("reusable.panel.edit")}
            </props.ui.Button>
            <props.ui.Button
              variant="danger"
              disabled={props.deletingAny}
              onClick={props.onDelete}
            >
              {props.t("reusable.panel.delete")}
            </props.ui.Button>
          </div>
        </Show>
      </article>
    </li>
  )
}
