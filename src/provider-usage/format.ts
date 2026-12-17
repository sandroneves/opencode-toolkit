import type { ProviderUsageAccount as AccountUsage, ProviderUsageWindow as UsageWindow } from "./rpc"
import { failoverPlanRank } from "./failover-policy"
import { translateText } from "../i18n"

export type AppLocaleSource = string
export type Level = "green" | "yellow" | "orange" | "red" | "gray" | "unknown"
export type StatusTone = "success" | "warning" | "danger" | "muted"

export interface Availability {
  label: string
  tone: StatusTone
  level: Level
  exhausted: boolean
  partial: boolean
}

export function usageText(locale: AppLocaleSource, key: string, vars?: Record<string, string | number>): string {
  return translateText(locale, key, vars)
}

export function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value))
}

export function knownPercent(window: UsageWindow | undefined): number | undefined {
  const value = window?.remainingPercent
  return value === undefined || !Number.isFinite(value) ? undefined : clampPercent(value)
}

export function usageWindowLabel(window: UsageWindow, index: number, locale: AppLocaleSource = "pt"): string {
  if (window.label?.trim()) return window.label.trim()
  const seconds = window.windowSeconds
  if (seconds !== undefined && Number.isFinite(seconds) && seconds > 0) {
    const hours = seconds / 3600
    if (Number.isInteger(hours) && hours < 24) return `${hours}${usageText(locale, hours === 1 ? " hora" : " horas")}`
    const days = seconds / 86_400
    if (Number.isInteger(days)) return days === 1 ? `24${usageText(locale, " horas")}` : `${days}${usageText(locale, days === 1 ? " dia" : " dias")}`
  }
  return usageText(locale, "Limite {count}", { count: index + 1 })
}

export function compactUsageWindowLabel(window: UsageWindow, index: number, locale: AppLocaleSource = "pt"): string {
  const seconds = window.windowSeconds
  if (seconds !== undefined && Number.isFinite(seconds) && seconds > 0) {
    const hours = seconds / 3600
    if (Number.isInteger(hours) && hours < 24) return `${hours}h`
    const days = seconds / 86_400
    if (Number.isInteger(days)) return `${days}d`
  }

  const label = usageWindowLabel(window, index, locale)
  const match = /^(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|horas?|h|days?|d[ií]as?|d)$/iu.exec(label)
  if (!match) return label
  const unit = /^(?:hours?|hrs?|horas?|h)$/iu.test(match[2]) ? "h" : "d"
  return `${match[1]}${unit}`
}

export function windowLevel(percent: number | undefined): Level {
  if (percent === undefined || !Number.isFinite(percent)) return "unknown"
  if (percent <= 0) return "gray"
  if (percent < 10) return "red"
  if (percent < 25) return "orange"
  if (percent < 50) return "yellow"
  return "green"
}

export function levelTone(level: Level): StatusTone {
  if (level === "green") return "success"
  if (level === "yellow" || level === "orange") return "warning"
  if (level === "red" || level === "gray") return "danger"
  return "muted"
}

export function availabilityFor(account: AccountUsage, locale: AppLocaleSource = "pt"): Availability {
  const primary = knownPercent(account.primary)
  const secondary = knownPercent(account.secondary)
  const known = [primary, secondary].filter((value): value is number => value !== undefined)
  const partial = known.length < 2
  if (known.length === 0) {
    return account.ok
      ? { label: usageText(locale, "Informação indisponível"), tone: "muted", level: "unknown", exhausted: false, partial: true }
      : { label: usageText(locale, "Indisponível"), tone: "danger", level: "unknown", exhausted: false, partial: true }
  }
  const lowest = Math.min(...known)
  if (lowest <= 0) {
    const pEmpty = primary !== undefined && primary <= 0
    const sEmpty = secondary !== undefined && secondary <= 0
    const label = pEmpty && sEmpty ? "Limites esgotados" : sEmpty ? "Semanal esgotado" : pEmpty ? "5h esgotado" : "Limite esgotado"
    return { label: usageText(locale, label), tone: "danger", level: "gray", exhausted: true, partial }
  }
  const level = windowLevel(lowest)
  const label = isOpenRouterAccount(account)
    ? "Limite de gastos da chave de API"
    : level === "red" ? "Crítico" : level === "orange" ? "Limite próximo" : "Disponível"
  return { label: usageText(locale, label), tone: levelTone(level), level, exhausted: false, partial }
}

export function quotaSummaryTone(account: AccountUsage): StatusTone {
  const windows = account.windows?.length ? account.windows : [account.primary, account.secondary]
  const known = windows.map(knownPercent).filter((value): value is number => value !== undefined)
  if (!known.length) return "muted"
  const lowest = Math.min(...known)
  return lowest <= 0 ? "danger" : lowest <= 30 ? "warning" : "success"
}

