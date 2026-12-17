import { For, Show, createMemo, createSignal } from "solid-js"
import type { IconName, Ui } from "@opencode/plugin/gui"
import type { ProviderUsageAccount as AccountUsage, ProviderUsageResult as UsageResult, ProviderUsageWindow as UsageWindow } from "../rpc"
import type { AppLocaleSource } from "../format"
import { usageText } from "../format"
const translate = usageText
import {
  accountDisplayIdentity,
  authLabel,
  availabilityFor,
  formatAccountTimestamp,
  formatCountdown,
  formatLastUpdate,
  formatPercent,
  formatPlan,
  formatReset,
  groupAccounts,
  knownPercent,
  sortAccounts,
  supportsCredentialActivation,
  usageWindowLabel,
  windowLevel,
} from "../format"

export interface DashboardProps {
  ui: Ui
  locale: AppLocaleSource
  icon: IconName
  providerIcon: IconName
  data: () => UsageResult | undefined
  error: () => string | undefined
  refreshing: () => boolean
  switching: () => string | undefined
  now: () => number
  stale: (account: AccountUsage) => boolean
  bestID: () => string | undefined
  activate: (account: AccountUsage) => void
  refresh: () => void
  openUsage: () => void
  openConnections: () => void
  failoverAction?: (account: AccountUsage) => { label: string } | undefined
  onFailoverRecovery?: (account: AccountUsage) => void
}

function countLabel(count: number, locale: AppLocaleSource): string {
  return `${count} ${translate(locale, count === 1 ? "conta" : "contas")}`
}

function headerSubtitle(
  data: UsageResult | undefined,
  error: string | undefined,
  locale: AppLocaleSource,
): string {
  if (!data) return error ? translate(locale, "Não foi possível consultar as contas") : translate(locale, "Carregando contas…")
  if (data.accounts.length === 0) return translate(locale, "Nenhum provedor vinculado")
  return countLabel(data.accounts.length, locale)
}

function needsAuth(account: AccountUsage): boolean {
  return account.authStatus === "required" || account.authStatus === "expired"
}

function accountWindows(
  account: AccountUsage,
  locale: AppLocaleSource,
  openRouterLabel: string,
): Array<{ title: string; window: UsageWindow }> {
  const isOpenRouter = account.providerID?.toLowerCase() === "openrouter"
    || account.providerName?.toLowerCase() === "openrouter"
  const windowLabel = (window: UsageWindow, index: number) =>
    isOpenRouter ? openRouterLabel : usageWindowLabel(window, index, locale)

  if (account.windows?.length) {
    return account.windows.map((window, index) => ({
      title: windowLabel(window, index),
      window,
    }))
  }
  return [
    ...(account.primary ? [{ title: windowLabel(account.primary, 0), window: account.primary }] : []),
    ...(account.secondary ? [{ title: windowLabel(account.secondary, 1), window: account.secondary }] : []),
  ]
}

