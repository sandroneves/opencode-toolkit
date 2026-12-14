import assert from "node:assert/strict"
import { test } from "vitest"
import {
  accountDisplayIdentity,
  authLabel,
  availabilityFor,
  bestAccountID,
  compactUsageWindowLabel,
  compactAccountLabel,
  formatAccountTimestamp,
  formatCountdown,
  formatLastUpdate,
  formatPercent,
  formatReset,
  knownPercent,
  quotaPillAccessibleSummary,
  quotaPillSummary,
  quotaSummaryTone,
  selectComposerPillAccounts,
  sortAccounts,
  supportsCredentialActivation,
  usageWindowLabel,
  usageText,
  windowLevel,
} from "../src/provider-usage/format"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"

function account(overrides: Partial<ProviderUsageAccount> = {}): ProviderUsageAccount {
  return {
    id: "one",
    label: "OpenAI",
    email: "person@example.com",
    active: false,
    ok: true,
    planType: "plus",
    limitReached: false,
    authStatus: "ok",
    ...overrides,
  }
}

function at(year: number, month: number, day: number, hour: number, minute: number): number {
  return Math.floor(new Date(year, month - 1, day, hour, minute, 0).getTime() / 1000)
}

test("unknown usage remains unknown while reported percentages are bounded", () => {
  assert.equal(knownPercent(undefined), undefined)
  assert.equal(knownPercent({}), undefined)
  assert.equal(knownPercent({ remainingPercent: Number.NaN }), undefined)
  assert.equal(knownPercent({ remainingPercent: 0 }), 0)
  assert.equal(knownPercent({ remainingPercent: 150 }), 100)
  assert.equal(formatPercent(undefined), "—")
  assert.equal(formatPercent(0), "0%")
  assert.equal(formatPercent(0.5), "<1%")
})

test("usage text localizes catalog messages and safely passes through dynamic labels", () => {
  assert.equal(usageText("pt-BR", "usage.windowFiveHours"), "janela de 5 horas")
  assert.equal(usageText("en", "usage.windowWeekly"), "weekly window")
  assert.equal(usageText("es-MX", "provider-supplied model"), "provider-supplied model")
  assert.equal(usageText("fr", "custom {name}", { name: "Model X" }), "custom {name}")
  assert.equal(usageText("fr", "Limite {count}", { count: 2 }), "Limite 2")
  assert.equal(usageText("en", "Limite {count}"), "Limit {count}")
})

test("window labels preserve provider names or use reported durations", () => {
  assert.equal(usageWindowLabel({ label: "Tokens" }, 0), "Tokens")
  assert.equal(usageWindowLabel({ windowSeconds: 18_000 }, 0), "5 horas")
  assert.equal(usageWindowLabel({ windowSeconds: 604_800 }, 0), "7 dias")
  assert.equal(usageWindowLabel({}, 1), "Limite 2")
})

test("bottom-strip window labels abbreviate durations but preserve custom labels", () => {
  assert.equal(compactUsageWindowLabel({ windowSeconds: 18_000 }, 0), "5h")
  assert.equal(compactUsageWindowLabel({ windowSeconds: 604_800 }, 1), "7d")
  assert.equal(compactUsageWindowLabel({ label: "5 horas" }, 0), "5h")
  assert.equal(compactUsageWindowLabel({ label: "7 dias" }, 1), "7d")
  assert.equal(compactUsageWindowLabel({ label: "Tokens" }, 0), "Tokens")
  assert.equal(usageWindowLabel({ windowSeconds: 18_000 }, 0), "5 horas")
})

