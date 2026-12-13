import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"
import type { ProviderUsageAccount } from "../src/provider-usage/rpc"
import { availabilityFor, quotaPillSummary } from "../src/provider-usage/format"
import { availableComposerWidth } from "../src/gui"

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

describe("provider usage composer summary", () => {
  it("shows both quota windows and reflects the more constrained one", () => {
    const summary = quotaPillSummary(account, 874, "en")

    expect(summary).toContain("5h 64%")
    expect(summary).toContain("7d 12%")
    expect(summary).not.toContain("user")
    expect(availabilityFor(account).level).toBe("orange")
  })

  it("does not invent a quota percentage when all windows are unavailable", () => {
    const summary = quotaPillSummary({ ...account, primary: undefined, secondary: undefined }, 874, "en")

    expect(summary).toContain("usage unavailable")
    expect(summary).not.toMatch(/\d+%/)
  })

  it("builds a concise provider/quota pill label without account identity", () => {
    const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
    const usage: ProviderUsageAccount = {
      ...account,
      providerID: "openrouter",
      providerName: "OpenRouter",
      label: "OpenRouter 2",
      email: "",
      windows: [{ label: "Crédito", remainingPercent: 10 }],
    }
    expect(quotaPillSummary(usage, 260)).toBe("OpenRouter · Crédito 10%")
    expect(gui).toContain("quotaPillSummary(active, availableComposerWidth(")
    expect(gui).toContain("title: `${usageTranslate(ctx.locale.locale(), \"Cotas por provedor\")} — ${summary}`")
    expect(gui).not.toContain("accountEmail(active)")
  })

  it("uses a compact viewport-aware width budget for the host pill", () => {
    expect(availableComposerWidth(400)).toBe(260)
    expect(availableComposerWidth(200)).toBe(156)
    expect(availableComposerWidth(1600)).toBe(260)
    expect(availableComposerWidth()).toBe(260)
  })

  it("lets the host own pill sizing and updates the summary budget on resize", () => {
    const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
    expect(gui).toContain('window.addEventListener("resize", updateViewportWidth)')
    expect(gui).toContain('window.removeEventListener("resize", updateViewportWidth)')
    expect(gui).not.toContain("[data-composer-pill]")
    expect(gui).not.toContain("codex-provider-usage-composer-pill")
  })

  it("wires OpenRouter account identity and activation into the UI", () => {
    const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
    const dashboard = readFileSync(new URL("../src/provider-usage/ui/dashboard.tsx", import.meta.url), "utf8")
    expect(gui).toContain("selectComposerPillAccount(accounts)")
    expect(dashboard).toContain("supportsCredentialActivation(props.account)")
    expect(dashboard).toContain("accountDisplayIdentity(props.account, props.locale)")
  })

  it("registers the bottom quota strip and sorts by the lowest known window", () => {
    const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
    const css = readFileSync(new URL("../src/provider-usage/ui/dashboard.css", import.meta.url), "utf8")
    expect(gui).toContain('at: "window.bottom"')
    expect(gui).toContain("bottomPriority(a, props.locale) - bottomPriority(b, props.locale)")
    expect(gui).toContain("Number.POSITIVE_INFINITY")
    expect(gui).toContain("formatPercent(window.remaining)")
    expect(gui).toContain("<span class=\"codex-bottom-plan\">")
    expect(css).toContain(".codex-bottom-strip")
    expect(css).toContain("overflow-x: auto")
  })
})
