import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "vitest"
import { translate } from "../src/i18n"

const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
const panel = readFileSync(new URL("../src/provider-usage/ui/panel.tsx", import.meta.url), "utf8")

test("registers one native side panel and ordinary launcher for the complete provider-usage view", () => {
  assert.match(gui, /const PROVIDER_USAGE_PANEL_ID = "provider-usage"/)
  assert.match(gui, /ctx\.add\(Panel,\s*\{[\s\S]*?id: PROVIDER_USAGE_PANEL_ID[\s\S]*?region: "side"[\s\S]*?render: \(\) =>[\s\S]*?codex-provider-usage-side-panel/)
  assert.equal((gui.match(/ctx\.add\(MenuItem\b/g) ?? []).length, 1)
  assert.match(gui, /promptPanelLauncher\(ctx,\s*\{[\s\S]*?id: "provider-usage-open-panel"[\s\S]*?panelKey:[\s\S]*?keybind: `\$\{ctx\.id\}\.provider-usage-open`/)
  const launcher = gui.match(/promptPanelLauncher\(ctx,\s*\{([\s\S]*?)\}\)/)?.[0]
  assert.ok(launcher, "expected the shared prompt panel launcher helper")
  assert.match(launcher, /icon: ctx\.icons\.quota/)
  assert.doesNotMatch(launcher, /primary\s*:/, "the + menu item must remain an ordinary launcher")
})

test("returns the same localized provider-usage tab object from every panel list call", () => {
  const stableTab = gui.match(/const providerUsagePanelTab = \{[\s\S]*?\n    \}/)?.[0]
  assert.ok(stableTab, "expected one cached side-panel tab object")
  assert.match(stableTab, /id: PROVIDER_USAGE_PANEL_ID/)
  assert.match(stableTab, /get title\(\)\s*\{\s*return t\("menu\.providerUsage"\)\s*\}/)
  assert.match(stableTab, /fallback: false/)
  assert.match(gui, /list: \(\) => \[providerUsagePanelTab\]/)
})

test("renders the same full Cotas/Uso composition in the popover and side panel", () => {
  assert.match(gui, /const renderProviderUsage = \(idPrefix: string, closePopover\?: \(\) => void\) =>/)
  assert.match(gui, /renderProviderUsage\("provider-usage-popover", input\.close\)/)
  assert.match(gui, /renderProviderUsage\("provider-usage-side-panel"\)/)
  assert.match(gui, /<PanelTabs[\s\S]*?idPrefix=\{idPrefix\}[\s\S]*?<UsageAnalytics[\s\S]*?idPrefix=\{`\$\{idPrefix\}-analytics`\}/)
  assert.match(gui, /openUsage=\{\(\) => \{\s*closePopover\?\.\(\)[\s\S]*?openExternal/)
  assert.match(gui, /openConnections=\{\(\) => \{\s*closePopover\?\.\(\)[\s\S]*?settings\("providers"\)/)
  assert.match(panel, /idPrefix: string/)
})

test("adds a localized Actions entry and hidden session shortcut with no-session feedback", () => {
  assert.match(gui, /label: t\("menu\.providerUsage"\)[\s\S]*?keys: ctx\.keybinds\.keybind\(`\$\{ctx\.id\}\.provider-usage-open`\)[\s\S]*?ctx\.layout\.open\(providerUsagePanelKey\(ctx\.id\), input\.session\)/)
  const command = gui.match(/ctx\.add\(Command,\s*\{\s*id: "provider-usage-open"[\s\S]*?\n\s*\}\)/)?.[0]
  assert.ok(command, "expected the provider-usage panel command")
  assert.match(command, /bind: "ctrl\+alt\+q"/)
  assert.match(command, /section: "session"/)
  assert.match(command, /hidden: true/)
  assert.doesNotMatch(command, /slash:/)
  assert.match(command, /const session = ctx\.sessions\.current\(\)[\s\S]*?if \(session\) ctx\.layout\.open\(providerUsagePanelKey\(ctx\.id\), session\)[\s\S]*?else ctx\.toast\.show\(\{\s*title: t\("status\.noActiveSession"\)/)
  assert.match(gui, /keybind: `\$\{ctx\.id\}\.provider-usage-open`/)
})

test("provides translated labels and feedback for supported locales", () => {
  assert.equal(translate("en", "menu.providerUsage"), "Provider quotas and usage")
  assert.equal(translate("pt-BR", "menu.providerUsage"), "Cotas e uso do provedor")
  assert.equal(translate("pt-PT", "status.noActiveSession"), "Abra uma sessão para ver as quotas e a utilização do fornecedor.")
  assert.notEqual(translate("es", "status.noActiveSession"), "status.noActiveSession")
})
