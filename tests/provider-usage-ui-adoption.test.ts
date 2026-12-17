import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "vitest"

const root = new URL("../src/provider-usage/ui/", import.meta.url)
const panel = readFileSync(new URL("panel.tsx", root), "utf8")
const dashboard = readFileSync(new URL("dashboard.tsx", root), "utf8")
const analytics = readFileSync(new URL("analytics-view.tsx", root), "utf8")
const css = readFileSync(new URL("dashboard.css", root), "utf8")

test("provider tabs implement roving keyboard navigation and selected panel semantics", () => {
  assert.match(panel, /tabIndex=\{tab\(\) === "quota" \? 0 : -1\}/)
  assert.match(panel, /ArrowRight/)
  assert.match(panel, /ArrowLeft/)
  assert.match(panel, /Home/)
  assert.match(panel, /End/)
})

test("provider refresh is the trailing control outside the tablist", () => {
  const row = panel.match(/<div class="codex-panel-tabs">([\s\S]*?)<\/div>\s*<div\s+class="codex-panel-content"/)?.[1]
  assert.ok(row, "expected a tabs row containing separate tablist and refresh siblings")

  const tablist = row.match(/<div class="codex-panel-tablist" role="tablist"[\s\S]*?<\/div>/)?.[0]
  const refresh = row.match(/<props\.ui\.Tooltip value=\{translate\(props\.locale, "Atualizar cotas e uso"\)\}>[\s\S]*?<\/props\.ui\.Tooltip>/)?.[0]
  assert.ok(tablist, "expected a tablist wrapper")
  assert.ok(refresh, "expected the existing refresh tooltip and icon button")
  assert.ok(row.indexOf(tablist) < row.indexOf(refresh), "refresh should trail the tablist")
  assert.doesNotMatch(tablist, /Tooltip|IconButton/, "the refresh control must not be a tablist child")
  assert.match(refresh, /label=\{translate\(props\.locale, "Atualizar cotas e uso"\)\}/)
  assert.match(refresh, /busy=\{props\.refreshing\(\)\}/)
  assert.match(refresh, /disabled=\{props\.refreshing\(\)\}/)
  assert.match(refresh, /onClick=\{props\.refresh\}/)
})

