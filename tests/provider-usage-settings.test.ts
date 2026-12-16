import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "vitest"
import {
  hasExplicitlyDeselectedAllProviders,
  isProviderSelected,
  providerUsageOptions,
  selectVisiblePillAccounts,
  setProviderSelected,
} from "../src/provider-usage/preferences"
import { bestFirstAccountOrder, quotaPillSummary } from "../src/provider-usage/format"
import {
  decodeFailoverModelValue,
  dedupeFailoverModelOptions,
  encodeFailoverModelValue,
  isPendingPresetProvider,
  withPendingPresetProvider,
} from "../src/provider-usage/ui/settings"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"

function account(overrides: Partial<ProviderUsageAccount> = {}): ProviderUsageAccount {
  return {
    id: "account",
    providerID: "openai",
    providerName: "OpenAI",
    label: "OpenAI",
    email: "",
    active: false,
    ok: true,
    planType: "",
    limitReached: false,
    authStatus: "unknown",
    ...overrides,
  }
}

test("settings provider options are unique by provider ID and include failed account results", () => {
  const options = providerUsageOptions([
    account({ id: "google-good", providerID: "google", providerName: "Google", active: true }),
    account({ id: "google-failed", providerID: "google", providerName: "Google", active: false, ok: false }),
    account({ id: "router-failed", providerID: "openrouter", providerName: "OpenRouter", ok: false }),
    account({ id: "missing-id", providerID: undefined, providerName: "Unidentified provider" }),
  ])

  assert.deepEqual(options, [
    { id: "google", name: "Google" },
    { id: "openrouter", name: "OpenRouter" },
  ])
})

test("first use and newly available providers are selected unless explicitly excluded", () => {
  const preferences = { excludedProviderIDs: [] as string[] }

  assert.equal(isProviderSelected("openai", preferences), true)
  assert.equal(isProviderSelected("new-provider", preferences), true)

  const deselected = setProviderSelected(preferences, "OpenAI", false)
  assert.deepEqual(deselected.excludedProviderIDs, ["openai"])
  assert.equal(isProviderSelected("openai", deselected), false)
  const restored = JSON.parse(JSON.stringify(deselected)) as ReturnType<typeof setProviderSelected>
  assert.equal(isProviderSelected("openai", restored), false)

  const selected = setProviderSelected(deselected, "OPENAI", true)
  assert.deepEqual(selected.excludedProviderIDs, [])
  assert.equal(isProviderSelected("openai", selected), true)
})

test("empty provider selection is distinct from missing provider data", () => {
  const accounts = [
    account({ providerID: "openai" }),
    account({ id: "google", providerID: "google", providerName: "Google" }),
  ]
  const empty = { excludedProviderIDs: ["openai", "google"] }

  assert.equal(hasExplicitlyDeselectedAllProviders(accounts, empty), true)
  assert.equal(hasExplicitlyDeselectedAllProviders([], empty), false)
  assert.equal(hasExplicitlyDeselectedAllProviders(accounts, { excludedProviderIDs: [] }), false)
})

test("only selected providers' active accounts are summarized after account selection", () => {
  const accounts = [
    account({ id: "openai-active", providerID: "openai", providerName: "OpenAI", active: true }),
    account({ id: "openai-other", providerID: "openai", providerName: "OpenAI", active: false }),
    account({ id: "router-active", providerID: "openrouter", providerName: "OpenRouter", active: true }),
    account({ id: "anthropic-active", providerID: "anthropic", providerName: "Anthropic", active: true }),
  ]

  assert.deepEqual(
    selectVisiblePillAccounts(accounts, { excludedProviderIDs: ["openrouter"] }).map((item) => item.id),
    ["openai-active", "anthropic-active"],
  )
  assert.deepEqual(selectVisiblePillAccounts(accounts, { excludedProviderIDs: ["openai", "openrouter", "anthropic"] }), [])
})

