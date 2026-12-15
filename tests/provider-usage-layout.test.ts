import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "vitest"

const css = readFileSync(new URL("../src/provider-usage/ui/dashboard.css", import.meta.url), "utf8")

function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1] ?? ""
}

test("composer quota modal preserves standalone dimensions and viewport limits", () => {
  const modal = rule('[data-composer-pill-panel][aria-label^="Cotas por provedor"]')

  assert.match(modal, /width:\s*min\(874px,\s*calc\(100vw\s*-\s*56px\)\)/)
  assert.match(modal, /max-height:\s*min\(820px,\s*calc\(100vh\s*-\s*128px\)\)/)
  assert.match(modal, /padding:\s*0/)
  assert.match(modal, /overflow:\s*hidden/)
})

test("quota tab has one inner scroll owner while analytics keeps panel scrolling", () => {
  const quotaPanel = rule(".codex-panel-content.codex-panel-content-quota")
  const quotaBody = rule(".codex-body")
  const panel = rule(".codex-panel-content")

  assert.match(quotaPanel, /overflow:\s*hidden/)
  assert.match(quotaBody, /overflow-y:\s*auto/)
  assert.match(panel, /overflow:\s*auto/)
})

test("provider modal tabs leave trailing space for the refresh action", () => {
  const row = rule(".codex-panel-tabs")
  const tablist = rule('.codex-panel .codex-panel-tablist[role="tablist"]')

  assert.match(row, /display:\s*flex/)
  assert.match(tablist, /display:\s*flex/)
  assert.match(tablist, /min-width:\s*0/)
  assert.match(css, /\.codex-panel-tabs\s*>\s*:last-child\s*\{[^}]*margin-left:\s*auto/)
})
