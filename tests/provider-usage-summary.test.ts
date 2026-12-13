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
    expect(summary).toContain("user")
    expect(availabilityFor(account).level).toBe("orange")
  })

  it("does not invent a quota percentage when all windows are unavailable", () => {
    const summary = quotaPillSummary({ ...account, primary: undefined, secondary: undefined }, 874, "en")

    expect(summary).toContain("usage unavailable")
    expect(summary).not.toMatch(/\d+%/)
  })

  it("wires viewport-measured width and robust resize observation into the pill", () => {
    const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
    expect(gui).toContain("Math.min(PILL_WIDTH, viewportWidth === undefined ? PILL_WIDTH : viewportWidth * PILL_VIEWPORT_RATIO)")
    expect(gui).toContain("quotaPillSummary(active, pillWidth()")
    expect(gui).toContain("new ResizeObserver")
    expect(gui).toContain("new MutationObserver")
    expect(gui).toContain("window.requestAnimationFrame")
    expect(gui).toContain('window.addEventListener("resize", scheduleMeasure)')
    expect(gui).toContain("pillObserver?.disconnect()")
    expect(gui).toContain("pillMutation?.disconnect()")
  })

  it("lets the capsule grow to its dynamic content width within the viewport cap", () => {
    const gui = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")
    const css = readFileSync(new URL("../src/provider-usage/ui/dashboard.css", import.meta.url), "utf8")

    expect(gui).toContain('pill?.classList.add("codex-provider-usage-composer-pill")')
    expect(gui).toContain('pill?.style.setProperty("--codex-provider-usage-pill-max-width", `${width}px`)')
    expect(css).toMatch(/\.codex-provider-usage-composer-pill\s*\{[^}]*width:\s*max-content[^}]*max-width:\s*min\(var\(--codex-provider-usage-pill-max-width\),\s*100%\)/s)
  })

  it("calculates a viewport-safe dynamic width for the pill", () => {
    expect(availableComposerWidth(400)).toBeCloseTo(312)
    expect(availableComposerWidth(1600)).toBe(874)
    expect(availableComposerWidth()).toBe(874)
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
