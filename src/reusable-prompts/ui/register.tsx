import { Command, MenuItem, Panel, Plugin, Style } from "@opencode/plugin/gui"
import type { DialogHandle } from "@opencode/plugin/gui"
import { createRoot, getOwner, runWithOwner } from "solid-js"
import type { JSX, Owner } from "solid-js"
import { promptCountLabel, translateText } from "../../i18n"
import { createPromptCount } from "../../ui/prompt-count"
import { promptPanelLauncher } from "../../ui/prompt-panel-launcher"
import { createPromptLibraryApi } from "../api"
import { ReusablePrompts } from "../contract"
import type { ReusablePromptsApi } from "../contract"
import { renderPrompt, promptVariables } from "../core"
import { capturePromptOrigin, insertPromptAtOrigin, promptOriginMatches } from "../invocation"
import type { PromptOrigin } from "../invocation"
import type { PromptRecord } from "../types"
import { ReusablePromptsManager } from "./manager"
import { PromptPicker, PromptVariableForm } from "./invocation"
import { createReusablePromptChanges } from "./library"
import styles from "./reusable-prompts.css?inline"
import invocationStyles from "./invocation.css?inline"

type GuiContext = Parameters<Plugin.Setup>[0]

export const REUSABLE_PROMPTS_PANEL_ID = "reusable-prompts"

export function reusablePromptsPanelKey(pluginID: string): string {
  return `${pluginID}:${REUSABLE_PROMPTS_PANEL_ID}`
}

