import { For, Show, createMemo, createSignal, onCleanup, onMount } from "solid-js"
import type { Ui } from "@opencode/plugin/gui"
import { PromptActions, PromptCard, PromptCreateButton, PromptDisclosure, PromptHistory, PromptTagFilter, PromptToolbar, promptCardActionSize } from "../../ui/prompt-surfaces"
import type { SavedPromptSummary, ScheduledTask } from "../types"
import { filterScheduledTasks, listScheduledTaskTags } from "../core"
import { TaskEditor, type ScheduledPromptInput, type ScheduledPromptSession, type TranslateText } from "./editor"

export interface ScheduledPromptsApi {
  list: () => Promise<ScheduledTask[]>
  sessions: (input: { serverID: string }) => Promise<ScheduledPromptSession[]>
  savedPrompts?: () => Promise<SavedPromptSummary[]>
  convertLegacy?: (input: { id: string }) => Promise<ScheduledTask>
  add: (input: ScheduledPromptInput) => Promise<ScheduledTask>
  update: (input: ScheduledPromptInput & { id: string }) => Promise<ScheduledTask>
  remove: (input: { id: string }) => Promise<unknown>
  runNow: (input: { id: string }) => Promise<{ status: string; reason?: string }>
  pause: (input: { id: string; paused: boolean }) => Promise<unknown>
  on?: (event: "run", listener: (
    event: { taskID: string; title: string; status: string; reason: string; sessionID?: string },
  ) => void) => unknown
}

export function createSavedPromptsLoader(
  api: Pick<ScheduledPromptsApi, "savedPrompts">,
  handlers: {
    onLoaded: (prompts: SavedPromptSummary[]) => void
    onFailed: () => void
    onLoading: (loading: boolean) => void
  },
): () => Promise<boolean> {
  let inFlight: Promise<boolean> | undefined

  return () => {
    if (inFlight) return inFlight

    let request!: Promise<boolean>
    handlers.onLoading(true)
    request = (async () => {
      try {
        if (!api.savedPrompts) throw new Error("saved prompt library unavailable")
        handlers.onLoaded(await api.savedPrompts())
        return true
      } catch {
        handlers.onFailed()
        return false
      } finally {
        handlers.onLoading(false)
        if (inFlight === request) inFlight = undefined
      }
    })()
    inFlight = request
    return request
  }
}

export async function loadScheduledPromptSessions(
  api: Pick<ScheduledPromptsApi, "sessions">,
  serverIDs: readonly string[],
): Promise<{ sessions: ScheduledPromptSession[]; failed: boolean }> {
  const results = await Promise.allSettled([...new Set(serverIDs)].map(async (serverID) => {
    const rows = await api.sessions({ serverID })
    return rows.map((session) => ({ ...session, serverID }))
  }))
  return {
    sessions: results.flatMap((result) => result.status === "fulfilled" ? result.value : []),
    failed: results.some((result) => result.status === "rejected"),
  }
}

function formatTime(epoch: number, locale: string): string {
  if (!Number.isFinite(epoch)) return "—"
  return new Intl.DateTimeFormat(locale || undefined, { dateStyle: "medium", timeStyle: "short" }).format(epoch)
}

const reasonKeys: Record<string, string> = {
  "already-running": "reason.already-running",
  "accepted-by-session": "reason.accepted-by-session",
  "session-became-idle": "reason.session-became-idle",
  "activity-unverifiable": "reason.activity-unverifiable",
  "session-not-idle": "reason.session-not-idle",
  "session-unavailable": "reason.session-unavailable",
  "execution-error": "reason.execution-error",
  "missed-while-offline": "reason.missed-while-offline",
  "quota-exhausted": "reason.quota-exhausted",
  "prompt-ref-missing": "reason.prompt-ref-missing",
  "prompt-variable-missing": "reason.prompt-variable-missing",
  unknown: "reason.unknown",
}