test("260 px composer budget shows three provider summaries and counts the selected overflow", () => {
  const accounts = [
    account({ id: "one", providerID: "openai", providerName: "OpenAI", active: true, primary: { remainingPercent: 84 } }),
    account({ id: "two", providerID: "openrouter", providerName: "OpenRouter", active: true, windows: [{ remainingPercent: 100 }] }),
    account({ id: "three", providerID: "anthropic", providerName: "Anthropic", active: true, primary: { remainingPercent: 42 } }),
    account({ id: "four", providerID: "google", providerName: "Google", active: true, primary: { remainingPercent: 71 } }),
  ]
  const visible = selectVisiblePillAccounts(accounts, { excludedProviderIDs: ["google"] })
  const summary = quotaPillSummary(visible, 260, "en")

  assert.equal(summary, "OpenAI 84% · OpenR… 100% · Anthr… 42%")
  assert.equal(quotaPillSummary(selectVisiblePillAccounts(accounts, { excludedProviderIDs: [] }), 260, "en")
    .match(/(?:OpenAI|OpenR…|Anthr…|Google)/gu)?.length, 3)
  assert.match(quotaPillSummary(visible, 156, "en"), /\+\d+/)
})

test("settings registers one Toolkit page and distinguishes loading, empty data, and query errors", () => {
  const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
  const settings = readFileSync(new URL("../src/provider-usage/ui/settings.tsx", import.meta.url), "utf8")

  assert.match(gui, /Store\.global/)
  assert.match(gui, /ctx\.add\(SettingsPage/)
  assert.match(settings, /SettingsLayout/)
  assert.match(settings, /SettingsSection/)
  assert.match(settings, /SettingsRow/)
  assert.match(settings, /ui\.Switch/)
  assert.match(settings, /Carregando provedores/)
  assert.match(settings, /Nenhum provedor com cotas/)
  assert.match(settings, /Não foi possível carregar provedores/)
})

test("best-first account order ranks available, unknown, then exhausted accounts", () => {
  const order = bestFirstAccountOrder([
    account({ id: "exhausted", label: "A exhausted", limitReached: true, primary: { remainingPercent: 0 } }),
    account({ id: "unknown-b", label: "B unknown" }),
    account({ id: "avail-low", label: "Z avail", primary: { remainingPercent: 20 }, secondary: { remainingPercent: 90 } }),
    account({ id: "avail-high", label: "Y avail", primary: { remainingPercent: 80 } }),
    account({ id: "unknown-a", label: "A unknown" }),
    account({ id: "avail-high-a", label: "A avail", primary: { remainingPercent: 80 } }),
    account({ id: "other-provider", providerID: "anthropic", label: "Other", primary: { remainingPercent: 100 } }),
  ], "openai")

  assert.deepEqual(order, [
    "avail-high-a",
    "avail-high",
    "avail-low",
    "unknown-a",
    "unknown-b",
    "exhausted",
  ])
})

test("best-first account order prioritizes Plus accounts before Free within available accounts", () => {
  const order = bestFirstAccountOrder([
    account({ id: "free-high", label: "Free high", planType: "free", primary: { remainingPercent: 95 } }),
    account({ id: "plus-low", label: "Plus low", planType: "plus", primary: { remainingPercent: 10 } }),
    account({ id: "plus-high", label: "Plus high", planType: " Plus ", primary: { remainingPercent: 50 } }),
    account({ id: "pro-high", label: "Pro high", planType: "pro", primary: { remainingPercent: 99 } }),
    account({ id: "unknown-plus", label: "Unknown plus", planType: "plus" }),
    account({ id: "exhausted-plus", label: "Exhausted plus", planType: "plus", limitReached: true, primary: { remainingPercent: 0 } }),
  ], "openai")

  // Availability still wins first: an unknown/exhausted Plus never jumps
  // ahead of an available Free account.
  assert.deepEqual(order, [
    "plus-high",
    "plus-low",
    "pro-high",
    "free-high",
    "unknown-plus",
    "exhausted-plus",
  ])
})

test("settings exposes a truthful quota-failover section driven by the saved policy", () => {
  const settings = readFileSync(new URL("../src/provider-usage/ui/settings.tsx", import.meta.url), "utf8")

  assert.match(settings, /Quando a cota acaba/)
  assert.match(settings, /failoverPolicies\?/)
  assert.match(settings, /failoverModels\?/)
  assert.match(settings, /onFailoverPolicyChange\?/)
  assert.match(settings, /failoverBusy\?/)
  assert.match(settings, /defaultProviderFailoverPolicy/)
  assert.match(settings, /checked=\{policy\(\)\.accountSwitchEnabled\}[\s\S]*?onChange=\{\(selected\) => setAccountSwitchEnabled\(provider\.id, selected\)\}/)
  assert.match(settings, /checked=\{policy\(\)\.pauseScheduledPrompts\}[\s\S]*?onChange=\{\(selected\) => setPauseScheduledPrompts\(provider\.id, selected\)\}/)
  assert.match(settings, /accountSwitchEnabled,[\s\S]*?accountOrder: accountSwitchEnabled[\s\S]*?bestFirstAccountOrder\(props\.data\(\)\?\.accounts \?\? \[\], providerID\)[\s\S]*?: policy\.accountOrder/)
  assert.match(settings, /writePolicy\(\{ \.\.\.policy, version: 1, providerID, pauseScheduledPrompts \}\)/)
  assert.match(settings, /próxima conta com cota confirmada passa a ser a conta ativa para pedidos futuros/)
  assert.match(settings, /pode afetar outras sessões que usam a mesma integração/)
  assert.match(settings, /trabalho em andamento não é reenviado/)
  assert.match(settings, /prompts vencidos são verificados antes do envio/)
  assert.match(settings, /pausada com o motivo e pode ser retomada manualmente/)
  assert.match(settings, /Sem prova de atribuição à cota, nada é pausado/)
  assert.doesNotMatch(settings, /Indisponível neste host: a troca automática de conta isolada/)
  assert.doesNotMatch(settings, /Indisponível até que a atribuição/)
  assert.doesNotMatch(settings, /onChange=\{\(\) => \{\}\}/)
  assert.match(settings, /ui\.Select/)
  assert.match(settings, /FALLBACK_MODES/)
  assert.match(settings, /encodeFailoverModelValue/)
  assert.match(settings, /decodeFailoverModelValue/)
  assert.match(settings, /pendingPreset/)
  assert.match(settings, /effectiveMode\(provider\.id, policy\(\)\) === "preset"/)
})

test("gui wires failover persistence and manual session-model recovery with explicit credential activation", () => {
  const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")

  assert.match(gui, /failoverRead\(\{\}\)/)
  assert.match(gui, /failoverWrite\(\{ policy \}\)/)
  assert.match(gui, /loadFailoverPolicies\(\)/)
  assert.match(gui, /model\.list\(\{ types: \["chat"\] \}\)/)
  assert.match(gui, /decideProviderFailover\(/)

  const prepare = gui.slice(gui.indexOf("const prepareFailover"), gui.indexOf("const renderProviderUsage"))
  assert.ok(prepare.length > 0, "expected a prepareFailover handler")
  assert.ok(
    prepare.indexOf("ctx.sessions.current()") < prepare.indexOf("await loadFailoverModels"),
    "session, screen and visit must be captured before any await",
  )
  assert.match(prepare, /const visit = session\?\.visit/)
  assert.match(prepare, /routeStillMatches\(\)/)
  assert.match(prepare, /dialogs\.confirm\(/)
  assert.match(prepare, /dialogs\.select\(/)
  assert.match(prepare, /applyFailoverModel\(composer,/)
  assert.match(prepare, /supportsCredentialActivation\(candidate\)/)
  assert.match(prepare, /await activate\(candidate\)/)
  assert.doesNotMatch(prepare, /composer\.send\(|composer\.insert\(|composer\.setText\(/)
})

test("gui runs automatic failover once per episode behind session and activation guards", () => {
  const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")

  // The refresh success path triggers automation only after publishing usage.
  const refresh = gui.slice(gui.indexOf("const refresh ="), gui.indexOf("const refreshAll"))
  assert.ok(
    refresh.indexOf("setUsage(result)") < refresh.indexOf("tryAutoFailover(result.accounts)"),
    "automatic failover must run after a successful refresh publishes usage",
  )

  assert.match(gui, /const autoFailoverApplied = new Set<string>\(\)/)
  assert.match(gui, /let autoFailoverInFlight = false/)

  const prune = gui.slice(gui.indexOf("const pruneAutoFailoverEpisodes"), gui.indexOf("const tryAutoFailover"))
  assert.match(prune, /episodeKey\.split\("\\0"\)/)
  assert.match(prune, /accountQuotaState\(source, now\(\)\) !== "exhausted"/)
  assert.match(prune, /autoFailoverApplied\.delete\(episodeKey\)/)

  const auto = gui.slice(gui.indexOf("const tryAutoFailover"), gui.indexOf("const failoverActionFor"))
  assert.ok(auto.length > 0, "expected a tryAutoFailover handler")
  assert.match(auto, /if \(stopped \|\| autoFailoverInFlight \|\| failoverBusy\(\)\) return/)
  assert.match(auto, /if \(stopped \|\| autoFailoverInFlight \|\| refreshing\(\) \|\| failoverBusy\(\)\) return/)
  assert.match(auto, /await loadFailoverPoliciesOnce\(\)/)
  assert.match(auto, /pruneAutoFailoverEpisodes\(accounts\)/)
  assert.match(auto, /decideProviderFailover\(\{[\s\S]*?nowSec: now\(\),[\s\S]*?\}\)/)
  assert.match(auto, /decision\.supported !== false/)
  assert.match(auto, /policy\.accountSwitchEnabled/)
  assert.match(auto, /supportsCredentialActivation\(sourceAccount\)/)
  assert.ok(
    auto.indexOf("autoFailoverApplied.add(episodeKey)") < auto.indexOf("await activate(candidate)"),
    "same-account episodes must be marked before activating",
  )
  assert.match(auto, /await activate\(candidate\)\s*break/)
  assert.match(auto, /composer\.model\(\)\?\.providerID\?\.trim\(\)\.toLowerCase\(\) !== decision\.providerID/)
  assert.match(auto, /const session = ctx\.sessions\.current\(\)/)
  assert.match(auto, /session\.key/)
  assert.match(auto, /destination\.providerID.*destination\.modelID/)
  assert.ok(
    auto.indexOf("autoFailoverApplied.add(episodeKey)") < auto.indexOf("await loadFailoverModels(session.server.client, true)"),
    "preset episodes must be marked before loading models",
  )
  assert.match(auto, /composerStillRouted\(\)/)
  assert.match(auto, /applyFailoverModel\(composer, destination, models, providerLabel\)/)
  assert.equal((auto.match(/dialogs\.select\(/g) ?? []).length, 1, "ask mode should open one select per pass")
  assert.ok(
    auto.indexOf("models.length === 0") < auto.indexOf("dialogs.select("),
    "ask mode must not open the dialog when no models are available",
  )
  assert.doesNotMatch(auto, /composer\.send\(|composer\.insert\(|composer\.setText\(/)
  // The shared model applier serves the manual and both automatic flows.
  assert.ok((gui.match(/applyFailoverModel\(composer,/g) ?? []).length >= 3)
  assert.match(gui, /"Trocar de conta"/)
})

test("pending preset choice survives a Settings remount because the GUI setup owns the state", () => {
  const settings = readFileSync(new URL("../src/provider-usage/ui/settings.tsx", import.meta.url), "utf8")
  const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")

  // The lifted signal lives in the GUI setup, outside the page component.
  assert.match(gui, /const \[pendingPresetProviders, setPendingPresetProviders\] = createSignal<ReadonlySet<string>>\(new Set\(\)\)/)
  assert.match(gui, /pendingPresetProviders=\{pendingPresetProviders\}/)
  assert.match(gui, /onPendingPresetProviderChange=\{setPendingPresetProvider\}/)
  assert.match(settings, /pendingPresetProviders\?\./)
  assert.match(settings, /props\.onPendingPresetProviderChange\(providerID, pending\)/)

  // Simulate the lifecycle: the first mount marks "preset" for OpenAI, then
  // the host remounts the page (new component instance, same lifted state in
  // the GUI setup). The remounted instance must still resolve to "preset",
  // so the destination row does not disappear when its Select is opened.
  let lifted: ReadonlySet<string> = new Set()
  const guiSetter = (providerID: string, pending: boolean) => {
    lifted = withPendingPresetProvider(lifted, providerID, pending)
  }
  guiSetter("OpenAI", true)
  const remountedPendingPreset = () => lifted
  assert.equal(isPendingPresetProvider(remountedPendingPreset(), "openai"), true)
  assert.equal(isPendingPresetProvider(remountedPendingPreset(), "anthropic"), false)

  // Picking a destination (or switching the mode away) clears the pending
  // flag; marking is case-insensitive and idempotent.
  guiSetter("OPENAI", false)
  assert.equal(isPendingPresetProvider(remountedPendingPreset(), "openai"), false)
  assert.equal(withPendingPresetProvider(lifted, "openai", false), lifted)
})

test("Settings render does not load failover models; loading happens on mount/setup and on preset choice", () => {
  const settings = readFileSync(new URL("../src/provider-usage/ui/settings.tsx", import.meta.url), "utf8")
  const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")

  const render = gui.slice(gui.indexOf("ctx.add(SettingsPage"), gui.indexOf("ctx.add(ComposerPill"))
  assert.ok(render.length > 0, "expected a SettingsPage registration")
  // Registering the onFailoverModelsRequested callback in JSX is fine; it is
  // only invoked from the mount hook / preset choice. The render body itself
  // must not call the loader (previously: `void loadFailoverModels(...)`).
  const renderWithoutCallback = render.replace(
    /onFailoverModelsRequested=\{\(\) => void loadFailoverModels\(currentModelClient\(\)\)\}/,
    "",
  )
  assert.doesNotMatch(renderWithoutCallback, /loadFailoverModels|currentModelClient/, "render must not trigger a model load")

  // The catalog is requested from the component mount hook and when the
  // user chooses preset without a destination, plus once at GUI setup.
  assert.match(settings, /onMount\(\(\) => props\.onFailoverModelsRequested\?\.\(\)\)/)
  assert.match(settings, /markPendingPreset\(providerID, true\)\s*props\.onFailoverModelsRequested\?\.\(\)/)
  assert.match(gui, /onFailoverModelsRequested=\{\(\) => void loadFailoverModels\(currentModelClient\(\)\)\}/)
  const setupKick = gui.indexOf("void loadFailoverModels(currentModelClient())", gui.indexOf("void loadFailoverPoliciesOnce()"))
  assert.ok(setupKick > 0, "setup should preload failover models outside render")
  // An empty catalog from a fallback client must not be cached as loaded.
  assert.match(gui, /failoverModelsLoaded = models\.length > 0/)
  assert.match(gui, /failoverModelsClient === client/)
})

test("failover model options are deduped by exact provider and model ID", () => {
  assert.deepEqual(
    dedupeFailoverModelOptions([
      { providerID: "openai", modelID: "gpt-5", label: "openai · GPT-5" },
      { providerID: "openai", modelID: "gpt-5", label: "duplicate label" },
      { providerID: "openrouter", modelID: "gpt-5", label: "openrouter · GPT-5" },
      { providerID: "openai", modelID: "gpt-5-mini", label: "openai · GPT-5 mini" },
    ]),
    [
      { providerID: "openai", modelID: "gpt-5", label: "openai · GPT-5" },
      { providerID: "openrouter", modelID: "gpt-5", label: "openrouter · GPT-5" },
      { providerID: "openai", modelID: "gpt-5-mini", label: "openai · GPT-5 mini" },
    ],
  )

  const settings = readFileSync(new URL("../src/provider-usage/ui/settings.tsx", import.meta.url), "utf8")
  assert.match(settings, /dedupeFailoverModelOptions\(props\.failoverModels\?\.\(\) \?\? \[\]\)/)
})

test("failover model option values are selector-safe and round-trip exact IDs", () => {
  // Regression: the host embeds option values in a data-key attribute and
  // looks them up with querySelector; JSON values containing quotes and
  // brackets threw "SyntaxError: ... is not a valid selector" on open.
  const samples = [
    { providerID: "google", modelID: "deep-research-max-preview-04-2026" },
    { providerID: "openrouter", modelID: "openai/gpt-5:online" },
    { providerID: "xai", modelID: "grok-4 'quoted'" },
  ]
  for (const sample of samples) {
    const encoded = encodeFailoverModelValue(sample)
    assert.match(encoded, /^[A-Za-z0-9\-._~%|]+$/)
    assert.doesNotMatch(encoded, /["'[\]\\]/)
    assert.deepEqual(decodeFailoverModelValue(encoded), sample)
  }
  // Legacy JSON-encoded values still decode for anything already on screen.
  assert.deepEqual(
    decodeFailoverModelValue('["google","deep-research-max-preview-04-2026"]'),
    { providerID: "google", modelID: "deep-research-max-preview-04-2026" },
  )
  assert.equal(decodeFailoverModelValue("not-a-value"), undefined)
  assert.equal(decodeFailoverModelValue(""), undefined)
})
