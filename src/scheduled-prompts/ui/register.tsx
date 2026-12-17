import { Command, MenuItem, Panel, Plugin, Style } from "@opencode/plugin/gui"
import { promptCountLabel } from "../../i18n"
import { createPromptCount } from "../../ui/prompt-count"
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
  "panel.count", "panel.loading", "panel.openChat", "panel.search", "panel.tagFilter", "panel.allTags", "panel.noMatches", "panel.filteredCount",
  "error.refresh", "error.sessions", "error.save", "error.saveFailed", "error.savedPrompts", "error.convertFailed",
  "error.status", "error.run", "error.delete", "form.edit", "form.new", "form.description",
  "form.saving", "form.save", "form.cancel", "form.title", "form.chat", "form.chooseChat",
  "form.searchChats", "form.noChats", "form.noMatchingChats", "form.loadingChats",
  "form.savedPrompt", "form.chooseSavedPrompt", "form.searchSavedPrompts", "form.noSavedPrompts",
  "form.noMatchingSavedPrompts", "form.loadingSavedPrompts", "form.promptVariables", "form.variablesInvalid",
  "form.savedPromptMissing", "form.convertLegacy", "form.convertLegacyHint",
  "form.retrySavedPrompts",
  "form.prompt", "form.tags", "form.tagHint", "form.schedule", "form.scheduleType", "form.interval", "form.once",
  "form.intervalMinutes", "form.localDateTime", "form.invalidInterval", "form.invalidDate",
  "form.destination", "form.destinationTarget", "form.destinationTask", "form.destinationNew",
  "form.busyPolicy", "form.queue", "form.skip", "session.server", "destination.selected",
  "destination.persistent", "destination.persistentNew", "destination.new", "destination.last",
  "schedule.interval", "schedule.once", "busy.queue", "busy.skip", "message.label",
  "task.active", "task.paused", "task.done", "task.next", "task.pause", "task.resume",
  "task.edit", "task.runNow", "task.delete", "task.deleteConfirm", "task.actions",
  "task.savedPrompt", "task.promptRefMissing", "task.repair",
  "history.title", "history.queued", "history.completed", "history.destination", "history.prompt", "history.revision",
  "reason.already-running", "reason.accepted-by-session", "reason.session-became-idle",
  "reason.activity-unverifiable", "reason.session-not-idle", "reason.session-unavailable",
  "reason.execution-error", "reason.missed-while-offline", "reason.quota-exhausted",
  "reason.prompt-ref-missing", "reason.prompt-variable-missing", "reason.unknown",
  "toast.failed", "toast.completed", "toast.queued", "toast.genericFailure",
  "command.description", "command.slash",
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
  "quota-exhausted": "reason.quota-exhausted",
  "prompt-ref-missing": "reason.prompt-ref-missing",
  "prompt-variable-missing": "reason.prompt-variable-missing",
  unknown: "reason.unknown",
}

export function registerScheduledPromptsUi(ctx: GuiContext, translateText: ScheduledPromptsTranslator): () => void {
  const ipc = ctx.main(ScheduledPrompts) as unknown as ScheduledPromptsApi
  const t: TranslateText = (key, variables) =>
    translateText(ctx.locale.locale(), key, variables)
  const panelID = SCHEDULED_PROMPTS_PANEL_ID
  const panelKey = scheduledPromptsPanelKey(ctx.id)
  const promptCount = createPromptCount(async () => {
    const tasks = await ipc.list()
    return tasks.length
  })
  const setPromptCount = (count: number | undefined) => promptCount.update(count)
  void promptCount.refresh()
  const unsubscribe = ipc.on?.("run", (event) => {
    try {
      const failed = event.status === "failed" || event.status === "paused"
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
      onCountChange={setPromptCount}
      onSavedPromptsError={() => ctx.toast.show({
        title: t("error.savedPrompts"),
        variant: "error",
      })}
      confirm={(message) => ctx.dialogs.confirm({
        title: message,
        confirm: t("task.delete"),
        danger: true,
      })}
    />
  )
  const scheduledPromptsPanelTab = {
    id: panelID,
    get title() {
      return t("panel.title")
    },
    label: () => (
      <div
        style={{
          display: "flex",
          "align-items": "center",
          gap: "4px",
          width: "100%",
          "justify-content": "flex-start",
          "text-align": "left",
        }}
      >
        <ctx.ui.Icon name="clock" size="small" />
        <span>{t("panel.title")}</span>
      </div>
    ),
    fallback: false,
  }

  ctx.add(Style, styles)
  ctx.add(Panel, {
    id: panelID,
    region: "side",
    wide: true,
    list: () => [scheduledPromptsPanelTab],
    render: panel,
  })
  const launcherForCount = (count: number | undefined) => promptPanelLauncher(ctx, {
    id: "scheduled-prompts-open-panel",
    panelKey,
    icon: "clock",
    keybind: `${ctx.id}.scheduled-prompts-open`,
    title: () => t("panel.title"),
    description: count === undefined ? undefined : () => promptCountLabel(ctx.locale.locale(), count),
  })
  ctx.add(MenuItem, () => {
    const count = promptCount.value()
    return launcherForCount(count)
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
    promptCount.dispose()
    if (typeof unsubscribe === "function") unsubscribe()
  }
}