test("quota summaries prioritize known windows and never invent an unknown percentage", () => {
  const result = quotaPillSummary([account({
    providerName: "OpenAI",
    email: "person@example.com",
    primary: { windowSeconds: 18_000, remainingPercent: 42 },
    secondary: { windowSeconds: 604_800, remainingPercent: 71 },
  })], 220)
  assert.match(result, /5h 42%/)
  assert.match(result, /7d 71%/)
  assert.doesNotMatch(result, /person/)
  assert.equal(quotaPillSummary([account({
    primary: { windowSeconds: 18_000, remainingPercent: 42 },
    secondary: { windowSeconds: 604_800, remainingPercent: 71 },
  })], 150), "OpenAI 42%")
  assert.equal(quotaPillSummary([account({ providerName: "OpenAI", primary: {} })], 220), "OpenAI —")
})

test("quota summary shows provider quota windows without account identity", () => {
  const openAI = account({
    id: "openai-selected",
    providerName: "OpenAI",
    email: "test-account@example.com",
    active: true,
    primary: { windowSeconds: 18_000, remainingPercent: 98 },
    secondary: { windowSeconds: 604_800, remainingPercent: 3 },
  })
  const wide = quotaPillSummary([openAI], 874)
  assert.match(wide, /OpenAI/)
  assert.doesNotMatch(wide, /test-account/)
  assert.match(wide, /5h 98%/)
  assert.match(wide, /7d 3%/)
  const narrow = quotaPillSummary([openAI], 0)
  assert.equal(narrow, "OpenAI 3%")
  assert.doesNotMatch(narrow, /test-account|5h|7d/)
  assert.equal(quotaPillSummary([
    account({ providerName: "Other", email: "", label: "Other", active: true, windows: [{ label: "day", remainingPercent: 10 }] }),
  ], 0), "Other 10%")
})

test("availability and tones use the most constrained known window", () => {
  assert.equal(windowLevel(undefined), "unknown")
  assert.equal(windowLevel(0), "gray")
  assert.equal(windowLevel(0.1), "red")
  assert.equal(windowLevel(9.9), "red")
  assert.equal(windowLevel(10), "orange")
  assert.equal(windowLevel(8), "red")
  assert.equal(windowLevel(24.9), "orange")
  assert.equal(windowLevel(25), "yellow")
  assert.equal(windowLevel(49.9), "yellow")
  assert.equal(windowLevel(50), "green")
  assert.equal(windowLevel(20), "orange")
  assert.equal(windowLevel(40), "yellow")
  assert.equal(windowLevel(70), "green")
  assert.equal(
    availabilityFor(account({ primary: { remainingPercent: 80 }, secondary: { remainingPercent: 20 } })).label,
    "Limite próximo",
  )
  assert.equal(
    availabilityFor(account({ providerID: "openrouter", primary: { remainingPercent: 100 } }), "en").label,
    "API key spending limit",
  )
  assert.equal(
    availabilityFor(account({ providerID: "openai", primary: { remainingPercent: 100 } })).label,
    "Disponível",
  )
  assert.equal(
    availabilityFor(account({ primary: { remainingPercent: 80 }, secondary: { remainingPercent: 0 } })).exhausted,
    true,
  )
  assert.equal(availabilityFor(account()).label, "Informação indisponível")
  assert.equal(availabilityFor(account({ ok: false })).tone, "danger")
  assert.equal(quotaSummaryTone(account({ windows: [{ remainingPercent: 0 }] })), "danger")
  assert.equal(quotaSummaryTone(account({ windows: [{ remainingPercent: 25 }] })), "warning")
  assert.equal(quotaSummaryTone(account({ windows: [{ }] })), "muted")
})

test("authentication labels distinguish authenticated, required, expired and unknown", () => {
  assert.equal(authLabel(account({ authStatus: "ok" })), "Autenticado")
  assert.equal(authLabel(account({ authStatus: "required" })), "Requer autenticação")
  assert.equal(authLabel(account({ authStatus: "expired" })), "Autenticação expirada")
  assert.equal(authLabel(account({ authStatus: "unknown" })), "Autenticação não verificada")
})