export function Dashboard(props: DashboardProps) {
  const accounts = createMemo(() => sortAccounts(props.data()?.accounts ?? []))
  const groups = createMemo(() => groupAccounts(accounts()))
  const [inUseExpanded, setInUseExpanded] = createSignal(true)
  const [expandedProviders, setExpandedProviders] = createSignal<Record<string, boolean>>({})
  const subtitle = createMemo(() => headerSubtitle(props.data(), props.error(), props.locale))
  const hasError = createMemo(() => Boolean(props.error()))
  const anyStale = createMemo(() => accounts().some((account) => props.stale(account)))
  const hasAccountIssue = createMemo(() => accounts().some((account) => !account.ok))
  const providerExpanded = (id: string) => expandedProviders()[id] ?? false
  const toggleProvider = (id: string) =>
    setExpandedProviders((current) => ({ ...current, [id]: !providerExpanded(id) }))

  const renderAccount = (account: AccountUsage) => (
    <AccountCard
      ui={props.ui}
      locale={props.locale}
      icon={props.providerIcon}
      account={account}
      best={props.bestID() === account.id}
      switching={props.switching()}
      now={props.now()}
      stale={props.stale(account)}
      activate={props.activate}
      openConnections={props.openConnections}
      failoverAction={props.failoverAction}
      onFailoverRecovery={props.onFailoverRecovery}
    />
  )

  const footerState = createMemo<{ label: string; tone: "success" | "warning" | "muted"; icon?: "warning" }>(() => {
    if (props.refreshing()) return { label: translate(props.locale, "Consultando…"), tone: "muted" }
    if (hasError()) return { label: translate(props.locale, "Falha na última consulta"), tone: "warning" }
    if (anyStale()) return { label: translate(props.locale, "Dados desatualizados"), tone: "warning" }
    if (hasAccountIssue()) return { label: translate(props.locale, "Consulta parcial"), tone: "warning", icon: "warning" }
    if (props.data()) return { label: "", tone: "success" }
    return { label: translate(props.locale, "Aguardando consulta"), tone: "muted" }
  })

  const lastUpdate = createMemo(() => {
    const data = props.data()
    if (!data) {
      return translate(props.locale, hasError() ? "Nenhuma consulta bem-sucedida ainda" : "Ainda não consultado")
    }
    const text = formatLastUpdate(data.fetchedAt, props.now(), props.locale)
    return hasError() ? `${text} · ${translate(props.locale, "última tentativa falhou")}` : text
  })

  return (
    <div class="codex-usage">
      <div class="codex-header">
        <div class="codex-header-main">
          <div class="codex-header-copy">
            <div class="codex-title">{translate(props.locale, "Cotas por provedor")}</div>
            <div class="codex-subtitle">{subtitle()}</div>
          </div>
        </div>
        <div class="codex-header-state">
          <Show
            when={props.refreshing()}
            fallback={
              <Show when={hasError() || anyStale()}>
                <props.ui.Icon name="warning" size="small" class="codex-level-yellow" />
                <span>{translate(props.locale, "Desatualizado")}</span>
              </Show>
            }
          >
            <props.ui.Loader size="small" />
            <span>{translate(props.locale, "Atualizando…")}</span>
          </Show>
        </div>
      </div>

      <div class="codex-body">
        <Show
          when={props.data()}
          fallback={
            <Show
              when={props.refreshing()}
              fallback={
                <div class="codex-empty">
                  <props.ui.Icon name="circle-exclamation" size="large" class="codex-level-yellow" />
                    <div class="codex-empty-title">{translate(props.locale, "Não foi possível carregar as cotas")}</div>
                  <div class="codex-empty-text">
                    {props.error() ?? translate(props.locale, "Tente novamente em instantes.")}
                  </div>
                  <props.ui.Button
                    size="small"
                    variant="neutral"
                    icon="refresh"
                    onClick={props.refresh}
                  >
                    {translate(props.locale, "Tentar novamente")}
                  </props.ui.Button>
                </div>
              }
            >
              <div class="codex-skeleton" aria-label={translate(props.locale, "Consultando limites")}>
                <div class="codex-skeleton-line" />
                <div class="codex-skeleton-line" />
                <div class="codex-skeleton-line" />
              </div>
            </Show>
          }
        >
          {(data) => (
            <>
              <Show when={hasError()}>
                <div class="codex-banner codex-banner-warning">
                  <props.ui.Icon name="warning" size="small" />
                  <span>{translate(props.locale, "Não foi possível atualizar. Exibindo os últimos dados válidos.")}</span>
                </div>
              </Show>

              <Show
                when={accounts().length > 0}
                fallback={
                  <div class="codex-empty">
                    <props.ui.Icon name={props.icon} size="large" />
                    <div class="codex-empty-title">{translate(props.locale, "Nenhuma conta de provedor vinculada")}</div>
                    <div class="codex-empty-text">
                      {translate(props.locale, "Conecte uma conta em Provedores para acompanhar as cotas disponíveis.")}
                    </div>
                    <props.ui.Button
                      size="small"
                      variant="neutral"
                      icon="providers"
                      onClick={props.openConnections}
                    >
                      {translate(props.locale, "Gerenciar contas")}
                    </props.ui.Button>
                  </div>
                }
              >
                <div class="codex-account-groups">
                  <Show when={groups().inUse.length > 0}>
                    <div class="codex-account-group">
                      <button
                        type="button"
                        class="codex-account-group-toggle"
                        aria-expanded={inUseExpanded()}
                        onClick={() => setInUseExpanded(!inUseExpanded())}
                      >
                        <span class="codex-account-group-chevron" aria-hidden="true">
                          <props.ui.Icon name="chevron-down" size="small" />
                        </span>
                        <span class="codex-account-group-name">{translate(props.locale, "Em uso")}</span>
                        <span class="codex-account-group-count">
                          {countLabel(groups().inUse.length, props.locale)}
                        </span>
                      </button>
                      <Show when={inUseExpanded()}>
                        <div class="codex-account-group-content">
                          <For each={groups().inUse}>
                            {(account) => renderAccount(account)}
                          </For>
                        </div>
                      </Show>
                    </div>
                  </Show>
                  <For each={groups().providers}>
                    {(provider) => (
                      <div class="codex-account-group">
                        <button
                          type="button"
                          class="codex-account-group-toggle"
                          aria-expanded={providerExpanded(provider.id)}
                          onClick={() => toggleProvider(provider.id)}
                        >
                          <span class="codex-account-group-chevron" aria-hidden="true">
                            <props.ui.Icon name="chevron-down" size="small" />
                          </span>
                          <span class="codex-account-group-name">{provider.name}</span>
                          <span class="codex-account-group-count">
                            {countLabel(provider.accounts.length, props.locale)}
                          </span>
                        </button>
                        <Show when={providerExpanded(provider.id)}>
                          <div class="codex-account-group-content">
                            <For each={provider.accounts}>
                              {(account) => renderAccount(account)}
                            </For>
                          </div>
                        </Show>
                      </div>
                    )}
                  </For>
                </div>
              </Show>

              <Show when={data().accounts.length === 0 && !data().ok}>
                <div class="codex-banner codex-banner-danger">
                  <props.ui.Icon name="circle-exclamation" size="small" />
                  <span>{data().error ?? translate(props.locale, "Erro ao consultar as contas")}</span>
                </div>
              </Show>
            </>
          )}
        </Show>
      </div>

      <div class="codex-footer">
        <div class="codex-footer-row">
          <div class="codex-footer-leading">
            <props.ui.Tooltip value={translate(props.locale, "Uso no site")}>
            <props.ui.IconButton
              class="codex-footer-action"
              icon="square-arrow-top-right"
              label={translate(props.locale, "Uso no site")}
              variant="neutral"
              size="small"
              onClick={props.openUsage}
            />
            </props.ui.Tooltip>
            <props.ui.Tooltip value={translate(props.locale, "Adicionar provedores")}>
            <props.ui.IconButton
              class="codex-footer-action"
              icon="providers"
              label={translate(props.locale, "Adicionar provedores")}
              variant="neutral"
              size="small"
              onClick={props.openConnections}
            />
            </props.ui.Tooltip>
            <Show when={footerState().tone !== "success"}>
              <span class={`codex-state codex-state-${footerState().tone}`}>
                {footerState().icon === "warning"
                  ? <props.ui.Icon name="warning" size="small" />
                  : <span class="codex-dot" />}
                {footerState().label}
              </span>
            </Show>
          </div>
          <span class={`codex-updated ${hasError() ? "codex-updated-error" : ""}`}>
            {lastUpdate()}
          </span>
        </div>
      </div>
    </div>
  )
}