export function authLabel(account: AccountUsage, locale: AppLocaleSource = "pt"): string {
  const label = account.authStatus === "ok" ? "Autenticado" :
    account.authStatus === "required" ? "Requer autenticação" :
      account.authStatus === "expired" ? "Autenticação expirada" : "Autenticação não verificada"
  return usageText(locale, label)
}

export function authTone(account: AccountUsage): StatusTone {
  return account.authStatus === "ok" ? "success" :
    account.authStatus === "required" || account.authStatus === "expired" ? "danger" : "warning"
}

export function accountEmail(account: AccountUsage): string {
  if (account.email.includes("@")) return account.email
  if (account.label.includes("@")) return account.label
  return ""
}

export function accountDisplayIdentity(account: AccountUsage, locale: AppLocaleSource = "pt"): string {
  const email = accountEmail(account)
  if (email) return email

  const label = account.label.trim()
  if (label && label !== (account.providerName || "OpenAI")) return label
  return usageText(locale, "conta sem e-mail")
}

export function compactAccountLabel(account: AccountUsage): string {
  const email = accountEmail(account)
  return email ? email.slice(0, email.indexOf("@")) : account.label
}

export function selectComposerPillAccounts(accounts: readonly AccountUsage[]): AccountUsage[] {
  const selected = new Map<string, AccountUsage>()
  for (const account of accounts) {
    if (!account.active) continue
    const provider = account.providerID?.trim().toLowerCase()
      || account.providerName?.trim().toLowerCase()
      || "openai"
    if (!selected.has(provider)) selected.set(provider, account)
  }
  return [...selected.values()]
}

export function supportsCredentialActivation(account: AccountUsage): boolean {
  return account.providerID === "openai" || account.providerID === "openrouter"
}

function quotaPillWindows(account: AccountUsage, locale: AppLocaleSource): Array<{ label: string; percent: number }> {
  const windows = account.windows?.length
    ? account.windows
    : [account.primary, account.secondary].filter((item): item is UsageWindow => Boolean(item))
  return windows.flatMap((window, index) => {
    const percent = knownPercent(window)
    if (percent === undefined) return []
    const duration = window.windowSeconds
    const hours = duration && duration / 3600
    const days = duration && duration / 86_400
    const label = hours && Number.isInteger(hours) && hours < 24 ? `${hours}h` :
      days && Number.isInteger(days) ? `${days}d` : usageWindowLabel(window, index, locale)
    return [{ label, percent }]
  })
}

function quotaPillProviderName(account: AccountUsage): string {
  return account.providerName || account.providerID || "OpenAI"
}

function isOpenRouterAccount(account: AccountUsage): boolean {
  return account.providerID?.toLowerCase() === "openrouter"
    || account.providerName?.toLowerCase() === "openrouter"
}

function quotaPillProviderDetail(account: AccountUsage, locale: AppLocaleSource): string {
  const windows = quotaPillWindows(account, locale)
  const values = windows.map((window) => isOpenRouterAccount(account)
    ? `${usageText(locale, "Limite de gastos da chave de API")} ${formatPercent(window.percent)}`
    : `${window.label} ${formatPercent(window.percent)}`)
  return `${quotaPillProviderName(account)} ${values.length ? values.join(", ") : "—"}`
}

function quotaPillProviderCompact(account: AccountUsage, locale: AppLocaleSource): string {
  const windows = quotaPillWindows(account, locale)
  const remaining = windows.map((window) => window.percent)
  return `${quotaPillProviderName(account)} ${remaining.length ? formatPercent(Math.min(...remaining)) : "—"}`
}

function quotaPillProviderShort(account: AccountUsage, locale: AppLocaleSource): string {
  const name = quotaPillProviderName(account)
  const compact = quotaPillProviderCompact(account, locale)
  return `${abbreviateName(name, 6)}${compact.slice(name.length)}`
}

function fitsComposerPill(label: string, availableWidth: number): boolean {
  return label.length * 7 + 40 <= availableWidth
}

function fitsShortComposerPill(label: string, availableWidth: number): boolean {
  return label.length * 5.25 + 40 <= availableWidth
}

export function quotaPillAccessibleSummary(accounts: readonly AccountUsage[], locale: AppLocaleSource = "pt"): string {
  return accounts.map((account) => quotaPillProviderDetail(account, locale)).join(" · ")
}

