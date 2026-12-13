import { Command, ComposerPill, Panel, Plugin, SettingsPage, Style } from "@opencode/plugin/gui"
import type { ComposerPillMenuProps, DialogHandle } from "@opencode/plugin/gui"
import { createRoot, getOwner, runWithOwner } from "solid-js"
import type { JSX, Owner } from "solid-js"
import { translateText } from "../../i18n"
import { ReusablePrompts } from "../contract"
import type { ReusablePromptsApi } from "../contract"
import { renderPrompt, promptVariables } from "../core"
import { capturePromptOrigin, insertPromptAtOrigin, promptOriginMatches } from "../invocation"
import type { PromptOrigin } from "../invocation"
import type { PromptRecord } from "../types"
import { ReusablePromptsManager } from "./manager"
import { PromptCompactPicker, PromptPicker, PromptVariableForm } from "./invocation"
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
  const api = ctx.main(ReusablePrompts) as unknown as ReusablePromptsApi
  const panelKey = reusablePromptsPanelKey(ctx.id)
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

  const beginPrompt = (origin: PromptOrigin | undefined, prompt: PromptRecord) => {
    const variables = promptVariables(prompt.body)
    if (variables.length === 0) {
      insert(origin, renderPrompt(prompt.body, {}))
      return
    }
    if (!origin) {
      toastOriginFailure(origin)
      return
    }

    openOwnedDialog((dialog) => (
      <PromptVariableForm
        ui={ctx.ui}
        dialog={dialog}
        prompt={prompt}
        origin={origin}
        currentSession={() => ctx.sessions.current()}
        t={t}
        onRouteChange={() => toastOriginFailure(origin)}
        onInsert={(text) => {
          insert(origin, text)
          dialog.close()
        }}
      />
    ))
  }

  const openPicker = (origin: PromptOrigin | undefined) => {
    if (!origin) {
      toastOriginFailure(origin)
      return
    }
    openOwnedDialog((dialog) => (
      <ctx.ui.Dialog title={t("picker.title")} description={t("picker.description")} size="large">
        <PromptPicker
          api={api}
          origin={origin}
          currentSession={() => ctx.sessions.current()}
          t={t}
          onRouteChange={() => toastOriginFailure(origin)}
          dismiss={() => dialog.close()}
          onSelect={(prompt) => {
            dialog.close()
            beginPrompt(origin, prompt)
          }}
        />
      </ctx.ui.Dialog>
    ))
  }

  const manager = (hideHeader = false, onUse?: (prompt: PromptRecord) => void) => (
    <ReusablePromptsManager
      api={api}
      t={t}
      hideHeader={hideHeader}
      onUse={onUse}
      confirm={(message) => ctx.dialogs.confirm({
        title: message,
        confirm: t("panel.delete"),
        danger: true,
      })}
    />
  )

  ctx.add(Style, styles)
  ctx.add(Style, invocationStyles)

  ctx.add(Panel, {
    id: REUSABLE_PROMPTS_PANEL_ID,
    region: "side",
    wide: true,
    list: () => [{ id: REUSABLE_PROMPTS_PANEL_ID, title: t("panel.title"), fallback: false }],
    render: () => manager(false, (prompt) => {
      const origin = capturePromptOrigin(ctx.sessions.current())
      if (!ctx.screen.current()?.composer.quotable()) {
        toastOriginFailure(origin)
        return
      }
      beginPrompt(origin, prompt)
    }),
  })

  ctx.add(SettingsPage, {
    id: REUSABLE_PROMPTS_PANEL_ID,
    icon: "file-document",
    get title() { return t("panel.title") },
    get entries() {
      return [{
        id: REUSABLE_PROMPTS_PANEL_ID,
        title: t("panel.title"),
        description: t("panel.description"),
        keywords: "saved reusable prompts templates markdown",
      }]
    },
    render: () => (
      <ctx.ui.SettingsLayout title={t("panel.title")} description={t("panel.description")}>
        {manager(true)}
      </ctx.ui.SettingsLayout>
    ),
  })

  ctx.add(ComposerPill, {
    id: REUSABLE_PROMPTS_PANEL_ID,
    order: 10,
    show: (input) => {
      if (!input.screen.composer.quotable()) return
      const origin = capturePromptOrigin(input.session)
      if (!origin) return
      return {
        label: t("pill.label"),
        title: t("pill.label"),
        icon: "file-document",
        menu: (menuInput: ComposerPillMenuProps) => (
          <PromptCompactPicker
            api={api}
            origin={origin}
            currentSession={() => ctx.sessions.current()}
            t={t}
            onRouteChange={() => toastOriginFailure(origin)}
            dismiss={menuInput.close}
            onSelect={(prompt) => {
              menuInput.close()
              beginPrompt(origin, prompt)
            }}
          />
        ),
      }
    },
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
    dialogOwner = null
    disposeDialogOwner()
  }
}
