import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "vitest"
import { translate } from "../src/i18n"

const panel = readFileSync(new URL("../src/provider-usage/ui/panel.tsx", import.meta.url), "utf8")

test("accepts a caller-provided ID prefix for quota surfaces", () => {
  assert.match(panel, /idPrefix: string/)
})

test("provides translated labels and feedback for supported locales", () => {
  assert.equal(translate("en", "menu.providerUsage"), "Provider quotas and usage")
  assert.equal(translate("pt-BR", "menu.providerUsage"), "Cotas e uso do provedor")
  assert.equal(translate("pt-PT", "status.noActiveSession"), "Abra uma sessão para ver as quotas e a utilização do fornecedor.")
  assert.notEqual(translate("es", "status.noActiveSession"), "status.noActiveSession")
})
