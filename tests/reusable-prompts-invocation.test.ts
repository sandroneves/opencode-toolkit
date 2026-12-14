import { describe, expect, it, vi } from "vitest"
import { capturePromptOrigin, createPromptRouteMonitor, insertPromptAtOrigin, missingPromptVariables, promptOriginMatches } from "../src/reusable-prompts/invocation"

describe("reusable prompt invocation routing", () => {
  const session = (key: string, visit: object) => ({ key, visit })
  const composer = (quotable = true) => ({
    quotable: vi.fn(() => quotable),
    insert: vi.fn(),
    focus: vi.fn(),
    send: vi.fn(),
  })

  it("inserts and focuses only when the same routing visit is still current", () => {
    const visit = {}
    const origin = capturePromptOrigin(session("session-a", visit))
    const currentComposer = composer()

    expect(insertPromptAtOrigin(origin, session("session-a", visit), currentComposer, "Draft text")).toBe(true)
    expect(currentComposer.insert).toHaveBeenCalledExactlyOnceWith("Draft text")
    expect(currentComposer.focus).toHaveBeenCalledOnce()
    expect(currentComposer.send).not.toHaveBeenCalled()
  })

  it("cancels when routing changes to another session", () => {
    const origin = capturePromptOrigin(session("session-a", {}))
    const currentComposer = composer()

    expect(insertPromptAtOrigin(origin, session("session-b", {}), currentComposer, "Draft text")).toBe(false)
    expect(currentComposer.insert).not.toHaveBeenCalled()
  })

  it("counts an inserted draft even when the focus handoff fails", () => {
    const current = session("session-a", {})
    const currentComposer = composer()
    currentComposer.focus.mockImplementation(() => { throw new Error("Focus unavailable") })
    expect(insertPromptAtOrigin(capturePromptOrigin(current), current, currentComposer, "Draft")).toBe(true)
    expect(currentComposer.insert).toHaveBeenCalledExactlyOnceWith("Draft")
    expect(currentComposer.send).not.toHaveBeenCalled()
  })

  it("cancels A-to-B-to-A when the return is a new visit", () => {
    const origin = capturePromptOrigin(session("session-a", {}))
    const currentComposer = composer()

    expect(insertPromptAtOrigin(origin, session("session-a", {}), currentComposer, "Draft text")).toBe(false)
    expect(currentComposer.insert).not.toHaveBeenCalled()
  })

  it("matches both the session identity and the exact routing visit", () => {
    const visit = {}
    const origin = capturePromptOrigin(session("session-a", visit))

    expect(promptOriginMatches(origin, session("session-a", visit))).toBe(true)
    expect(promptOriginMatches(origin, session("session-b", visit))).toBe(false)
    expect(promptOriginMatches(origin, session("session-a", {}))).toBe(false)
    expect(promptOriginMatches(origin, undefined)).toBe(false)
  })

  it("waits for the initial route to settle, then cancels on a later route change", () => {
    const visit = {}
    const origin = capturePromptOrigin(session("session-a", visit))!
    const onRouteChange = vi.fn()
    const dismiss = vi.fn()
    const monitor = createPromptRouteMonitor(origin, onRouteChange, dismiss)

    monitor.routeChanged(undefined)
    monitor.routeChanged(undefined)
    monitor.routeChanged(session("session-a", visit))
    expect(onRouteChange).not.toHaveBeenCalled()
    expect(dismiss).not.toHaveBeenCalled()

    monitor.routeChanged(session("session-a", {}))
    expect(onRouteChange).toHaveBeenCalledOnce()
    expect(dismiss).toHaveBeenCalledOnce()
    monitor.routeChanged(session("session-a", visit))
    expect(onRouteChange).toHaveBeenCalledOnce()
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it("does not treat an unavailable mounted screen as positive evidence of navigation", () => {
    const visit = {}
    const onRouteChange = vi.fn()
    const dismiss = vi.fn()
    const monitor = createPromptRouteMonitor(
      capturePromptOrigin(session("session-a", visit))!,
      onRouteChange,
      dismiss,
    )

    monitor.routeChanged(session("session-a", visit))
    monitor.routeChanged(undefined)
    expect(onRouteChange).not.toHaveBeenCalled()
    expect(dismiss).not.toHaveBeenCalled()
    expect(insertPromptAtOrigin(session("session-a", visit), undefined, composer(), "draft")).toBe(false)
  })

  it("dismisses once when the settled initial route no longer matches the origin", () => {
    const origin = capturePromptOrigin(session("session-a", {}))!
    const onRouteChange = vi.fn()
    const dismiss = vi.fn()
    const monitor = createPromptRouteMonitor(origin, onRouteChange, dismiss)

    monitor.routeChanged(session("session-a", {}))
    expect(onRouteChange).toHaveBeenCalledOnce()
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it("dismisses on a different active shell tab even while no session is mounted", () => {
    const origin = { ...session("session-a", {}), tab: "tab-a" }
    const dismiss = vi.fn()
    const monitor = createPromptRouteMonitor(origin, vi.fn(), dismiss)
    monitor.routeChanged(undefined, "tab-a")
    expect(dismiss).not.toHaveBeenCalled()
    monitor.routeChanged(undefined, "tab-b")
    expect(dismiss).toHaveBeenCalledOnce()
  })

  it("requires nonblank values for every unique template field", () => {
    expect(missingPromptVariables(["name", "details"], { name: "Ada", details: "line one\nline two" })).toEqual([])
    expect(missingPromptVariables(["name", "details"], { name: " \n ", details: "" })).toEqual(["name", "details"])
  })

  it("does not insert without a current normal composer", () => {
    const visit = {}
    const origin = capturePromptOrigin(session("session-a", visit))
    const shellComposer = composer(false)

    expect(insertPromptAtOrigin(origin, session("session-a", visit), shellComposer, "Draft text")).toBe(false)
    expect(shellComposer.insert).not.toHaveBeenCalled()
    expect(shellComposer.send).not.toHaveBeenCalled()
  })

  it("cancels when no session or origin exists", () => {
    const currentComposer = composer()

    expect(capturePromptOrigin(undefined)).toBeUndefined()
    expect(insertPromptAtOrigin(undefined, undefined, currentComposer, "Draft text")).toBe(false)
    expect(currentComposer.insert).not.toHaveBeenCalled()
    expect(insertPromptAtOrigin(capturePromptOrigin(session("session-a", {})), session("session-a", {}), undefined, "Draft text")).toBe(false)
  })
})