export function quotaPillSummary(accounts: readonly AccountUsage[], availableWidth: number, locale: AppLocaleSource = "pt"): string {
  if (accounts.length === 0) return ""
  const detailed = quotaPillAccessibleSummary(accounts, locale)
  if (fitsComposerPill(detailed, availableWidth)) return detailed

  const compact = accounts.map((account) => quotaPillProviderCompact(account, locale))
  const allCompact = compact.join(" · ")
  if (fitsComposerPill(allCompact, availableWidth)) return allCompact

  const short = accounts.map((account) => quotaPillProviderShort(account, locale))
  for (let visibleCount = compact.length; visibleCount > 0; visibleCount -= 1) {
    const hiddenCount = compact.length - visibleCount
    const suffix = hiddenCount ? ` +${hiddenCount}` : ""
    const candidate = `${compact.slice(0, visibleCount).join(" · ")}${suffix}`
    if (fitsComposerPill(candidate, availableWidth)) return candidate
    if (visibleCount >= Math.min(3, compact.length)) {
      const shortCandidate = `${short.slice(0, visibleCount).join(" · ")}${suffix}`
      if (fitsShortComposerPill(shortCandidate, availableWidth)) return shortCandidate
    }
  }
  return short[0] ?? compact[0]
}

export function abbreviateName(name: string, max = 16): string {
  return name.length > max ? `${name.slice(0, max - 1)}…` : name
}

export function formatPlan(planType: string): string {
  if (!planType) return ""
  const known: Record<string, string> = { free: "Free", plus: "Plus", pro: "Pro", team: "Team", business: "Business", enterprise: "Enterprise" }
  return known[planType.toLowerCase()] ?? planType.charAt(0).toUpperCase() + planType.slice(1)
}

export function sortAccounts(accounts: readonly AccountUsage[]): AccountUsage[] {
  return [...accounts].sort((a, b) => Number(b.active) - Number(a.active))
}

export interface ProviderUsageAccountGroup {
  id: string
  name: string
  accounts: AccountUsage[]
}

export interface ProviderUsageAccountGroups {
  inUse: AccountUsage[]
  providers: ProviderUsageAccountGroup[]
}

function compareProviderText(left: string, right: string): number {
  const normalizedLeft = left.toLowerCase()
  const normalizedRight = right.toLowerCase()
  if (normalizedLeft < normalizedRight) return -1
  if (normalizedLeft > normalizedRight) return 1
  return left < right ? -1 : left > right ? 1 : 0
}

function providerIdentity(account: AccountUsage): string {
  return account.providerID?.trim().toLowerCase()
    || account.providerName?.trim().toLowerCase()
    || "openai"
}

export function groupAccounts(accounts: readonly AccountUsage[]): ProviderUsageAccountGroups {
  const groups = new Map<string, { accounts: AccountUsage[]; names: Set<string> }>()

  for (const account of accounts) {
    const id = providerIdentity(account)
    let group = groups.get(id)
    if (!group) {
      group = { accounts: [], names: new Set() }
      groups.set(id, group)
    }
    group.accounts.push(account)
    group.names.add(account.providerName?.trim() || account.providerID?.trim() || "OpenAI")
  }

  const providers = [...groups].map(([id, group]) => ({
    id,
    name: [...group.names].sort(compareProviderText)[0] ?? "OpenAI",
    accounts: group.accounts,
  })).sort((left, right) => compareProviderText(left.id, right.id))

  return {
    inUse: accounts.filter((account) => account.active),
    providers,
  }
}

export function bestAccountID(accounts: readonly AccountUsage[]): string | undefined {
  if (accounts.length < 2) return undefined
  const complete = accounts.filter((account) => account.ok && account.authStatus === "ok" &&
    knownPercent(account.primary) !== undefined && knownPercent(account.secondary) !== undefined)
  if (complete.length < 2) return undefined
  const eligible = complete.map((account) => ({
    account,
    primary: knownPercent(account.primary)!,
    secondary: knownPercent(account.secondary)!,
  })).filter(({ account, primary, secondary }) => !account.limitReached && primary > 0 && secondary > 0)
  eligible.sort((a, b) => Math.min(b.primary, b.secondary) - Math.min(a.primary, a.secondary) ||
    b.secondary - a.secondary || b.primary - a.primary)
  return eligible[0]?.account.id
}

