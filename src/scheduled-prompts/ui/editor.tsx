import { For, Show, createMemo, createSignal } from "solid-js"
import type { Ui } from "@opencode/plugin/gui"
import type { ScheduledTask, Schedule, Destination, BusyPolicy } from "../types"
import { decodeScheduledPromptSessionKey, encodeScheduledPromptSessionKey } from "./session-selection"

export interface ScheduledPromptSession {
  id: string
  title: string
  serverID: string
}

export interface ScheduledPromptInput {
  title: string
  prompt: string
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
  saving: boolean
  error?: string
  t: TranslateText
  onCancel: () => void
  onSave: (input: ScheduledPromptInput) => void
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
  const filteredSessions = createMemo(() => filterScheduledPromptSessions(props.sessions, sessionQuery()))
  const retainedSession = createMemo(() => {
    const { serverID, targetSessionID } = decodeScheduledPromptSessionKey(selectedSessionKey())
    if (!targetSessionID || filteredSessions().some((session) => session.serverID === serverID && session.id === targetSessionID)) return
    const session = props.sessions.find((session) => session.serverID === serverID && session.id === targetSessionID)
    return session?.title ? `${session.title} · ${targetSessionID}` : `${targetSessionID} · ${serverID}`
  })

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
    props.onSave({
      title: String(data.get("title") ?? "").trim(),
      prompt: String(data.get("prompt") ?? "").trim(),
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
          <p>{props.t("form.description")}</p>
        </div>
      </header>
      <Show when={props.error}><p class="scheduled-prompts-error" role="alert">{props.error}</p></Show>
      <Show when={validationError()}><p class="scheduled-prompts-error" role="alert">{validationError()}</p></Show>
      <form class="scheduled-prompts-form" onSubmit={submit}>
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
            value={tagInput()}
            onInput={setTagInput}
            onSubmit={addTag}
          />
          <span class="scheduled-prompts-tag-hint">{props.t("form.tagHint")}</span>
        </div>
        <div class="scheduled-prompts-session-picker">
          <UI.TextInput type="search" label={props.t("form.searchChats")} placeholder={props.t("form.searchChats")} value={sessionQuery()} onInput={setSessionQuery} />
          <Show when={props.sessionsLoading}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.loadingChats")}</span>
          </Show>
          <Show when={!props.sessionsLoading && props.sessions.length === 0}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.noChats")}</span>
          </Show>
          <Show when={!props.sessionsLoading && props.sessions.length > 0 && filteredSessions().length === 0}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.noMatchingChats")}</span>
          </Show>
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
        <label>
          <span>{props.t("form.prompt")}</span>
          <textarea name="prompt" required maxlength="20000" value={props.task?.prompt ?? ""} />
        </label>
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
