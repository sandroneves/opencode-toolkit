import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"
import { availabilityFor, quotaPillAccessibleSummary, quotaPillSummary, selectComposerPillAccounts } from "../src/provider-usage/format"

const account: ProviderUsageAccount = {
  id: "account-1",
  providerID: "openai",
  providerName: "OpenAI",
  label: "user@example.com",
  email: "user@example.com",
  active: true,
  ok: true,
  planType: "plus",
  limitReached: false,
  authStatus: "ok",
  primary: { remainingPercent: 64, windowSeconds: 18_000 },
  secondary: { remainingPercent: 12, windowSeconds: 604_800 },
}
const nativeWindow = readFileSync(new URL("../gui/window-ui.js", import.meta.url), "utf8")

describe("provider usage composer summary", () => {
  it("shows both quota windows and reflects the more constrained one", () => {
    const summary = quotaPillSummary([account], 874, "en")

    expect(summary).toContain("5h 64%")
    expect(summary).toContain("7d 12%")
    expect(summary).not.toContain("user")
    expect(availabilityFor(account).level).toBe("orange")
  })

  it("does not invent a quota percentage when all windows are unavailable", () => {
    const summary = quotaPillSummary([{ ...account, primary: undefined, secondary: undefined }], 874, "en")

    expect(summary).toBe("OpenAI —")
    expect(summary).not.toMatch(/\d+%/)
  })

  it("summarizes the selected account for each active provider without account identity", () => {
    const openAI: ProviderUsageAccount = {
      ...account,
      providerID: "openai",
      providerName: "OpenAI",
      primary: { windowSeconds: 18_000, remainingPercent: 64 },
      secondary: { windowSeconds: 604_800, remainingPercent: 12 },
    }
    const openRouter: ProviderUsageAccount = {
      ...account,
      id: "openrouter-selected",
      providerID: "openrouter",
      providerName: "OpenRouter",
      label: "OpenRouter 2",
      email: "",
      active: true,
      windows: [{ label: "Crédito", remainingPercent: 100 }],
    }
    const selected = selectComposerPillAccounts([openAI, openRouter])
    expect(quotaPillSummary(selected, 260)).toBe("OpenAI 12% · OpenRouter 100%")
    expect(quotaPillAccessibleSummary(selected)).toBe("OpenAI 5h 64%, 7d 12% · OpenRouter Limite de gastos da chave de API 100%")
    expect(nativeWindow).toContain("const visibleComposerAccounts = (accounts, preferences) =>")
    expect(nativeWindow).toContain("if (!account?.active || !providerSelected(account, preferences)) continue")
    expect(nativeWindow).toContain("const visible = visibleComposerAccounts(accounts, preferences)")
  })

  it("adapts shared quota summary detail to the available composer width", () => {
    expect(quotaPillSummary([account], 874, "en")).toBe("OpenAI 5h 64%, 7d 12%")
    expect(quotaPillSummary([account], 140, "en")).toBe("OpenAI 12%")
  })

  it("registers the native composer quota pill and account-details menu", () => {
    expect(nativeWindow).toMatch(/ctx\.AddComposerPill\(\{\s*id: "provider-usage",\s*order: 20,\s*show: composerPillView,\s*renderMenu: renderComposerMenu,/)
    expect(nativeWindow).toContain("const selected = accounts.filter((account) =>")
    expect(nativeWindow).toContain("quotaPopoverAccountRow(account, index, selected, providers, serverID, view, session)")
    expect(nativeWindow).toContain("accountQuotaDetails(account)")
    expect(nativeWindow).toContain("canActivateCredential(account)")
  })

  it("registers the native bottom quota slot and adapts its layout to window width", () => {
    expect(nativeWindow).toMatch(/bottomQuotaContribution = ctx\.AddSlot\(\{\s*id: "provider-quota-summary",\s*at: "window\.bottom",/)
    expect(nativeWindow).toContain("props.width < 520")
    expect(nativeWindow).toMatch(/narrow\s*\?\s*ui\.col\(\{ w: "full", gap: 8 \}, rows\)\s*:\s*ui\.row\(\{ w: "full", gap: 12, wrap: true \}, rows\)/)
    expect(nativeWindow).toContain("Math.min(...leftValues) : Infinity")
  })
})