test("countdown uses padded minutes and total hours", () => {
  const now = at(2026, 12, 8, 22, 7)
  assert.equal(formatCountdown(now + 30, now), "00h 01m")
  assert.equal(formatCountdown(at(2026, 12, 8, 23, 6), now), "00h 59m")
  assert.equal(formatCountdown(at(2026, 12, 8, 23, 7), now), "01h 00m")
  assert.equal(formatCountdown(at(2026, 12, 14, 17, 42), now), "139h 35m")
  assert.equal(formatCountdown(now, now), "")
})

test("reset formatting covers today, tomorrow, later, pending and missing values", () => {
  const now = at(2026, 12, 8, 22, 7)
  assert.equal(formatReset(at(2026, 12, 8, 23, 56), now), "Hoje às 23:56")
  assert.equal(formatReset(at(2026, 12, 9, 3, 7), now), "Amanhã às 03:07")
  assert.equal(formatReset(at(2026, 12, 14, 17, 42), now), "14/12 às 17:42")
  assert.equal(formatReset(now - 1, now), "Renovação pendente")
  assert.equal(formatReset(undefined, now), "Renovação não informada")
})

test("reset and update dates use the selected locale", () => {
  const now = at(2026, 12, 8, 22, 7)
  assert.match(formatReset(at(2026, 12, 8, 23, 56), now, "en"), /^Today at /)
  assert.match(formatReset(at(2026, 12, 8, 23, 56), now, "es"), /^Hoy a las /)
})

test("last-update and account timestamps include calendar and elapsed time", () => {
  const now = at(2026, 12, 8, 22, 7)
  assert.equal(formatLastUpdate(now, now), "Última atualização: hoje às 22:07 · agora")
  assert.equal(formatLastUpdate(at(2026, 12, 8, 21, 37), now), "Última atualização: hoje às 21:37 · há 30min")
  assert.equal(formatLastUpdate(at(2026, 12, 7, 23, 0), now), "Última atualização: ontem às 23:00 · há 23h")
  assert.equal(formatAccountTimestamp(now, now), "dados de hoje às 22:07")
  assert.match(formatAccountTimestamp(at(2026, 12, 7, 23, 0), now), /^dados de ontem às /)
  assert.match(formatAccountTimestamp(at(2026, 12, 1, 23, 0), now), /^dados de 01\/12 às /)
  assert.equal(formatAccountTimestamp(undefined, now), "horário não informado")
})

test("sorting puts the active account first without mutating its input", () => {
  const first = account({ id: "first", email: "first@example.com" })
  const active = account({ id: "active", active: true, email: "active@example.com" })
  const original = [first, active]
  assert.deepEqual(sortAccounts(original).map((item) => item.id), ["active", "first"])
  assert.deepEqual(original.map((item) => item.id), ["first", "active"])
})

test("account label helper uses an email local part or preserves plain labels", () => {
  assert.equal(compactAccountLabel(account({ email: "person@example.com" })), "person")
  assert.equal(compactAccountLabel(account({ email: "", label: "OpenRouter" })), "OpenRouter")
})

test("account display identity preserves credential labels without an email", () => {
  assert.equal(accountDisplayIdentity(account({
    providerID: "openrouter",
    providerName: "OpenRouter",
    email: "",
    label: "Personal account",
  })), "Personal account")
  assert.equal(accountDisplayIdentity(account({
    providerID: "openrouter",
    providerName: "OpenRouter",
    email: "",
    label: "OpenRouter",
  })), "conta sem e-mail")
})