function AccountCard(props: {
  ui: Ui
  locale: AppLocaleSource
  icon: IconName
  account: AccountUsage
  best: boolean
  switching: string | undefined
  now: number
  stale: boolean
  activate: (account: AccountUsage) => void
  openConnections: () => void
  failoverAction?: (account: AccountUsage) => { label: string } | undefined
  onFailoverRecovery?: (account: AccountUsage) => void
}) {
  const availability = createMemo(() => availabilityFor(props.account, props.locale))
  const identity = createMemo(() => accountDisplayIdentity(props.account, props.locale))
  const auth = createMemo(() => authLabel(props.account, props.locale))
  const switchingThis = createMemo(() => props.switching === props.account.id)
  const windows = createMemo(() =>
    accountWindows(props.account, props.locale, usageText(props.locale, "Limite de gastos da chave de API")),
  )
  const hasWindows = createMemo(() => windows().length > 0)
  const authRequired = createMemo(() => needsAuth(props.account))
  const showError = createMemo(() => !props.account.ok && !authRequired())
  const failover = createMemo(() =>
    props.account.active && props.account.limitReached
      ? props.failoverAction?.(props.account)
      : undefined,
  )

  const authHelp = createMemo(() =>
    props.account.authStatus === "expired"
      ? translate(props.locale, "A autenticação desta conta expirou. Reconecte para voltar a consultar os limites.")
      : translate(props.locale, "Esta conta precisa ser autenticada para consultar os limites."),
  )

  return (
    <div class={`codex-card ${props.account.active ? "codex-card-active" : ""}`}>
      <div class="codex-card-head">
        <div class="codex-card-id">
          <div class="codex-account-identity">
            <props.ui.Icon
              name={props.account.providerID === "openai" ? props.icon : "providers"}
              size="small"
              class="codex-provider-icon"
            />
            <span class="codex-provider-name">{props.account.providerName || "OpenAI"}</span>
            <span class="codex-email-separator">—</span>
            <span class="codex-email" title={identity()}>{identity()}</span>
          </div>
          <div class="codex-badges">
            <Show when={props.account.active}>
              <span class="codex-badge codex-badge-active">
                <props.ui.Icon name="circle-check" size="small" /> {translate(props.locale, "Em uso")}
              </span>
            </Show>
            <Show when={props.best}>
              <span
                class="codex-badge codex-badge-best"
                title={translate(props.locale, "Apenas informativo; a conta ativa não muda automaticamente.")}
              >
                {translate(props.locale, "Melhor disponibilidade")}
              </span>
            </Show>
            <span class={`codex-badge codex-auth-${props.account.authStatus}`}>{auth()}</span>
            <Show when={props.account.planType}>
              <span class="codex-badge">{formatPlan(props.account.planType)}</span>
            </Show>
            <Show when={props.stale}>
              <span class="codex-badge codex-badge-warning">{translate(props.locale, "Desatualizado")}</span>
            </Show>
            <Show when={availability().partial && !availability().exhausted}>
              <span class="codex-badge codex-badge-warning">{translate(props.locale, "Dados parciais")}</span>
            </Show>
          </div>
        </div>
        <div class="codex-card-action">
          <Show
            when={supportsCredentialActivation(props.account) && !props.account.active}
            fallback={
              <Show when={supportsCredentialActivation(props.account) && props.account.active}>
                <span class="codex-active-check" title={translate(props.locale, "Conta em uso")}>
                  <props.ui.Icon name="circle-check" size="normal" />
                </span>
              </Show>
            }
          >
            <props.ui.Button
              size="small"
              variant="neutral"
              icon="key"
              busy={switchingThis()}
              disabled={Boolean(props.switching)}
              onClick={() => props.activate(props.account)}
            >
              {translate(props.locale, "Usar")}
            </props.ui.Button>
          </Show>
        </div>
      </div>

      <Show when={props.stale && props.account.fetchedAt}>
        <div class="codex-status-line">{formatAccountTimestamp(props.account.fetchedAt, props.now, props.locale)}</div>
      </Show>

      <Show when={failover()}>
        {(action) => (
          <div class="codex-callout">
            <span>{translate(props.locale, "Limite atingido nesta conta.")}</span>
            <Show when={props.onFailoverRecovery}>
              <props.ui.Button
                size="small"
                variant="neutral"
                onClick={() => props.onFailoverRecovery?.(props.account)}
              >
                {action().label}
              </props.ui.Button>
            </Show>
          </div>
        )}
      </Show>

      <Show when={authRequired()}>
        <div class="codex-callout">
          <span>{authHelp()}</span>
          <props.ui.Button
            size="small"
            variant="neutral"
            icon="key"
            onClick={props.openConnections}
          >
            {translate(props.locale, "Gerenciar contas")}
          </props.ui.Button>
        </div>
      </Show>

      <Show when={showError()}>
        <div class="codex-callout">
          <props.ui.Icon name="warning" size="small" class="codex-level-yellow" />
          <span>{props.account.error ? translate(props.locale, props.account.error) : translate(props.locale, "Não foi possível consultar os limites desta conta.")}</span>
        </div>
      </Show>

      <Show
        when={hasWindows()}
        fallback={
          <Show when={!authRequired() && !showError()}>
            <div class="codex-callout">
              <span>{translate(props.locale, "Limites indisponíveis para esta conta.")}</span>
            </div>
          </Show>
        }
      >
        <div class="codex-windows">
          <For each={windows()}>
            {(item, index) => (
              <WindowCard
                ui={props.ui}
                locale={props.locale}
                title={item.title}
                icon={index() === 0 ? "clock" : "calendar"}
                window={item.window}
                now={props.now}
              />
            )}
          </For>
        </div>
      </Show>
    </div>
  )
}

