import { Show, createSignal, type JSX } from "solid-js"
import type { Ui } from "@opencode/plugin/gui"
import type { AppLocaleSource } from "../format"
import { usageText } from "../format"
const translate = usageText

export function PanelTabs(props: {
  idPrefix: string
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
      <div class="codex-panel-tabs">
        <div class="codex-panel-tablist" role="tablist" aria-label={translate(props.locale, "Cotas e uso")}>
          <button
            type="button"
            role="tab"
            id={`${props.idPrefix}-tab-quota`}
            ref={quotaTab}
            tabIndex={tab() === "quota" ? 0 : -1}
            aria-controls={`${props.idPrefix}-panel-quota`}
            aria-selected={tab() === "quota"}
            class="codex-panel-tab"
            classList={{ "codex-panel-tab-active": tab() === "quota" }}
            onClick={() => setTab("quota")}
            onKeyDown={onTabKeyDown}
          >
            <props.ui.Icon name="speed-test" size="small" />
            {translate(props.locale, "Cotas")}
          </button>
          <Show when={props.usage}>
            <button
              type="button"
              role="tab"
              id={`${props.idPrefix}-tab-usage`}
              ref={usageTab}
              tabIndex={tab() === "usage" ? 0 : -1}
              aria-controls={`${props.idPrefix}-panel-usage`}
              aria-selected={tab() === "usage"}
              class="codex-panel-tab"
              classList={{ "codex-panel-tab-active": tab() === "usage" }}
              onClick={() => setTab("usage")}
              onKeyDown={onTabKeyDown}
            >
              <props.ui.Icon name="window-analytics" size="small" />
              {translate(props.locale, "Uso")}
            </button>
          </Show>
        </div>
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
        id={`${props.idPrefix}-panel-quota`}
        role="tabpanel"
        aria-labelledby={`${props.idPrefix}-tab-quota`}
        tabIndex={0}
        hidden={tab() !== "quota"}
      >
        <Show when={tab() === "quota"}>{props.quota()}</Show>
      </div>
      <Show when={props.usage}>
        <div
          class="codex-panel-content"
          id={`${props.idPrefix}-panel-usage`}
          role="tabpanel"
          aria-labelledby={`${props.idPrefix}-tab-usage`}
          tabIndex={0}
          hidden={tab() !== "usage"}
        >
          <Show when={tab() === "usage" && props.usage}>{props.usage?.()}</Show>
        </div>
      </Show>
    </div>
  )
}