test("partial query status is footer-only and keeps other dashboard state indicators", () => {
  const header = dashboard.match(/<div class="codex-header-state">([\s\S]*?)<\/div>\s*<\/div>\s*<div class="codex-body">/)?.[1]
  const footer = dashboard.slice(dashboard.indexOf('<div class="codex-footer">'), dashboard.indexOf("function AccountCard"))
  assert.ok(header, "expected a dashboard header state")
  assert.doesNotMatch(header, /"Parcial"/)
  assert.match(footer, /footerState\(\)\.icon === "warning"[\s\S]*?<props\.ui\.Icon name="warning" size="small"\s*\/>[\s\S]*?\{footerState\(\)\.label\}/)
  assert.match(dashboard, /if \(hasAccountIssue\(\)\) return \{ label: translate\(props\.locale, "Consulta parcial"\), tone: "warning", icon: "warning" \}/)
  assert.match(dashboard, /if \(props\.refreshing\(\)\) return \{ label: translate\(props\.locale, "Consultando…"\)/)
  assert.match(dashboard, /if \(hasError\(\)\) return \{ label: translate\(props\.locale, "Falha na última consulta"\)/)
  assert.match(dashboard, /if \(anyStale\(\)\) return \{ label: translate\(props\.locale, "Dados desatualizados"\)/)
  assert.match(dashboard, /<Show when={showError\(\)}>[\s\S]*?props\.account\.error/)
})

test("quota heading uses the detailed-usage neutral header and divider treatment", () => {
  const quotaHeader = css.match(/\.codex-header\s*\{([^}]+)\}/)?.[1] ?? ""
  const usageHeader = css.match(/\.codex-analytics-head\s*\{([^}]+)\}/)?.[1] ?? ""

  assert.match(quotaHeader, /border-bottom:\s*1px solid var\(--v2-border-border-muted\)/)
  assert.match(usageHeader, /border-bottom:\s*1px solid var\(--v2-border-border-muted\)/)
  assert.doesNotMatch(quotaHeader, /background:/)
  assert.match(quotaHeader, /align-items:\s*center/)
  assert.match(quotaHeader, /padding:\s*14px/)
  assert.match(dashboard, /<div class="codex-title">[\s\S]*?<div class="codex-subtitle">/)
})

test("OpenRouter quota metric has a translated key-spending-limit accessible label", () => {
  const windows = dashboard.match(/function accountWindows\([\s\S]*?\n\}/)?.[0]
  assert.ok(windows, "expected the account window label builder")
  assert.match(windows, /account\.providerID\?\.toLowerCase\(\) === "openrouter"/)
  assert.match(windows, /openRouterLabel/)
  assert.match(dashboard, /usageText\(props\.locale, "Limite de gastos da chave de API"\)/)
  assert.match(dashboard, /role="progressbar"[\s\S]*?aria-label=\{props\.title\}/)
  assert.doesNotMatch(dashboard, /translate\(props\.locale, "Disponível"\)/)
})

test("provider UI uses host icon actions and translated names", () => {
  assert.match(dashboard, /<props\.ui\.IconButton/)
  assert.match(dashboard, /translate\(props\.locale, "Uso no site"\)/)
  assert.match(dashboard, /translate\(props\.locale, "Adicionar provedores"\)/)
})

test("provider UI uses host controls, confirmed theme tokens, and feature-wide reduced motion", () => {
  assert.match(analytics, /<props\.ui\.Button/)
  assert.doesNotMatch(css, /--v2-text-text-weak|#[\da-f]{3,8}\b/i)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.codex-usage[\s\S]*\.codex-analytics/)
  assert.match(css, /font-variant-numeric:\s*tabular-nums/)
})

test("provider tabs and analytics use per-instance IDs for every ARIA relationship", () => {
  assert.match(panel, /idPrefix: string/)
  assert.match(panel, /id=\{`\$\{props\.idPrefix\}-tab-quota`\}/)
  assert.match(panel, /id=\{`\$\{props\.idPrefix\}-tab-usage`\}/)
  assert.match(panel, /aria-controls=\{\`\$\{props\.idPrefix\}-panel-quota\`\}/)
  assert.match(panel, /aria-controls=\{\`\$\{props\.idPrefix\}-panel-usage\`\}/)
  assert.match(panel, /id=\{`\$\{props\.idPrefix\}-panel-quota`\}/)
  assert.match(panel, /id=\{`\$\{props\.idPrefix\}-panel-usage`\}/)
  assert.match(panel, /aria-labelledby=\{`\$\{props\.idPrefix\}-tab-quota`\}/)
  assert.match(panel, /aria-labelledby=\{`\$\{props\.idPrefix\}-tab-usage`\}/)

  assert.match(analytics, /idPrefix: string/)
  assert.match(analytics, /id=\{`\$\{props\.idPrefix\}-title`\}/)
  assert.match(analytics, /id=\{`\$\{props\.idPrefix\}-tokens`\}/)
  assert.match(analytics, /id=\{`\$\{props\.idPrefix\}-activity`\}/)
  assert.match(analytics, /id=\{`\$\{props\.idPrefix\}-models`\}/)
  assert.match(analytics, /aria-labelledby=\{\`\$\{props\.idPrefix\}-title\`\}/)
  assert.match(analytics, /aria-labelledby=\{\`\$\{props\.idPrefix\}-(?:tokens|activity|models)\`\}/)
})

test("keeps both tabpanel targets present with matching IDs and lazy per-tab content", () => {
  assert.equal((panel.match(/role="tabpanel"/g) ?? []).length, 2, "each tab's aria-controls target must exist")
  assert.match(panel, /id=\{`\$\{props\.idPrefix\}-panel-quota`\}[\s\S]*?role="tabpanel"[\s\S]*?aria-labelledby=\{`\$\{props\.idPrefix\}-tab-quota`\}/)
  assert.match(panel, /id=\{`\$\{props\.idPrefix\}-panel-usage`\}[\s\S]*?role="tabpanel"[\s\S]*?aria-labelledby=\{`\$\{props\.idPrefix\}-tab-usage`\}/)
  assert.match(panel, /id=\{`\$\{props\.idPrefix\}-panel-quota`\}[\s\S]*?hidden=\{tab\(\) !== "quota"\}[\s\S]*?<Show when=\{tab\(\) === "quota"\}>/)
  assert.match(panel, /id=\{`\$\{props\.idPrefix\}-panel-usage`\}[\s\S]*?hidden=\{tab\(\) !== "usage"\}[\s\S]*?<Show when=\{tab\(\) === "usage" && props\.usage\}>/)
  assert.match(panel, /classList=\{\{ "codex-panel-content-quota": tab\(\) === "quota" \}\}/)
})

test("analytics table overflow is keyboard-focusable, named, and visibly focused", () => {
  const scroller = analytics.match(/<div\s+class="codex-analytics-table-wrap"[\s\S]*?>/)?.[0]
  assert.ok(scroller, "expected a horizontal table scroller")
  assert.match(scroller, /tabIndex=\{0\}/)
  assert.match(scroller, /role="region"/)
  assert.match(scroller, /aria-label=\{text\(props\.locale, "Uso por modelo"\)\}/)
  assert.match(css, /\.codex-analytics-table-wrap:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--v2-text-text-accent\)/)
})

test("side-panel quota view fills the host panel without changing the composer popover frame", () => {
  const quotaFrame = css.match(/\.codex-panel-content\.codex-panel-content-quota\s*\{([^}]+)\}/)?.[1] ?? ""

  assert.match(
    css,
    /\.codex-provider-usage-side-panel \.codex-panel\s*\{[^}]*height:\s*100%/,
  )
  assert.match(quotaFrame, /display:\s*flex/)
  assert.match(quotaFrame, /flex-direction:\s*column/)
  assert.match(
    css,
    /\.codex-provider-usage-side-panel \.codex-usage\s*\{[^}]*max-height:\s*none/,
  )
  assert.match(
    css,
    /\[data-composer-pill-panel\]\[aria-label\^="Cotas por provedor"\]\s*\{[^}]*max-height:\s*min\(820px,\s*calc\(100vh\s*-\s*128px\)\)/,
  )
})

test("quota dashboard stretches above its footer while the account body remains the scroll owner", () => {
  const quotaFrame = css.match(/\.codex-panel-content\.codex-panel-content-quota\s*\{([^}]+)\}/)?.[1] ?? ""
  const quotaDashboard = css.match(/\.codex-panel-content-quota\s*>\s*\.codex-usage\s*\{([^}]+)\}/)?.[1] ?? ""
  const body = css.match(/\.codex-body\s*\{([^}]+)\}/)?.[1] ?? ""
  const bodyStart = dashboard.indexOf('<div class="codex-body">')
  const footerStart = dashboard.indexOf('<div class="codex-footer">')

  assert.match(quotaFrame, /display:\s*flex/)
  assert.match(quotaFrame, /flex-direction:\s*column/)
  assert.match(quotaDashboard, /flex:\s*1\s+1\s+auto/)
  assert.match(body, /min-height:\s*0/)
  assert.match(body, /overflow-y:\s*auto/)
  assert.match(css, /\.codex-footer\s*\{[^}]*flex:\s*none/)
  assert.ok(footerStart > bodyStart, "footer remains after the scrollable account body")
  assert.match(dashboard.slice(bodyStart, footerStart), /<\/div>\s*$/)
})

test("refresh control is vertically centered in the shared tab row", () => {
  assert.match(css, /\.codex-panel-tabs\s*\{[^}]*align-items:\s*center/)
  assert.match(css, /\.codex-panel-refresh\s*\{[^}]*margin:\s*0\s*;/)
})

test("provider tab labels are left-aligned with a leading icon", () => {
  const quotaTab = panel.match(/<button[\s\S]*?id=\{`\$\{props\.idPrefix\}-tab-quota`\}[\s\S]*?<\/button>/)?.[0]
  const usageTab = panel.match(/<button[\s\S]*?id=\{`\$\{props\.idPrefix\}-tab-usage`\}[\s\S]*?<\/button>/)?.[0]
  assert.ok(quotaTab, "expected the quota tab")
  assert.ok(usageTab, "expected the usage tab")
  assert.match(quotaTab, /<props\.ui\.Icon name="speed-test" size="small"\s*\/>[\s\S]*?translate\(props\.locale, "Cotas"\)/)
  assert.match(usageTab, /<props\.ui\.Icon name="window-analytics" size="small"\s*\/>[\s\S]*?translate\(props\.locale, "Uso"\)/)
  assert.match(css, /\.codex-panel \.codex-panel-tablist\[role="tablist"\]\s*\{[^}]*justify-content:\s*flex-start/)
  assert.match(css, /\.codex-panel \.codex-panel-tab\[role="tab"\]\s*\{[^}]*justify-content:\s*flex-start[^}]*text-align:\s*left/)
})

test("dashboard shows failover recovery only for the active exhausted account", () => {
  assert.match(dashboard, /failoverAction\?: \(account: AccountUsage\) => \{ label: string \} \| undefined/)
  assert.match(dashboard, /onFailoverRecovery\?: \(account: AccountUsage\) => void/)
  assert.match(dashboard, /props\.account\.active && props\.account\.limitReached/)
  assert.match(dashboard, /translate\(props\.locale, "Limite atingido nesta conta\."\)/)
  assert.doesNotMatch(dashboard, /Você pode continuar com outro modelo após confirmar/)
  assert.match(dashboard, /<Show when=\{failover\(\)\}>[\s\S]*?codex-callout[\s\S]*?variant="neutral"[\s\S]*?action\(\)\.label/)
  assert.match(dashboard, /onClick=\{\(\) => props\.onFailoverRecovery\?\.\(props\.account\)\}/)
})
