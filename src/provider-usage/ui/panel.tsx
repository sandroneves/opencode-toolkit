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

  return (
    <div class="codex-panel">
        <div class="codex-panel-tabs" role="tablist" aria-label={translate(props.locale, "Cotas e uso")}>
        <button
          type="button"
          role="tab"
          id="codex-tab-quota"
          aria-controls="codex-panel-quota"
          aria-selected={tab() === "quota"}
          class="codex-panel-tab"
          classList={{ "codex-panel-tab-active": tab() === "quota" }}
          onClick={() => setTab("quota")}
        >
          {translate(props.locale, "Cotas")}
        </button>
        <Show when={props.usage}>
          <button
            type="button"
            role="tab"
            id="codex-tab-usage"
            aria-controls="codex-panel-usage"
            aria-selected={tab() === "usage"}
            class="codex-panel-tab"
            classList={{ "codex-panel-tab-active": tab() === "usage" }}
            onClick={() => setTab("usage")}
          >
            {translate(props.locale, "Uso")}
          </button>
        </Show>
        <button
          class="codex-panel-refresh"
          type="button"
          aria-label={translate(props.locale, "Atualizar cotas e uso")}
          title={translate(props.locale, "Atualizar cotas e uso")}
          aria-busy={props.refreshing()}
          disabled={props.refreshing()}
          onClick={props.refresh}
        >
          <props.ui.Icon name="refresh" size="small" />
        </button>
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
