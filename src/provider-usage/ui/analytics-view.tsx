import { For, Show, createEffect, createMemo, createSignal } from "solid-js"
import type { IconName, Ui } from "@opencode/plugin/gui"
import type { AppLocaleSource } from "../format"
import { usageText } from "../format"
import {
  filterModelUsage,
  hasModelConsumption,
  processedTokens,
  type AnalyticsModel,
  type AnalyticsRange,
  type AnalyticsStats,
} from "../analytics"

const text = usageText

function localeTag(locale: AppLocaleSource): string {
  const parts = locale.toLowerCase().replaceAll("_", "-").split("-")
  const language = parts[0]
  if (language === "pt") return "pt-BR"
  if (language === "es") return "es-ES"
  if (language === "it") return "it-IT"
  if (language === "fr") return "fr-FR"
  if (language === "de") return "de-DE"
  if (language === "zh") {
    const traditional = parts.includes("hant") || ["tw", "hk", "mo"].some((region) => parts.includes(region))
    return traditional ? "zh-Hant" : "zh-Hans"
  }
  return "en-US"
}

function money(value: number, locale: AppLocaleSource): string {
  return new Intl.NumberFormat(localeTag(locale), {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 4,
  }).format(value)
}

function count(value: number, locale: AppLocaleSource): string {
  return new Intl.NumberFormat(localeTag(locale), {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value)
}

function sessionTitle(title: string, locale: AppLocaleSource): string {
  const generatedTitle = title.match(/^Sessão (.+)$/)
  return generatedTitle ? text(locale, "Sessão {id}", { id: generatedTitle[1] }) : title
}

function tokenBuckets(models: readonly AnalyticsModel[]) {
  return models.reduce(
    (sum, model) => ({
      input: sum.input + model.tokens.input,
      cacheRead: sum.cacheRead + model.tokens.cache.read,
      cacheWrite: sum.cacheWrite + model.tokens.cache.write,
      output: sum.output + model.tokens.output + model.tokens.reasoning,
    }),
    { input: 0, cacheRead: 0, cacheWrite: 0, output: 0 },
  )
}

export interface UsageAnalyticsProps {
  idPrefix: string
  ui: Ui
  locale: AppLocaleSource
  icon: IconName
  refreshVersion: () => number
  /** Loads local OpenCode analytics only; no network request is made by this view. */
  load: (range: AnalyticsRange, sessionID?: string) => Promise<AnalyticsStats>
}

export function UsageAnalytics(props: UsageAnalyticsProps) {
  const [range, setRange] = createSignal<AnalyticsRange>("7d")
  const [provider, setProvider] = createSignal("all")
  const [sessionID, setSessionID] = createSignal("")
  const [stats, setStats] = createSignal<AnalyticsStats>()
  const [loading, setLoading] = createSignal(false)
  const [error, setError] = createSignal<string>()
  let requestID = 0
  let lastRefreshVersion = props.refreshVersion()

  const ranges: Array<{ value: AnalyticsRange; label: string }> = [
    { value: "today", label: text(props.locale, "Hoje") },
    { value: "24h", label: text(props.locale, "24 horas") },
    { value: "7d", label: text(props.locale, "7 dias") },
    { value: "30d", label: text(props.locale, "30 dias") },
    { value: "90d", label: text(props.locale, "90 dias") },
    { value: "all", label: text(props.locale, "Todo o período") },
  ]

  const models = createMemo(() => filterModelUsage(stats()?.models ?? [], provider()))
  const consumedModels = createMemo(() => models().filter(hasModelConsumption))
  const detailRows = createMemo(() => {
    const data = stats()
    return filterModelUsage(data?.modelDays?.length ? data.modelDays : data?.models ?? [], provider())
  })
  const providers = createMemo(() =>
    [...new Set((stats()?.models ?? []).map((model) => model.model.providerID))].sort(),
  )
  const cost = createMemo(() => models().reduce((sum, model) => sum + model.cost, 0))
  const tokenTotal = createMemo(() => models().reduce((sum, model) => sum + processedTokens(model.tokens), 0))
  const buckets = createMemo(() => tokenBuckets(models()))
  const sessionTotal = createMemo(() => provider() === "all"
    ? stats()?.sessions ?? 0
    : stats()?.providerSessions?.[provider()] ?? 0)
  const requestTotal = createMemo(() => models().reduce((sum, model) => sum + model.steps, 0))
  const activities = createMemo(() => {
    const rows = detailRows()
    if (rows.some((row) => row.date)) {
      const totals = new Map<string, number>()
      for (const row of rows) {
        if (row.date) totals.set(row.date, (totals.get(row.date) ?? 0) + row.steps)
      }
      return [...totals].map(([date, steps]) => ({ date, steps }))
        .sort((a, b) => a.date.localeCompare(b.date)).slice(-14)
    }
    return stats()?.activity.slice(-14) ?? []
  })
  const maxActivity = createMemo(() => Math.max(1, ...activities().map((day) => day.steps)))

  const refresh = async (nextRange = range(), nextSession = sessionID()) => {
    const currentRequest = ++requestID
    setLoading(true)
    setError(undefined)
    try {
      const result = await props.load(nextRange, nextSession || undefined)
      if (currentRequest === requestID) setStats(result)
    } catch (cause) {
      if (currentRequest === requestID) {
        setError(cause instanceof Error ? cause.message : text(props.locale, "Não foi possível carregar o histórico."))
      }
    } finally {
      if (currentRequest === requestID) setLoading(false)
    }
  }

  createEffect(() => {
    const version = props.refreshVersion()
    if (version === lastRefreshVersion) return
    lastRefreshVersion = version
    void refresh()
  })
  void refresh()

  const cacheShare = (model: AnalyticsModel) => {
    const total = model.tokens.input + model.tokens.cache.read
    return total > 0 ? `${Math.floor((model.tokens.cache.read / total) * 1000) / 10}%` : "—"
  }
  const tokenLegend = () => [
    { label: text(props.locale, "Entrada"), value: buckets().input, key: "input" },
    { label: text(props.locale, "Cache lido"), value: buckets().cacheRead, key: "cache-read" },
    { label: text(props.locale, "Cache gravado"), value: buckets().cacheWrite, key: "cache-write" },
    { label: text(props.locale, "Saída"), value: buckets().output, key: "output" },
  ]

  return (
    <section class="codex-analytics" aria-labelledby={`${props.idPrefix}-title`}>
      <header class="codex-analytics-head">
        <div class="codex-header-main">
          <div class="codex-header-icon"><props.ui.Icon name={props.icon} size="large" /></div>
          <div class="codex-header-copy">
            <h2 id={`${props.idPrefix}-title`} class="codex-title">{text(props.locale, "Uso detalhado")}</h2>
            <div class="codex-subtitle">{text(props.locale, "Histórico de sessões do OpenCode")}</div>
          </div>
        </div>
        <Show when={loading()}>
          <span class="codex-analytics-loading" role="status">{text(props.locale, "Atualizando…")}</span>
        </Show>
      </header>

      <div class="codex-analytics-filters">
        <div>
          <span>{text(props.locale, "Período")}</span>
          <props.ui.Select label={text(props.locale, "Período")} value={range()} options={ranges} onChange={(next) => {
            setRange(next)
            void refresh(next)
          }} />
        </div>
        <div>
          <span>{text(props.locale, "Provedor")}</span>
          <props.ui.Select
            label={text(props.locale, "Provedor")}
            value={provider()}
            options={[
              { value: "all", label: text(props.locale, "Todos") },
              ...providers().map((item) => ({ value: item, label: item })),
            ]}
            onChange={setProvider}
          />
        </div>
        <div>
          <span>{text(props.locale, "Sessão + subagentes")}</span>
          <props.ui.Select label={text(props.locale, "Sessão + subagentes")} value={sessionID()} options={[
            { value: "", label: text(props.locale, "Todas") },
            ...(stats()?.sessionOptions ?? []).map((item) => ({ value: item.id, label: sessionTitle(item.title, props.locale) })),
          ]} onChange={(next) => {
            setSessionID(next)
            void refresh(range(), next)
          }} />
        </div>
      </div>

      <Show when={error()}>
        <div class="codex-analytics-error" role="alert">
          <span>{error()}</span>
          <props.ui.Button size="small" variant="neutral" onClick={() => void refresh()}>{text(props.locale, "Tentar novamente")}</props.ui.Button>
        </div>
      </Show>
      <Show when={stats()} fallback={
        <div class="codex-analytics-empty" role={loading() ? "status" : "note"}>
          {loading() ? text(props.locale, "Carregando histórico…") : text(props.locale, "Nenhum dado de uso disponível.")}
        </div>
      }>
        <div class="codex-analytics-content" aria-busy={loading()}>
          <div class="codex-analytics-metrics">
            <article><span>{text(props.locale, "Custo estimado")}</span><strong>{money(cost(), props.locale)}</strong></article>
            <article><span>{text(props.locale, "Tokens processados")}</span><strong>{count(tokenTotal(), props.locale)}</strong></article>
            <article><span>{text(props.locale, "Sessões")}</span><strong>{count(sessionTotal(), props.locale)}</strong></article>
            <article><span>{text(props.locale, "Requisições")}</span><strong>{count(requestTotal(), props.locale)}</strong></article>
          </div>

          <section class="codex-analytics-section" aria-labelledby={`${props.idPrefix}-tokens`}>
            <h3 id={`${props.idPrefix}-tokens`}>{text(props.locale, "Tokens por tipo")}</h3>
            <div class="codex-analytics-tokenbar" role="img" aria-label={text(props.locale, "Divisão de tokens")}>
              <For each={tokenLegend()}>{(bucket) =>
                <div class={`codex-analytics-token-${bucket.key}`}
                  style={{ width: `${tokenTotal() > 0 ? bucket.value / tokenTotal() * 100 : 0}%` }}
                  title={`${bucket.label}: ${count(bucket.value, props.locale)}`} />
              }</For>
            </div>
            <ul class="codex-analytics-tokenlegend">
              <For each={tokenLegend()}>{(bucket) =>
                <li><i class={`codex-analytics-swatch codex-analytics-token-${bucket.key}`} />
                  <span>{bucket.label}</span><strong>{count(bucket.value, props.locale)}</strong>
                </li>
              }</For>
            </ul>
          </section>

          <section class="codex-analytics-section" aria-labelledby={`${props.idPrefix}-activity`}>
            <h3 id={`${props.idPrefix}-activity`}>{text(props.locale, "Atividade diária")}</h3>
            <Show when={provider() === "all"} fallback={<p>{text(props.locale, "O gráfico diário não é separado por provedor.")}</p>}>
              <Show when={activities().length > 0} fallback={<p>{text(props.locale, "Nenhuma atividade neste período.")}</p>}>
                <div class="codex-analytics-chart" role="img" aria-label={text(props.locale, "Etapas por dia")}>
                  <For each={activities()}>{(day) =>
                    <div class="codex-analytics-day" title={`${day.date}: ${text(props.locale, "{count} etapas", { count: day.steps })}`}>
                      <div style={{ height: `${Math.max(3, day.steps / maxActivity() * 100)}%` }} />
                      <span>{day.date.slice(5)}</span>
                    </div>
                  }</For>
                </div>
                <ul class="codex-analytics-visually-hidden" aria-label={text(props.locale, "Etapas por dia")}>
                  <For each={activities()}>{(day) =>
                    <li>{day.date}: {text(props.locale, "{count} etapas", { count: day.steps })}</li>
                  }</For>
                </ul>
              </Show>
            </Show>
          </section>

          <section class="codex-analytics-section" aria-labelledby={`${props.idPrefix}-models`}>
            <h3 id={`${props.idPrefix}-models`}>{text(props.locale, "Por provedor e modelo")}</h3>
            <Show when={consumedModels().length > 0} fallback={<p>{text(props.locale, "Sem uso de modelos neste período.")}</p>}>
              <div
                class="codex-analytics-table-wrap"
                role="region"
                aria-label={text(props.locale, "Uso por modelo")}
                tabIndex={0}
              >
                <table class="codex-analytics-table">
                  <caption class="codex-analytics-visually-hidden">{text(props.locale, "Uso por modelo")}</caption>
                  <thead><tr>
                    <th scope="col">{text(props.locale, "Modelo")}</th>
                    <th scope="col">{text(props.locale, "Provedor")}</th>
                    <th scope="col">{text(props.locale, "Tokens")}</th>
                    <th scope="col">{text(props.locale, "Cache")}</th>
                    <th scope="col">{text(props.locale, "Sem preço")}</th>
                    <th scope="col">{text(props.locale, "Custo")}</th>
                  </tr></thead>
                  <tbody>
                    <For each={[...consumedModels()].sort((a, b) => b.cost - a.cost)}>{(model) =>
                      <tr>
                        <td title={model.model.id}>{model.model.id}</td>
                        <td title={model.model.providerID}>{model.model.providerID}</td>
                        <td>{count(processedTokens(model.tokens), props.locale)}</td>
                        <td>{cacheShare(model)}</td>
                        <td>{model.unpricedTokens ? count(model.unpricedTokens, props.locale) : "—"}</td>
                        <td>{money(model.cost, props.locale)}</td>
                      </tr>
                    }</For>
                  </tbody>
                </table>
              </div>
            </Show>
          </section>
          <p class="codex-analytics-note">{text(props.locale, "Custos são estimativas registradas pelo OpenCode; podem não refletir créditos ou preços negociados.")}</p>
        </div>
      </Show>
    </section>
  )
}
