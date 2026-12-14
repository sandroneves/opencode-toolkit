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
