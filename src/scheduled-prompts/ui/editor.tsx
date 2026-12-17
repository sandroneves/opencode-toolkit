import { For, Show, createMemo, createSignal } from "solid-js"
import type { Ui } from "@opencode/plugin/gui"
import type { PromptReference, SavedPromptSummary, ScheduledTask, Schedule, Destination, BusyPolicy } from "../types"
import { filterSavedPromptSummaries } from "../core"
import { decodeScheduledPromptSessionKey, encodeScheduledPromptSessionKey } from "./session-selection"

export interface ScheduledPromptSession {
  id: string
  title: string
  serverID: string
}

export interface ScheduledPromptInput {
  title: string
  prompt?: string
  promptRef?: PromptReference
  serverID: string
  targetSessionID: string
  destination: Destination
  busyPolicy: BusyPolicy
  schedule: Schedule
  tags?: string[]
}

export type TranslateText = (key: string, variables?: Record<string, string | number>) => string

export function filterScheduledPromptSessions(
  sessions: readonly ScheduledPromptSession[],
  query: string,
): ScheduledPromptSession[] {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return [...sessions]
  return sessions.filter((session) =>
    [session.title, session.id, session.serverID].some((value) => value.toLocaleLowerCase().includes(needle)))
}

function localDateTimeInput(epoch?: number | string): string {
  const timestamp = Number(epoch)
  if (!timestamp || !Number.isFinite(timestamp)) return ""
  const date = new Date(timestamp)
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function TaskEditor(props: {
  ui: Ui
  task?: ScheduledTask
  sessions: readonly ScheduledPromptSession[]
  sessionsLoading?: boolean
  savedPrompts?: readonly SavedPromptSummary[]
  savedPromptsLoading?: boolean
  savedPromptsFailed?: boolean
  converting?: boolean
  saving: boolean
  error?: string
  t: TranslateText
  onCancel: () => void
  onSave: (input: ScheduledPromptInput) => void
  onRetrySavedPrompts?: () => void
  onConvertLegacy?: () => void
}) {
  const UI = props.ui
  const [scheduleType, setScheduleType] = createSignal<"once" | "interval">(props.task?.schedule.type ?? "interval")
  const [destination, setDestination] = createSignal<Destination>(props.task?.destination ?? "target")
  const [busyPolicy, setBusyPolicy] = createSignal<BusyPolicy>(props.task?.busyPolicy ?? "queue")
  const [sessionQuery, setSessionQuery] = createSignal("")
  const [tags, setTags] = createSignal<string[]>([...(props.task?.tags ?? [])])
  const [tagInput, setTagInput] = createSignal("")
  const [validationError, setValidationError] = createSignal("")
  const [selectedSessionKey, setSelectedSessionKey] = createSignal(props.task
    ? encodeScheduledPromptSessionKey(props.task.serverID, props.task.targetSessionID)
    : "")
  const [promptQuery, setPromptQuery] = createSignal("")
  const [selectedPromptId, setSelectedPromptId] = createSignal(props.task?.promptRef?.promptId ?? "")
  const [variables, setVariables] = createSignal<Record<string, string>>({ ...(props.task?.promptRef?.variables ?? {}) })
  const filteredSessions = createMemo(() => filterScheduledPromptSessions(props.sessions, sessionQuery()))
  const retainedSession = createMemo(() => {
    const { serverID, targetSessionID } = decodeScheduledPromptSessionKey(selectedSessionKey())
    if (!targetSessionID || filteredSessions().some((session) => session.serverID === serverID && session.id === targetSessionID)) return
    const session = props.sessions.find((session) => session.serverID === serverID && session.id === targetSessionID)
    return session?.title ? `${session.title} · ${targetSessionID}` : `${targetSessionID} · ${serverID}`
  })
  const savedPrompts = () => props.savedPrompts ?? []
  const filteredSavedPrompts = createMemo(() => filterSavedPromptSummaries(savedPrompts(), promptQuery(), ""))
  const selectedSavedPrompt = createMemo(() => savedPrompts().find((prompt) => prompt.id === selectedPromptId()))
  const savedPromptIsMissing = createMemo(() =>
    Boolean(selectedPromptId()) && !props.savedPromptsLoading && !props.savedPromptsFailed &&
    props.savedPrompts !== undefined && !selectedSavedPrompt())
  const retainedSavedPrompt = createMemo(() => {
    const promptId = selectedPromptId()
    if (!promptId || filteredSavedPrompts().some((prompt) => prompt.id === promptId)) return
    return selectedSavedPrompt()?.title ?? promptId
  })
  const variableNames = createMemo(() =>
    selectedSavedPrompt()?.variables ?? Object.keys(props.task?.promptRef?.variables ?? {}))
  const isLegacyTask = () => Boolean(props.task?.prompt && !props.task?.promptRef)

  const addTag = () => {
    const value = tagInput().trim()
    setTagInput("")
    if (!value || tags().some((tag) => tag.trim().toLowerCase() === value.toLowerCase())) return
    setTags((current) => [...current, value])
  }

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    setValidationError("")
    const form = event.currentTarget as HTMLFormElement
    if (!form.reportValidity()) return
    const data = new FormData(form)
    const { serverID, targetSessionID } = decodeScheduledPromptSessionKey(selectedSessionKey())
    const type = scheduleType()
    let schedule: Schedule

    if (type === "interval") {
      const minutes = Number(data.get("minutes"))
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 43_200) {
        setValidationError(props.t("form.invalidInterval"))
        return
      }
      schedule = { type: "interval", minutes }
    } else {
      const at = new Date(String(data.get("at") ?? "")).getTime()
      if (!Number.isFinite(at) || at <= Date.now()) {
        setValidationError(props.t("form.invalidDate"))
        return
      }
      schedule = { type: "once", at }
    }

    const pendingTag = tagInput().trim()
    const nextTags = [...tags()]
    if (pendingTag && !nextTags.some((tag) => tag.trim().toLowerCase() === pendingTag.toLowerCase())) {
      nextTags.push(pendingTag)
    }

    const promptId = selectedPromptId().trim()
    let promptRef: PromptReference | undefined
    let prompt: string | undefined
    if (promptId) {
      const names = variableNames()
      const missingVariable = names.some((name) => !(variables()[name] ?? "").trim())
      if (missingVariable) {
        setValidationError(props.t("form.variablesInvalid"))
        return
      }
      const values: Record<string, string> = {}
      for (const name of names) {
        const value = (variables()[name] ?? "").trim()
        if (value) values[name] = value
      }
      promptRef = Object.keys(values).length > 0 ? { promptId, variables: values } : { promptId }
    } else {
      prompt = String(data.get("prompt") ?? "").trim()
      if (!prompt) {
        setValidationError(props.t("form.chooseSavedPrompt"))
        return
      }
    }
    props.onSave({
      title: String(data.get("title") ?? "").trim(),
      ...(prompt ? { prompt } : {}),
      ...(promptRef ? { promptRef } : {}),
      serverID,
      targetSessionID,
      destination: destination(),
      busyPolicy: busyPolicy(),
      schedule,
      tags: nextTags,
    })
  }

  return (
    <section class="scheduled-prompts-editor" aria-labelledby="scheduled-prompts-editor-title">
      <header class="scheduled-prompts-editor-head">
        <div>
          <h2 id="scheduled-prompts-editor-title">{props.t(props.task ? "form.edit" : "form.new")}</h2>
        </div>
      </header>
      <Show when={props.error}><p class="scheduled-prompts-error" role="alert">{props.error}</p></Show>
      <Show when={validationError()}><p class="scheduled-prompts-error" role="alert">{validationError()}</p></Show>
      <form class="scheduled-prompts-form" onSubmit={submit}>
        <div class="scheduled-prompts-form-title-tags">
          <label>
            <span>{props.t("form.title")}</span>
            <input name="title" required maxlength="120" value={props.task?.title ?? ""} />
          </label>
          <div class="scheduled-prompts-tag-field">
            <span aria-hidden="true">{props.t("form.tags")}</span>
            <Show when={tags().length > 0}>
              <ul class="scheduled-prompts-tag-list" aria-label={props.t("form.tags")}>
                <For each={tags()}>{(tag, index) => (
                  <li>
                    <span>{tag}</span>
                    <UI.Button
                      type="button"
                      variant="ghost-muted"
                      disabled={props.saving}
                      onClick={() => setTags((current) => current.filter((_, itemIndex) => itemIndex !== index()))}
                    >
                      {props.t("task.delete")}: {tag}
                    </UI.Button>
                  </li>
                )}</For>
              </ul>
            </Show>
            <UI.TextInput
              label={props.t("form.tags")}
              placeholder={props.t("form.tagHint")}
              value={tagInput()}
              onInput={setTagInput}
              onSubmit={addTag}
            />
          </div>
        </div>
        <fieldset class="scheduled-prompts-session-picker">
          <legend>{props.t("form.chat")}</legend>
          <div class="scheduled-prompts-picker-controls">
            <UI.TextInput type="search" label={props.t("form.searchChats")} placeholder={props.t("form.searchChats")} value={sessionQuery()} onInput={setSessionQuery} />
            <select name="session" aria-label={props.t("form.chat")} required onChange={(event) => setSelectedSessionKey(event.currentTarget.value)}>
              <option value="" disabled selected={!selectedSessionKey()}>{props.t("form.chooseChat")}</option>
              <Show when={retainedSession()}>
                <option value={selectedSessionKey()} selected>{retainedSession()}</option>
              </Show>
              <For each={[...new Set(filteredSessions().map((session) => session.serverID))].sort()}>
                {(serverID) => (
                  <optgroup label={props.t("session.server", { server: serverID })}>
                    <For each={filteredSessions().filter((session) => session.serverID === serverID)}>
                      {(session) => {
                        const key = encodeScheduledPromptSessionKey(session.serverID, session.id)
                        return (
                          <option value={key} selected={selectedSessionKey() === key}>
                            {session.title || session.id} · {session.id}
                          </option>
                        )
                      }}
                    </For>
                  </optgroup>
                )}
              </For>
            </select>
          </div>
          <Show when={props.sessionsLoading}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.loadingChats")}</span>
          </Show>
          <Show when={!props.sessionsLoading && props.sessions.length === 0}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.noChats")}</span>
          </Show>
          <Show when={!props.sessionsLoading && props.sessions.length > 0 && filteredSessions().length === 0}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.noMatchingChats")}</span>
          </Show>
        </fieldset>
        <fieldset class="scheduled-prompts-session-picker scheduled-prompts-saved-picker">
          <legend>{props.t("form.savedPrompt")}</legend>
          <div class="scheduled-prompts-picker-controls">
            <UI.TextInput type="search" label={props.t("form.searchSavedPrompts")} placeholder={props.t("form.searchSavedPrompts")} value={promptQuery()} onInput={setPromptQuery} />
            <select
              name="savedPrompt"
              aria-label={props.t("form.savedPrompt")}
              required={!isLegacyTask()}
              disabled={props.savedPromptsLoading || props.savedPromptsFailed}
              onChange={(event) => setSelectedPromptId(event.currentTarget.value)}
            >
              <option value="" disabled selected={!selectedPromptId()}>{props.t("form.chooseSavedPrompt")}</option>
              <Show when={retainedSavedPrompt()}>
                <option value={selectedPromptId()} selected>{retainedSavedPrompt()}</option>
              </Show>
              <For each={filteredSavedPrompts()}>
                {(prompt) => (
                  <option value={prompt.id} selected={selectedPromptId() === prompt.id}>
                    {prompt.tags.length > 0 ? `${prompt.title} · ${prompt.tags.join(", ")}` : prompt.title}
                  </option>
                )}
              </For>
            </select>
          </div>
          <Show when={props.savedPromptsLoading}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.loadingSavedPrompts")}</span>
          </Show>
          <Show when={props.savedPromptsFailed}>
            <UI.Button
              type="button"
              variant="neutral"
              disabled={props.savedPromptsLoading}
              onClick={() => props.onRetrySavedPrompts?.()}
            >
              {props.t("form.retrySavedPrompts")}
            </UI.Button>
          </Show>
          <Show when={!props.savedPromptsLoading && !props.savedPromptsFailed && savedPrompts().length === 0}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.noSavedPrompts")}</span>
          </Show>
          <Show when={!props.savedPromptsLoading && savedPrompts().length > 0 && filteredSavedPrompts().length === 0}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.noMatchingSavedPrompts")}</span>
          </Show>
          <Show when={savedPromptIsMissing()}>
            <p class="scheduled-prompts-error" role="alert">{props.t("form.savedPromptMissing")}</p>
          </Show>
        </fieldset>
        <Show when={selectedPromptId()}>
          <div class="scheduled-prompts-variables">
            <span>{props.t("form.promptVariables")}</span>
            <For each={variableNames()}>
              {(name) => (
                <UI.TextInput
                  label={`{{${name}}}`}
                  value={variables()[name] ?? ""}
                  onInput={(value) => setVariables((current) => ({ ...current, [name]: value }))}
                />
              )}
            </For>
          </div>
        </Show>
        <Show when={!selectedPromptId() && props.task?.prompt}>
          <label>
            <span>{props.t("form.prompt")}</span>
            <textarea name="prompt" required maxlength="20000" value={props.task?.prompt ?? ""} />
          </label>
        </Show>
        <Show when={isLegacyTask() && props.onConvertLegacy}>
          <div class="scheduled-prompts-convert">
            <span class="scheduled-prompts-picker-status">{props.t("form.convertLegacyHint")}</span>
            <UI.Button
              type="button"
              variant="neutral"
              busy={props.converting}
              disabled={props.saving || props.converting}
              onClick={() => props.onConvertLegacy?.()}
            >
              {props.t("form.convertLegacy")}
            </UI.Button>
          </div>
        </Show>
        <fieldset>
          <legend>{props.t("form.schedule")}</legend>
          <label>
            <span>{props.t("form.scheduleType")}</span>
            <UI.Select label={props.t("form.scheduleType")} value={scheduleType()} onChange={(value: "once" | "interval") => setScheduleType(value)} options={[
              { value: "interval", label: props.t("form.interval") },
              { value: "once", label: props.t("form.once") },
            ]} />
          </label>
          <Show when={scheduleType() === "interval"}>
            <label>
              <span>{props.t("form.intervalMinutes")}</span>
              <input
                name="minutes"
                type="number"
                min="1"
                max="43200"
                step="1"
                required
                value={props.task?.schedule.type === "interval" ? props.task.schedule.minutes : 5}
              />
            </label>
          </Show>
          <Show when={scheduleType() === "once"}>
            <label>
              <span>{props.t("form.localDateTime")}</span>
              <input
                name="at"
                type="datetime-local"
                required
                value={props.task?.schedule.type === "once" ? localDateTimeInput(props.task.schedule.at) : ""}
              />
            </label>
          </Show>
        </fieldset>
        <div class="scheduled-prompts-form-destination-row">
          <label>
            <span>{props.t("form.destination")}</span>
            <UI.Select label={props.t("form.destination")} value={destination()} onChange={setDestination} options={[
              { value: "target", label: props.t("form.destinationTarget") },
              { value: "task", label: props.t("form.destinationTask") },
              { value: "new", label: props.t("form.destinationNew") },
            ]} />
          </label>
          <label>
            <span>{props.t("form.busyPolicy")}</span>
            <UI.Select label={props.t("form.busyPolicy")} value={busyPolicy()} onChange={setBusyPolicy} options={[
              { value: "queue", label: props.t("form.queue") },
              { value: "idle-only", label: props.t("form.skip") },
            ]} />
          </label>
        </div>
        <div class="scheduled-prompts-form-actions">
          <UI.Button type="submit" variant="contrast" busy={props.saving}>
            {props.saving ? props.t("form.saving") : props.t("form.save")}
          </UI.Button>
          <UI.Button type="button" variant="neutral" onClick={props.onCancel} disabled={props.saving}>{props.t("form.cancel")}</UI.Button>
        </div>
      </form>
    </section>
  )
}