export function ScheduledPromptsPanel(props: {
  ui: Ui
  api: ScheduledPromptsApi
  currentServerID: () => string | undefined
  availableServerIDs: () => readonly string[]
  locale: string
  t: TranslateText
  confirm: (message: string) => Promise<boolean>
  onCountChange?: (count: number | undefined) => void
  onSavedPromptsError?: () => void
}) {
  const UI = props.ui
  const [tasks, setTasks] = createSignal<ScheduledTask[]>([])
  const [searchQuery, setSearchQuery] = createSignal("")
  const [activeTag, setActiveTag] = createSignal("")
  const [sessions, setSessions] = createSignal<ScheduledPromptSession[]>([])
  const [savedPrompts, setSavedPrompts] = createSignal<SavedPromptSummary[]>([])
  const [savedPromptsLoaded, setSavedPromptsLoaded] = createSignal(false)
  const [savedPromptsFailed, setSavedPromptsFailed] = createSignal(false)
  const [savedPromptsLoading, setSavedPromptsLoading] = createSignal(false)
  const [loading, setLoading] = createSignal(false)
  const [sessionsLoading, setSessionsLoading] = createSignal(false)
  const [saving, setSaving] = createSignal(false)
  const [converting, setConverting] = createSignal(false)
  const [workingID, setWorkingID] = createSignal("")
  const [error, setError] = createSignal("")
  const [formError, setFormError] = createSignal("")
  const [editing, setEditing] = createSignal<ScheduledTask>()
  const [editorOpen, setEditorOpen] = createSignal(false)
  let refreshID = 0
  const refreshSavedPrompts = createSavedPromptsLoader(props.api, {
    onLoading: setSavedPromptsLoading,
    onLoaded: (prompts) => {
      setSavedPrompts(prompts)
      setSavedPromptsFailed(false)
      setSavedPromptsLoaded(true)
    },
    onFailed: () => {
      setSavedPromptsFailed(true)
      props.onSavedPromptsError?.()
    },
  })

  const orderedTasks = createMemo(() => tasks().slice().sort((a, b) =>
    (a.status === "active" ? 0 : a.status === "paused" ? 1 : 2) -
    (b.status === "active" ? 0 : b.status === "paused" ? 1 : 2) ||
    a.nextDueAt - b.nextDueAt))
  const filteredTasks = createMemo(() => filterScheduledTasks(orderedTasks(), searchQuery(), activeTag()))
  const tagChoices = createMemo(() => {
    const tags = listScheduledTaskTags(tasks())
    const selected = activeTag()
    return selected && !tags.some((tag) => tag.toLowerCase() === selected.toLowerCase())
      ? [...tags, selected]
      : tags
  })

  const refreshSessions = async (items: readonly ScheduledTask[]) => {
    const serverIDs = [...new Set([
      ...props.availableServerIDs(),
      props.currentServerID() ?? "",
      ...items.map((task) => task.serverID),
    ].filter(Boolean))]
    const result = await loadScheduledPromptSessions(props.api, serverIDs)
    setSessions(result.sessions)
    if (result.failed) setError(props.t("error.sessions"))
    return !result.failed
  }

  const savedPromptById = (promptId: string) =>
    savedPrompts().find((prompt) => prompt.id === promptId)

  const isDanglingPromptRef = (task: ScheduledTask) =>
    Boolean(task.promptRef) && savedPromptsLoaded() && !savedPromptsFailed() &&
    !savedPromptById(task.promptRef!.promptId)

  const refresh = async (loadSessions = true) => {
    const currentRefresh = ++refreshID
    props.onCountChange?.(undefined)
    setLoading(true)
    setError("")
    try {
      const result = await props.api.list()
      if (currentRefresh !== refreshID) return
      setTasks(result)
      props.onCountChange?.(result.length)
      await refreshSavedPrompts()
      if (loadSessions) {
        const sessionsLoaded = await refreshSessions(result)
        if (!sessionsLoaded && currentRefresh === refreshID) setError(props.t("error.sessions"))
      }
    } catch {
      if (currentRefresh === refreshID) setError(props.t("error.refresh"))
    } finally {
      if (currentRefresh === refreshID) setLoading(false)
    }
  }

  onMount(() => {
    void refresh()
    const unsubscribe = props.api.on?.("run", () => void refresh())
    if (typeof unsubscribe === "function") onCleanup(() => unsubscribe())
  })

  const openCreate = async () => {
    setEditing(undefined)
    setFormError("")
    setError("")
    setEditorOpen(true)
    void refreshSavedPrompts()
    setSessionsLoading(true)
    try {
      await refreshSessions(tasks())
    } catch {
      setError(props.t("error.sessions"))
    } finally {
      setSessionsLoading(false)
    }
  }

  const openEdit = async (task: ScheduledTask) => {
    setEditing(task)
    setFormError("")
    setError("")
    setEditorOpen(true)
    void refreshSavedPrompts()
    setSessionsLoading(true)
    try {
      await refreshSessions(tasks())
    } catch {
      setError(props.t("error.sessions"))
    } finally {
      setSessionsLoading(false)
    }
  }

  const save = async (input: ScheduledPromptInput) => {
    const task = editing()
    if (!input.title.trim() || !(input.prompt?.trim() || input.promptRef?.promptId) || !input.serverID || !input.targetSessionID) {
      setFormError(props.t("error.save"))
      return
    }
    setSaving(true)
    setFormError("")
    try {
      if (task) await props.api.update({ ...input, id: task.id })
      else await props.api.add(input)
      setEditorOpen(false)
      await refresh(false)
    } catch {
      setFormError(props.t("error.saveFailed"))
    } finally {
      setSaving(false)
    }
  }

  const convertLegacy = async () => {
    const task = editing()
    if (!task || !props.api.convertLegacy || converting()) return
    setConverting(true)
    setFormError("")
    try {
      await props.api.convertLegacy({ id: task.id })
      setEditorOpen(false)
      await refresh(false)
    } catch {
      setFormError(props.t("error.convertFailed"))
    } finally {
      setConverting(false)
    }
  }

  const changeStatus = async (task: ScheduledTask) => {
    setWorkingID(task.id)
    setError("")
    try {
      await props.api.pause({ id: task.id, paused: task.status !== "paused" })
      await refresh()
    } catch {
      setError(props.t("error.status"))
    } finally {
      setWorkingID("")
    }
  }

  const runNow = async (task: ScheduledTask) => {
    setWorkingID(task.id)
    setError("")
    try {
      await props.api.runNow({ id: task.id })
      await refresh()
    } catch {
      setError(props.t("error.run"))
      await refresh()
    } finally {
      setWorkingID("")
    }
  }

  const remove = async (task: ScheduledTask) => {
    if (!await props.confirm(props.t("task.deleteConfirm", { title: task.title }))) return
    setWorkingID(task.id)
    setError("")
    try {
      await props.api.remove({ id: task.id })
      await refresh()
    } catch {
      setError(props.t("error.delete"))
    } finally {
      setWorkingID("")
    }
  }

  const sessionLabel = (serverID: string, sessionID: string) => {
    const session = sessions().find((item) => item.serverID === serverID && item.id === sessionID)
    return session?.title ? `${session.title} (${sessionID})` : sessionID
  }

  const destinationDescription = (task: ScheduledTask) => {
    const parent = sessionLabel(task.serverID, task.targetSessionID)
    if (task.destination === "target") return props.t("destination.selected", { chat: parent })
    if (task.destination === "task") {
      return task.taskSessionID
        ? props.t("destination.persistent", { chat: parent, child: sessionLabel(task.serverID, task.taskSessionID) })
        : props.t("destination.persistentNew", { chat: parent })
    }
    const lastDestination = [...task.history].reverse().find((run) => run.sessionID)?.sessionID
    return `${props.t("destination.new", { chat: parent })}${lastDestination ? props.t("destination.last", { chat: sessionLabel(task.serverID, lastDestination) }) : ""}`
  }

  const scheduleDescription = (task: ScheduledTask) => task.schedule.type === "interval"
    ? props.t("schedule.interval", { minutes: task.schedule.minutes })
    : props.t("schedule.once")

  return (
    <section class="scheduled-prompts-panel" aria-label={props.t("panel.aria")} aria-busy={loading()}>
      <header class="scheduled-prompts-header">
        <div>
          <h1>{props.t("panel.title")}</h1>
          <p>{props.t("panel.description")}</p>
        </div>
        <UI.Tooltip value={props.t("panel.refresh")}>
          <UI.IconButton
            icon="refresh"
            label={props.t("panel.refresh")}
            variant="neutral"
            size="small"
            busy={loading()}
            disabled={loading()}
            onClick={() => void refresh()}
          />
        </UI.Tooltip>
      </header>
      <Show when={error()}><p class="scheduled-prompts-error" role="alert">{error()}</p></Show>
      <PromptToolbar count={(
        <>
          {props.t("panel.count", { count: tasks().length })}
          <Show when={searchQuery().trim() || activeTag()}>
            <span class="scheduled-prompts-filtered-count">
              {props.t("panel.filteredCount", { count: filteredTasks().length })}
            </span>
          </Show>
        </>
      )}>
        <Show when={!editorOpen()}>
          <PromptCreateButton ui={UI} onClick={() => void openCreate()}>
            {props.t("panel.create")}
          </PromptCreateButton>
        </Show>
      </PromptToolbar>
      <Show when={!editorOpen() && tasks().length > 0}>
        <div class="scheduled-prompts-filters toolkit-prompt-filters">
          <UI.TextInput
            type="search"
            label={props.t("panel.search")}
            placeholder={props.t("panel.search")}
            value={searchQuery()}
            onInput={setSearchQuery}
          />
          <PromptTagFilter
            ui={UI}
            activeTag={activeTag()}
            tags={tagChoices()}
            label={props.t("panel.tagFilter")}
            allTagsLabel={props.t("panel.allTags")}
            onChange={setActiveTag}
          />
        </div>
      </Show>
      <Show when={editorOpen() && (editing() ?? "new")} keyed>
        {(task) => (
          <TaskEditor
            task={task === "new" ? undefined : task}
            ui={props.ui}
            sessions={sessions()}
            sessionsLoading={sessionsLoading()}
            savedPrompts={savedPrompts()}
            savedPromptsLoading={savedPromptsLoading()}
            savedPromptsFailed={savedPromptsFailed()}
            converting={converting()}
            saving={saving()}
            error={formError()}
            t={props.t}
            onCancel={() => {
              setEditorOpen(false)
              setFormError("")
            }}
            onSave={(input) => void save(input)}
            onConvertLegacy={() => void convertLegacy()}
            onRetrySavedPrompts={() => void refreshSavedPrompts()}
          />
        )}
      </Show>
      <Show when={!loading() && tasks().length === 0 && !editorOpen()}>
        <div class="scheduled-prompts-empty">
          <span class="scheduled-prompts-empty-mark" aria-hidden="true">◷</span>
          <p>{props.t("panel.empty")}</p>
        </div>
      </Show>
      <Show when={!loading() && tasks().length > 0 && filteredTasks().length === 0 && !editorOpen()}>
        <div class="scheduled-prompts-empty" role="note">
          <p>{props.t("panel.noMatches")}</p>
        </div>
      </Show>
      <ol class="scheduled-prompts-list">
        <For each={filteredTasks()}>{(task) => (
          <li>
            <PromptCard class={`scheduled-prompts-${task.status}`}>
              <div class="scheduled-prompts-card-head">
                <div class="scheduled-prompts-card-title">
                  <span class={`scheduled-prompts-status-dot scheduled-prompts-dot-${task.status}`} aria-hidden="true" />
                  <div>
                    <h2>{task.title}</h2>
                    <span class="scheduled-prompts-status">{props.t(`task.${task.status}`)}</span>
                  </div>
                </div>
                <div class="scheduled-prompts-next">
                  <span>{props.t("task.next")}</span>
                  <strong>{task.status === "done" ? "—" : formatTime(task.nextDueAt, props.locale)}</strong>
                </div>
              </div>
              <div class="scheduled-prompts-pills">
                <span>{scheduleDescription(task)}</span>
                <span>{props.t(`form.destination${task.destination === "target" ? "Target" : task.destination === "task" ? "Task" : "New"}`)}</span>
                <span>{task.busyPolicy === "queue" ? props.t("busy.queue") : props.t("busy.skip")}</span>
              </div>
              <Show when={task.pauseReason === "quota-exhausted"}>
                <p class="scheduled-prompts-destination" role="status">{props.t("reason.quota-exhausted")}</p>
              </Show>
              <Show when={task.pauseReason === "prompt-ref-missing" || task.pauseReason === "prompt-variable-missing"}>
                <p class="scheduled-prompts-destination" role="status">{props.t(reasonKeys[task.pauseReason ?? ""] ?? "reason.prompt-ref-missing")}</p>
              </Show>
              <Show when={isDanglingPromptRef(task)}>
                <p class="scheduled-prompts-error" role="alert">{props.t("task.promptRefMissing")}</p>
              </Show>
              <p class="scheduled-prompts-destination">
                <strong>{props.t("form.chat")}:</strong> <span>{destinationDescription(task)}</span>
                <span class="scheduled-prompts-server">{task.serverID}</span>
              </p>
              <Show when={task.tags?.length}>
                <ul class="scheduled-prompts-tags" aria-label={props.t("form.tags")}>
                  <For each={task.tags ?? []}>{(tag) => <li>{tag}</li>}</For>
                </ul>
              </Show>
              <Show when={task.promptRef}>
                {(promptRef) => (
                  <PromptDisclosure showLabel={props.t("message.label")}>
                    {savedPromptById(promptRef().promptId)?.title ?? promptRef().promptId}
                  </PromptDisclosure>
                )}
              </Show>
              <Show when={!task.promptRef}>
                <PromptDisclosure showLabel={props.t("message.label")}>{task.prompt}</PromptDisclosure>
              </Show>
              <PromptActions label={props.t("task.actions", { title: task.title })}>
                <UI.Button variant="neutral" size={promptCardActionSize} disabled={task.status === "done" || workingID() === task.id} onClick={() => void changeStatus(task)}>
                  {task.status === "paused" ? props.t("task.resume") : props.t("task.pause")}
                </UI.Button>
                <UI.Button variant="neutral" size={promptCardActionSize} disabled={saving() || workingID() === task.id} onClick={() => void openEdit(task)}>{props.t("task.edit")}</UI.Button>
                <Show when={isDanglingPromptRef(task)}>
                  <UI.Button variant="neutral" size={promptCardActionSize} disabled={saving() || workingID() === task.id} onClick={() => void openEdit(task)}>{props.t("task.repair")}</UI.Button>
                </Show>
                <UI.Button variant="neutral" size={promptCardActionSize} disabled={task.status !== "active" || workingID() === task.id} onClick={() => void runNow(task)}>{props.t("task.runNow")}</UI.Button>
                <UI.Button variant="danger" size={promptCardActionSize} disabled={workingID() === task.id} onClick={() => void remove(task)}>{props.t("task.delete")}</UI.Button>
              </PromptActions>
              <Show when={task.history?.length}>
                <PromptHistory label={props.t("history.title", { count: task.history.length })}>
                  <ol class="scheduled-prompts-history-runs">
                    <For each={[...task.history].reverse()}>{(run) => (
                      <li>
                        <time datetime={new Date(run.at).toISOString()}>{formatTime(run.at, props.locale)}</time>
                        <span class="scheduled-prompts-run-status">{run.status === "queued" ? props.t("history.queued") : run.status === "completed" ? props.t("history.completed") : run.status}</span>
                        <span>{reasonKeys[run.reason] ? props.t(reasonKeys[run.reason]) : run.reason || props.t("reason.unknown")}</span>
                        <Show when={run.sessionID}><span>{props.t("history.destination")}<code>{run.sessionID}</code></span></Show>
                        <Show when={run.promptId}>
                          <span>
                            {props.t("history.prompt", { prompt: savedPromptById(run.promptId!)?.title ?? run.promptId! })}
                            <Show when={run.revision}> · {props.t("history.revision", { revision: run.revision!.slice(0, 12) })}</Show>
                          </span>
                        </Show>
                      </li>
                    )}</For>
                  </ol>
                </PromptHistory>
              </Show>
            </PromptCard>
          </li>
        )}</For>
      </ol>
      <Show when={loading() && tasks().length === 0}><p class="scheduled-prompts-loading" role="status">{props.t("panel.loading")}</p></Show>
    </section>
  )
}