// Best-first order for automatic account switching: accounts with known quota
// remaining first, then accounts with unknown quota, then exhausted accounts.
// Inside the same availability group, plan priority wins first (Plus before
// Free; see failoverPlanRank), then the smallest remaining window descending.
// Ties break by label, then by ID.
export function bestFirstAccountOrder(
  accounts: readonly AccountUsage[],
  providerID: string,
): string[] {
  const normalized = providerID.trim().toLowerCase()
  type Ranked = { account: AccountUsage; rank: 0 | 1 | 2; planRank: number; minimumRemaining?: number }
  const ranked: Ranked[] = []
  for (const account of accounts) {
    if ((account.providerID?.trim().toLowerCase() ?? "") !== normalized) continue
    const windows = [
      ...(account.windows ?? []),
      ...(account.primary ? [account.primary] : []),
      ...(account.secondary ? [account.secondary] : []),
    ]
    const remainings = windows.flatMap((window) => {
      const remaining = knownPercent(window)
      return remaining === undefined ? [] : [remaining]
    })
    const exhausted = account.limitReached || remainings.some((remaining) => remaining <= 0)
    const available = !exhausted && remainings.some((remaining) => remaining > 0)
    ranked.push({
      account,
      rank: exhausted ? 2 : available ? 0 : 1,
      planRank: failoverPlanRank(account.planType),
      minimumRemaining: remainings.length ? Math.min(...remainings) : undefined,
    })
  }
  ranked.sort((a, b) =>
    a.rank - b.rank
    || a.planRank - b.planRank
    || (b.minimumRemaining ?? 0) - (a.minimumRemaining ?? 0)
    || a.account.label.localeCompare(b.account.label)
    || a.account.id.localeCompare(b.account.id),
  )
  return ranked.map((entry) => entry.account.id)
}

export function formatPercent(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return "—"
  if (value > 0 && value < 1) return "<1%"
  return `${Math.round(value)}%`
}

export function formatCountdown(resetAt: number | undefined, now: number): string {
  if (!resetAt || resetAt <= now) return ""
  const minutes = Math.ceil((resetAt - now) / 60)
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}h ${String(minutes % 60).padStart(2, "0")}m`
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function intlLocale(locale: AppLocaleSource): string {
  const lang = locale.toLowerCase().split(/[-_]/)[0]
  return lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US"
}

function formatTime(date: Date, locale: AppLocaleSource): string {
  return date.toLocaleTimeString(intlLocale(locale), { hour: "2-digit", minute: "2-digit" })
}

function formatDay(date: Date, locale: AppLocaleSource): string {
  return date.toLocaleDateString(intlLocale(locale), { day: "2-digit", month: "2-digit" })
}

export function formatReset(resetAt: number | undefined, now: number, locale: AppLocaleSource = "pt"): string {
  if (!resetAt) return usageText(locale, "Renovação não informada")
  const date = new Date(resetAt * 1000)
  const current = new Date(now * 1000)
  if (resetAt <= now) return usageText(locale, "Renovação pendente")
  if (sameDay(date, current)) return usageText(locale, "Hoje às {time}", { time: formatTime(date, locale) })
  const tomorrow = new Date(current)
  tomorrow.setDate(current.getDate() + 1)
  if (sameDay(date, tomorrow)) return usageText(locale, "Amanhã às {time}", { time: formatTime(date, locale) })
  return `${formatDay(date, locale)}${usageText(locale, " às ")}${formatTime(date, locale)}`
}

export function formatLastUpdate(fetchedAt: number | undefined, now: number, locale: AppLocaleSource = "pt"): string {
  if (!fetchedAt) return usageText(locale, "Ainda não consultado")
  const date = new Date(fetchedAt * 1000)
  const current = new Date(now * 1000)
  const when = sameDay(date, current)
    ? usageText(locale, "hoje às {time}", { time: formatTime(date, locale) })
    : (() => {
        const yesterday = new Date(current)
        yesterday.setDate(current.getDate() - 1)
        return sameDay(date, yesterday)
          ? usageText(locale, "ontem às {time}", { time: formatTime(date, locale) })
          : usageText(locale, "em {date} às {time}", { date: formatDay(date, locale), time: formatTime(date, locale) })
      })()
  const diff = Math.max(0, now - fetchedAt)
  const ago = diff < 60 ? usageText(locale, "agora") :
    diff < 3600 ? usageText(locale, "há {count}min", { count: Math.floor(diff / 60) }) :
      diff < 86400 ? usageText(locale, "há {count}h", { count: Math.floor(diff / 3600) }) :
        usageText(locale, "há {count}d", { count: Math.floor(diff / 86400) })
  return usageText(locale, "Última atualização: {when} · {ago}", { when, ago })
}

export function formatAccountTimestamp(fetchedAt: number | undefined, now: number, locale: AppLocaleSource = "pt"): string {
  if (!fetchedAt) return usageText(locale, "horário não informado")
  const date = new Date(fetchedAt * 1000)
  const current = new Date(now * 1000)
  if (sameDay(date, current)) return usageText(locale, "dados de hoje às {time}", { time: formatTime(date, locale) })
  const yesterday = new Date(current)
  yesterday.setDate(current.getDate() - 1)
  return sameDay(date, yesterday)
    ? usageText(locale, "dados de ontem às {time}", { time: formatTime(date, locale) })
    : usageText(locale, "dados de {date} às {time}", { date: formatDay(date, locale), time: formatTime(date, locale) })
}
