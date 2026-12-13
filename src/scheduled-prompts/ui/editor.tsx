import { For, Show, createMemo, createSignal } from "solid-js"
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
  task?: ScheduledTask
  sessions: readonly ScheduledPromptSession[]
  sessionsLoading?: boolean
  saving: boolean
  error?: string
  t: TranslateText
  onCancel: () => void
  onSave: (input: ScheduledPromptInput) => void
}) {
  const [scheduleType, setScheduleType] = createSignal<"once" | "interval">(props.task?.schedule.type ?? "interval")
  const [sessionQuery, setSessionQuery] = createSignal("")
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

  const submit = (event: SubmitEvent) => {
    event.preventDefault()
    setValidationError("")
    const form = event.currentTarget as HTMLFormElement
    if (!form.reportValidity()) return
    const data = new FormData(form)
    const { serverID, targetSessionID } = decodeScheduledPromptSessionKey(selectedSessionKey())
    const type = String(data.get("scheduleType"))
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

    props.onSave({
      title: String(data.get("title") ?? "").trim(),
      prompt: String(data.get("prompt") ?? "").trim(),
      serverID,
      targetSessionID,
      destination: String(data.get("destination")) as Destination,
      busyPolicy: String(data.get("busyPolicy")) as BusyPolicy,
      schedule,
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
        <label>
          <span>{props.t("form.chat")}</span>
          <input
            type="search"
            aria-label={props.t("form.searchChats")}
            placeholder={props.t("form.searchChats")}
            value={sessionQuery()}
            onInput={(event) => setSessionQuery(event.currentTarget.value)}
          />
          <Show when={props.sessionsLoading}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.loadingChats")}</span>
          </Show>
          <Show when={!props.sessionsLoading && props.sessions.length === 0}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.noChats")}</span>
          </Show>
          <Show when={!props.sessionsLoading && props.sessions.length > 0 && filteredSessions().length === 0}>
            <span class="scheduled-prompts-picker-status" role="status">{props.t("form.noMatchingChats")}</span>
          </Show>
          <select name="session" required onChange={(event) => setSelectedSessionKey(event.currentTarget.value)}>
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
        </label>
        <label>
          <span>{props.t("form.prompt")}</span>
          <textarea name="prompt" required maxlength="20000" value={props.task?.prompt ?? ""} />
        </label>
        <fieldset>
          <legend>{props.t("form.schedule")}</legend>
          <label>
            <span>{props.t("form.scheduleType")}</span>
            <select name="scheduleType" value={scheduleType()} onChange={(event) => setScheduleType(event.currentTarget.value as "once" | "interval")}>
              <option value="interval">{props.t("form.interval")}</option>
              <option value="once">{props.t("form.once")}</option>
            </select>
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
          <select name="destination" value={props.task?.destination ?? "target"}>
            <option value="target">{props.t("form.destinationTarget")}</option>
            <option value="task">{props.t("form.destinationTask")}</option>
            <option value="new">{props.t("form.destinationNew")}</option>
          </select>
        </label>
        <label>
          <span>{props.t("form.busyPolicy")}</span>
          <select name="busyPolicy" value={props.task?.busyPolicy ?? "queue"}>
            <option value="queue">{props.t("form.queue")}</option>
            <option value="idle-only">{props.t("form.skip")}</option>
          </select>
        </label>
        <div class="scheduled-prompts-form-actions">
          <button type="submit" class="scheduled-prompts-primary" disabled={props.saving}>
            {props.saving ? props.t("form.saving") : props.t("form.save")}
          </button>
          <button type="button" onClick={props.onCancel} disabled={props.saving}>{props.t("form.cancel")}</button>
        </div>
      </form>
    </section>
  )
}
