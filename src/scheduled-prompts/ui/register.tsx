import { Command, MenuItem, Panel, Plugin, SettingsPage, Style } from "@opencode/plugin/gui"
import { promptPanelLauncher } from "../../ui/prompt-panel-launcher"
import { ScheduledPrompts } from "../contract"
import { ScheduledPromptsPanel, type ScheduledPromptsApi } from "./panel"
import type { TranslateText } from "./editor"
import styles from "./scheduled-prompts.css?inline"

type GuiContext = Parameters<Plugin.Setup>[0]
export const SCHEDULED_PROMPTS_PANEL_ID = "scheduled-prompts"

export function scheduledPromptsPanelKey(pluginID: string): string {
  return `${pluginID}:${SCHEDULED_PROMPTS_PANEL_ID}`
}

export type ScheduledPromptsTranslator = (
  locale: string,
  key: string,
  variables?: Record<string, string | number>,
) => string

/** Keys the host should add to its message catalog before registering this UI. */
export const SCHEDULED_PROMPTS_UI_KEYS = [
  "panel.title", "panel.description", "panel.refresh", "panel.create", "panel.empty", "panel.aria",
  "panel.count", "panel.loading", "panel.openChat", "error.refresh", "error.sessions", "error.save", "error.saveFailed",
  "error.status", "error.run", "error.delete", "form.edit", "form.new", "form.description",
  "form.saving", "form.save", "form.cancel", "form.title", "form.chat", "form.chooseChat",
  "form.searchChats", "form.noChats", "form.noMatchingChats", "form.loadingChats",
  "form.prompt", "form.schedule", "form.scheduleType", "form.interval", "form.once",
  "form.intervalMinutes", "form.localDateTime", "form.invalidInterval", "form.invalidDate",
  "form.destination", "form.destinationTarget", "form.destinationTask", "form.destinationNew",
  "form.busyPolicy", "form.queue", "form.skip", "session.server", "destination.selected",
  "destination.persistent", "destination.persistentNew", "destination.new", "destination.last",
  "schedule.interval", "schedule.once", "busy.queue", "busy.skip", "message.label",
  "task.active", "task.paused", "task.done", "task.next", "task.pause", "task.resume",
  "task.edit", "task.runNow", "task.delete", "task.deleteConfirm", "task.actions",
  "history.title", "history.queued", "history.completed", "history.destination",
  "reason.already-running", "reason.accepted-by-session", "reason.session-became-idle",
  "reason.activity-unverifiable", "reason.session-not-idle", "reason.session-unavailable",
  "reason.execution-error", "reason.missed-while-offline", "reason.unknown",
  "toast.failed", "toast.completed", "toast.queued", "toast.genericFailure",
  "settings.description", "settings.body", "command.description", "command.slash",
] as const

const runReasonKeys: Record<string, string> = {
  "already-running": "reason.already-running",
  "accepted-by-session": "reason.accepted-by-session",
  "session-became-idle": "reason.session-became-idle",
  "activity-unverifiable": "reason.activity-unverifiable",
  "session-not-idle": "reason.session-not-idle",
  "session-unavailable": "reason.session-unavailable",
  "execution-error": "reason.execution-error",
  "missed-while-offline": "reason.missed-while-offline",
  unknown: "reason.unknown",
}

export function registerScheduledPromptsUi(ctx: GuiContext, translateText: ScheduledPromptsTranslator): () => void {
  const ipc = ctx.main(ScheduledPrompts) as unknown as ScheduledPromptsApi
  const t: TranslateText = (key, variables) =>
    translateText(ctx.locale.locale(), key, variables)
  const panelID = SCHEDULED_PROMPTS_PANEL_ID
  const panelKey = scheduledPromptsPanelKey(ctx.id)
  const unsubscribe = ipc.on?.("run", (event) => {
    try {
      const failed = event.status === "failed"
      const completed = event.status === "completed"
      const title = event.title || t("panel.title")
      const toastTitle = failed
        ? t("toast.failed", { title })
        : completed
          ? t("toast.completed", { title })
          : t("toast.queued", { title })
      const reason = !event.reason
        ? t("reason.unknown")
        : runReasonKeys[event.reason]
          ? t(runReasonKeys[event.reason])
          : event.reason
      const destination = event.sessionID
        ? `${t("history.destination")}${event.sessionID}`
        : ""
      ctx.toast.show({
        title: toastTitle,
        description: [reason, destination].filter(Boolean).join(" · "),
        variant: failed ? "error" : "success",
      })
    } catch {
      ctx.toast.show({ title: t("toast.genericFailure"), variant: "error" })
    }
  })
  const panel = () => (
    <ScheduledPromptsPanel
      api={ipc}
      ui={ctx.ui}
      currentServerID={() => ctx.sessions.current()?.server.id}
      availableServerIDs={() => ctx.servers.list()}
      locale={ctx.locale.locale()}
      t={t}
      confirm={(message) => ctx.dialogs.confirm({
        title: message,
        confirm: t("task.delete"),
        danger: true,
      })}
    />
  )

  ctx.add(Style, styles)
  ctx.add(Panel, {
    id: panelID,
    region: "side",
    wide: true,
    list: () => [{ id: panelID, title: t("panel.title"), fallback: false }],
    render: panel,
  })
  ctx.add(MenuItem, promptPanelLauncher(ctx, {
    id: "scheduled-prompts-open-panel",
    panelKey,
    icon: "clock",
    keybind: `${ctx.id}.scheduled-prompts-open`,
    title: () => t("panel.title"),
  }))
  ctx.add(SettingsPage, {
    id: panelID,
    icon: "clock",
    get title() { return t("panel.title") },
    get entries() {
      return [{
        id: panelID,
        title: t("panel.title"),
        description: t("settings.description"),
        keywords: "scheduled prompts agenda tarefas prompts",
      }]
    },
    render: () => (
      <ctx.ui.SettingsLayout title={t("panel.title")} description={t("settings.body")}>
        <ScheduledPromptsPanel
          api={ipc}
          ui={ctx.ui}
          currentServerID={() => ctx.sessions.current()?.server.id}
          availableServerIDs={() => ctx.servers.list()}
          locale={ctx.locale.locale()}
          t={t}
          confirm={(message) => ctx.dialogs.confirm({
            title: message,
            confirm: t("task.delete"),
            danger: true,
          })}
          hideHeader
        />
      </ctx.ui.SettingsLayout>
    ),
  })
  ctx.add(Command, {
    id: "scheduled-prompts-open",
    bind: "ctrl+alt+a",
    section: "session",
    get title() { return t("panel.title") },
    get description() { return t("command.description") },
    featured: true,
    keywords: "scheduled prompts agenda tarefas prompts",
    slash: { name: t("command.slash") },
    run: () => {
      const session = ctx.sessions.current()
      if (session) ctx.layout.open(panelKey, session)
      else ctx.toast.show({ title: t("panel.openChat") })
    },
  })
  return () => {
    if (typeof unsubscribe === "function") unsubscribe()
  }
}