test("composer pill selects only the active account for each provider", () => {
  const inactiveOpenAI = account({ id: "openai-old", providerID: "openai", providerName: "OpenAI", active: false })
  const openAI = account({ id: "openai-selected", providerID: "openai", providerName: "OpenAI", active: true })
  const duplicateActiveOpenAI = account({ id: "openai-duplicate", providerID: "openai", providerName: "OpenAI", active: true })
  const inactiveRouter = account({ id: "router-old", providerID: "openrouter", providerName: "OpenRouter", active: false })
  const openRouter = account({
    id: "openrouter-active",
    providerID: "openrouter",
    providerName: "OpenRouter",
    active: true,
  })
  const unselectedAnthropic = account({ id: "anthropic-idle", providerID: "anthropic", providerName: "Anthropic", active: false })

  assert.deepEqual(
    selectComposerPillAccounts([inactiveOpenAI, openAI, duplicateActiveOpenAI, inactiveRouter, openRouter, unselectedAnthropic])
      .map((item) => item.id),
    ["openai-selected", "openrouter-active"],
  )
  assert.deepEqual(selectComposerPillAccounts([inactiveOpenAI, inactiveRouter]), [])
})

test("credential switching is supported for OpenAI and OpenRouter accounts", () => {
  assert.equal(supportsCredentialActivation(account({ providerID: "openai" })), true)
  assert.equal(supportsCredentialActivation(account({ providerID: "openrouter" })), true)
  assert.equal(supportsCredentialActivation(account({ providerID: "anthropic" })), false)
})

test("composer pill shows active providers and percentages without account identity or OpenRouter credit label", () => {
  const openAI = account({
    id: "openai-selected",
    providerName: "OpenAI",
    providerID: "openai",
    email: "person@example.com",
    label: "Private account",
    active: true,
    primary: { windowSeconds: 18_000, remainingPercent: 84 },
    secondary: { windowSeconds: 604_800, remainingPercent: 94 },
  })
  const inactiveOpenAI = account({
    id: "openai-inactive",
    providerName: "OpenAI",
    providerID: "openai",
    email: "other@example.com",
    active: false,
    primary: { windowSeconds: 18_000, remainingPercent: 0 },
  })
  const openRouter = account({
    id: "openrouter-selected",
    providerName: "OpenRouter",
    providerID: "openrouter",
    email: "",
    label: "OpenRouter 2",
    active: true,
    windows: [{ label: "Crédito", remainingPercent: 100 }],
  })
  const anthropic = account({
    id: "anthropic-selected",
    providerName: "Anthropic",
    providerID: "anthropic",
    email: "",
    label: "Claude account",
    active: true,
    windows: [{ label: "5h", remainingPercent: 42 }],
  })
  const active = selectComposerPillAccounts([openAI, inactiveOpenAI, openRouter, anthropic])
  const summary = quotaPillSummary(active, 874, "en")
  const compact = quotaPillSummary(active, 260, "en")
  const accessible = quotaPillAccessibleSummary(active, "en")

  assert.match(summary, /OpenAI 5h 84%, 7d 94%/)
  assert.match(summary, /OpenRouter API key spending limit 100%/)
  assert.match(summary, /Anthropic 5h 42%/)
  assert.doesNotMatch(summary, /Crédito|Private account|person@example\.com|other@example\.com|Claude account/)
  assert.match(compact, /OpenAI 84% · OpenR… 100% · Anthr… 42%/)
  assert.match(accessible, /OpenAI 5h 84%, 7d 94% · OpenRouter API key spending limit 100% · Anthropic 5h 42%/)
  assert.doesNotMatch(accessible, /Crédito|Private account|person@example\.com|other@example\.com|Claude account/)
})

test("best-account suggestion requires multiple complete usable accounts", () => {
  const lower = account({
    id: "lower",
    primary: { remainingPercent: 70 },
    secondary: { remainingPercent: 10 },
  })
  const higher = account({
    id: "higher",
    primary: { remainingPercent: 60 },
    secondary: { remainingPercent: 40 },
  })
  assert.equal(bestAccountID([lower, higher]), "higher")
  assert.equal(bestAccountID([lower]), undefined)
  assert.equal(bestAccountID([lower, account({
    id: "unknown",
    primary: { remainingPercent: 100 },
    secondary: {},
  })]), undefined)
})

