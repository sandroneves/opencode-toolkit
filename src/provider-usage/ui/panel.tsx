import { Show, createSignal, type JSX } from "solid-js"
import type { Ui } from "@opencode/plugin/gui"
import type { AppLocaleSource } from "../format"
import { usageText } from "../format"
const translate = usageText

export function PanelTabs(props: {
  ui: Ui
  locale: AppLocaleSource
  quota: () => JSX.Element
  usage?: () => JSX.Element
  refresh: () => void
  refreshing: () => boolean
}) {
  const [tab, setTab] = createSignal<"quota" | "usage">("quota")
  let quotaTab!: HTMLButtonElement
  let usageTab!: HTMLButtonElement
  const selectTab = (next: "quota" | "usage", focus = false) => {
    if (next === "usage" && !props.usage) return
    setTab(next)
    if (focus) (next === "quota" ? quotaTab : usageTab)?.focus()
  }
  const onTabKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft" || event.key === "Home" || event.key === "End") {
      event.preventDefault()
      const next = !props.usage || event.key === "Home" ? "quota"
        : event.key === "End" ? "usage"
        : tab() === "quota" ? "usage" : "quota"
      selectTab(next, true)
    }
  }

  return (
    <div class="codex-panel">
        <div class="codex-panel-tabs" role="tablist" aria-label={translate(props.locale, "Cotas e uso")}>
        <button
          type="button"
          role="tab"
          id="codex-tab-quota"
          ref={quotaTab}
          tabIndex={tab() === "quota" ? 0 : -1}
          aria-controls="codex-panel-quota"
          aria-selected={tab() === "quota"}
          class="codex-panel-tab"
          classList={{ "codex-panel-tab-active": tab() === "quota" }}
          onClick={() => setTab("quota")}
          onKeyDown={onTabKeyDown}
        >
          {translate(props.locale, "Cotas")}
        </button>
        <Show when={props.usage}>
          <button
            type="button"
            role="tab"
            id="codex-tab-usage"
            ref={usageTab}
            tabIndex={tab() === "usage" ? 0 : -1}
            aria-controls="codex-panel-usage"
            aria-selected={tab() === "usage"}
            class="codex-panel-tab"
            classList={{ "codex-panel-tab-active": tab() === "usage" }}
            onClick={() => setTab("usage")}
            onKeyDown={onTabKeyDown}
          >
            {translate(props.locale, "Uso")}
          </button>
        </Show>
        <props.ui.Tooltip value={translate(props.locale, "Atualizar cotas e uso")}>
        <props.ui.IconButton
          class="codex-panel-refresh"
          icon="refresh"
          label={translate(props.locale, "Atualizar cotas e uso")}
          variant="neutral"
          size="small"
          busy={props.refreshing()}
          disabled={props.refreshing()}
          onClick={props.refresh}
        />
        </props.ui.Tooltip>
      </div>
      <div
        class="codex-panel-content"
        classList={{ "codex-panel-content-quota": tab() === "quota" }}
        id={tab() === "quota" ? "codex-panel-quota" : "codex-panel-usage"}
        role="tabpanel"
        aria-labelledby={tab() === "quota" ? "codex-tab-quota" : "codex-tab-usage"}
        tabIndex={0}
      >
        <Show when={tab() === "quota"}>{props.quota()}</Show>
        <Show when={tab() === "usage" && props.usage}>{props.usage?.()}</Show>
      </div>
    </div>
  )
}
