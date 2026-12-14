import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { promptPanelLauncher } from "../src/ui/prompt-panel-launcher"

describe("prompt panel launchers", () => {
  it("tracks the active session, opens the existing tab, and stays an ordinary launcher", () => {
    type Context = Parameters<typeof promptPanelLauncher>[0]
    type Session = NonNullable<ReturnType<Context["sessions"]["current"]>>
    const a = { key: "a" } as Session
    const b = { key: "b" } as Session
    let session: Session | undefined
    let title = "Scheduled prompts"
    const state = vi.fn<Context["layout"]["state"]>((_, current) => current === a ? "active" : "closed")
    const open = vi.fn<Context["layout"]["open"]>()
    const item = promptPanelLauncher({ sessions: { current: () => session }, layout: { state, open } },
      { id: "scheduled-prompts-open-panel", panelKey: "toolkit:scheduled-prompts", icon: "clock", title: () => title })
    expect(item.menu).toBe("session.panel")
    expect(item).not.toHaveProperty("primary")
    item.run()
    expect(open).not.toHaveBeenCalled()
    expect(item.opened).toBe(false)
    session = a
    expect(item.opened).toBe(true)
    item.run()
    expect(open).toHaveBeenLastCalledWith("toolkit:scheduled-prompts", a)
    session = b
    expect(item.opened).toBe(false)
    item.run()
    expect(open).toHaveBeenLastCalledWith("toolkit:scheduled-prompts", b)
    title = "Prompts agendados"
    expect(item.title).toBe(title)
  })

  it.each(["scheduled-prompts", "reusable-prompts"])("registers the %s panel in the native launcher", (feature) => {
    const source = readFileSync(new URL(`../src/${feature}/ui/register.tsx`, import.meta.url), "utf8")
    expect(source).toContain("ctx.add(MenuItem, promptPanelLauncher(ctx, {")
    expect(source).toContain(`id: "${feature}-open-panel"`)
    expect(source).toContain("panelKey,")
  })
})