export function registerReusablePromptsUi(
  ctx: GuiContext,
  translate: (locale: string, key: string, variables?: Record<string, string | number>) => string = translateText,
): () => void {
  const t = (key: string, variables?: Record<string, string | number>) => translate(
    ctx.locale.locale(),
    key.startsWith("reusable.") ? key : `reusable.${key}`,
    variables,
  )
  const api = createPromptLibraryApi(ctx.main(ReusablePrompts) as unknown as ReusablePromptsApi)
  const changes = createReusablePromptChanges()
  const panelKey = reusablePromptsPanelKey(ctx.id)
  const promptCount = createPromptCount(async () => {
    const snapshot = await api.list()
    return snapshot.prompts.length
  })
  const unsubscribeCount = changes.subscribe(() => { void promptCount.refresh() })
  void promptCount.refresh()
  const activeTab = () => ctx.tabs.list().find((tab) => tab.active)?.key
  let dialogOwner: Owner | null = null
  const disposeDialogOwner = createRoot((dispose) => {
    dialogOwner = getOwner()
    return dispose
  })

  const openOwnedDialog = (render: (dialog: DialogHandle) => JSX.Element) => {
    let handle: DialogHandle | undefined
    if (dialogOwner) runWithOwner(dialogOwner, () => { handle = ctx.dialogs.open(render) })
    return handle
  }

  const toastOriginFailure = (origin: PromptOrigin | undefined) => {
    const current = ctx.sessions.current()
    if (!origin) {
      ctx.toast.show({ title: t("toast.noSession"), variant: "default" })
    } else if (!promptOriginMatches(origin, current)) {
      ctx.toast.show({ title: t("toast.navigationChanged"), variant: "default" })
    } else {
      ctx.toast.show({ title: t("toast.unavailable"), variant: "default" })
    }
  }

  const insert = (origin: PromptOrigin | undefined, text: string): boolean => {
    const current = ctx.sessions.current()
    const composer = ctx.screen.current()?.composer
    if (!insertPromptAtOrigin(origin, current, composer, text)) {
      toastOriginFailure(origin)
      return false
    }
    return true
  }

  const canUse = (origin: PromptOrigin | undefined) =>
    promptOriginMatches(origin, ctx.sessions.current()) && Boolean(ctx.screen.current()?.composer.quotable())

  const insertAndRecordUse = (origin: PromptOrigin | undefined, prompt: PromptRecord, text: string): boolean => {
    try {
      if (!insert(origin, text)) return false
    } catch {
      toastOriginFailure(origin)
      return false
    }
    const notifyHistoryFailure = () => {
      ctx.toast.show({ title: t("toast.useHistoryFailed"), variant: "default" })
    }
    try {
      void api.recordUse({ id: prompt.id }).then(changes.recordChanged, notifyHistoryFailure)
    } catch {
      notifyHistoryFailure()
    }
    return true
  }

  const beginPrompt = (origin: PromptOrigin | undefined, prompt: PromptRecord, closePicker?: () => void) => {
    if (!origin || !canUse(origin)) {
      toastOriginFailure(origin)
      return
    }
    const variables = promptVariables(prompt.body)
    if (variables.length === 0) {
      if (insertAndRecordUse(origin, prompt, renderPrompt(prompt.body, {}))) closePicker?.()
      return
    }

    const form = openOwnedDialog((dialog) => (
      <PromptVariableForm
        ui={ctx.ui}
        dialog={dialog}
        prompt={prompt}
        origin={origin}
        currentSession={() => ctx.sessions.current()}
        activeTab={activeTab}
        canUse={() => canUse(origin)}
        t={t}
        onRouteChange={() => toastOriginFailure(origin)}
        onInsert={(text) => {
          if (insertAndRecordUse(origin, prompt, text)) dialog.close()
        }}
      />
    ))
    if (form) closePicker?.()
  }

  const openPicker = (origin: PromptOrigin | undefined) => {
    if (!origin) {
      toastOriginFailure(origin)
      return
    }
    openOwnedDialog((dialog) => (
      <ctx.ui.Dialog title={t("picker.title")} closable={false} size="large">
        <PromptPicker
          ui={ctx.ui}
          api={api}
          changes={changes}
          origin={origin}
          locale={ctx.locale.locale()}
          currentSession={() => ctx.sessions.current()}
          activeTab={activeTab}
          canUse={() => canUse(origin)}
          t={t}
          confirm={(message) => ctx.dialogs.confirm({
            title: message,
            confirm: t("panel.delete"),
            danger: true,
          })}
          hideHeader
          onRouteChange={() => toastOriginFailure(origin)}
          dismiss={() => dialog.close()}
          onSelect={(prompt) => beginPrompt(origin, prompt, () => dialog.close())}
        />
      </ctx.ui.Dialog>
    ))
  }

  const useInCurrentChat = (prompt: PromptRecord) => beginPrompt(capturePromptOrigin(ctx.sessions.current()), prompt)
  const manager = () => (
    <ReusablePromptsManager
      ui={ctx.ui}
      api={api}
      changes={changes}
      t={t}
      locale={ctx.locale.locale()}
      canUse={() => canUse(capturePromptOrigin(ctx.sessions.current()))}
      onUse={useInCurrentChat}
      confirm={(message) => ctx.dialogs.confirm({
        title: message,
        confirm: t("panel.delete"),
        danger: true,
      })}
    />
  )

  ctx.add(Style, styles)
  ctx.add(Style, invocationStyles)

  const reusablePromptsPanelTab = {
    id: REUSABLE_PROMPTS_PANEL_ID,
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
        <ctx.ui.Icon name="file-document" size="small" />
        <span>{t("panel.title")}</span>
      </div>
    ),
    fallback: false,
  }

  ctx.add(Panel, {
    id: REUSABLE_PROMPTS_PANEL_ID,
    region: "side",
    wide: true,
    list: () => [reusablePromptsPanelTab],
    render: () => manager(),
  })
  const launcherForCount = (count: number | undefined) => promptPanelLauncher(ctx, {
    id: "reusable-prompts-open-panel",
    panelKey,
    icon: "file-document",
    keybind: `${ctx.id}.reusable-prompts-open-panel`,
    title: () => t("panel.title"),
    description: count === undefined ? undefined : () => promptCountLabel(ctx.locale.locale(), count),
  })
  let launcher = launcherForCount(promptCount.value())
  ctx.add(MenuItem, () => {
    const count = promptCount.value()
    launcher = launcherForCount(count)
    return launcher
  })

  ctx.add(Command, {
    id: "reusable-prompts-open-panel",
    get title() { return launcher.title },
    bind: "ctrl+alt+u",
    section: "session",
    get enabled() { return Boolean(ctx.sessions.current()) },
    run: launcher.run,
  })
  ctx.add(Command, {
    id: "reusable-prompts-open",
    get title() { return t("command.title") },
    get description() { return t("command.description") },
    keywords: "saved reusable prompts templates",
    featured: true,
    slash: { name: "prompt" },
    run: () => {
      const current = ctx.sessions.current()
      const origin = capturePromptOrigin(current)
      if (!origin) {
        toastOriginFailure(origin)
        return
      }
      if (!ctx.screen.current()?.composer.quotable()) {
        toastOriginFailure(origin)
        return
      }
      openPicker(origin)
    },
  })

  return () => {
    promptCount.dispose()
    unsubscribeCount()
    dialogOwner = null
    disposeDialogOwner()
  }
}