function WindowCard(props: {
  ui: Ui
  locale: AppLocaleSource
  title: string
  icon: IconName
  window: UsageWindow | undefined
  now: number
}) {
  const percent = createMemo(() => knownPercent(props.window))
  const level = createMemo(() => windowLevel(percent()))
  const resetAt = createMemo(() => props.window?.resetAt)

  const percentLabel = createMemo(() =>
    (props.window?.text ? translate(props.locale, props.window.text) : undefined) ??
      (percent() === undefined
        ? translate(props.locale, "Indisponível")
        : `${formatPercent(percent())}${translate(props.locale, " restante")}`),
  )
  const countdown = createMemo(() => formatCountdown(resetAt(), props.now))

  return (
    <div class={`codex-window ${percent() === undefined ? "codex-window-unknown" : ""}`}>
      <div class="codex-window-head">
        <span class="codex-window-title">
          <props.ui.Icon name={props.icon} size="small" /> {props.title}
        </span>
        <span class={`codex-window-percent codex-level-${level()}`}>{percentLabel()}</span>
      </div>
      <div
        class={`codex-bar ${percent() === undefined ? "codex-bar-unknown" : ""}`}
        role="progressbar"
        aria-label={props.title}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent() === undefined ? undefined : Math.round(percent()!)}
        aria-valuetext={percentLabel()}
      >
        <div
          class={`codex-bar-fill codex-fill-${level()}`}
          style={{ width: `${percent() ?? 0}%` }}
        />
      </div>
      <div class="codex-reset">
        <span class="codex-reset-info">
          <props.ui.Icon name="calendar" size="small" />
          <span>{formatReset(resetAt(), props.now, props.locale)}</span>
        </span>
        <Show when={countdown()}>
          <span class="codex-countdown">({countdown()})</span>
        </Show>
      </div>
    </div>
  )
}
