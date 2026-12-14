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
      { id: "scheduled-prompts-open-panel", panelKey: "toolkit:scheduled-prompts", icon: "clock",
        keybind: "toolkit.scheduled-prompts-open", title: () => title })
    expect(item.menu).toBe("session.panel")
    expect(item.keybind).toBe("toolkit.scheduled-prompts-open")
    expect(item).not.toHaveProperty("primary")
    expect(item).not.toHaveProperty("description")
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

  it("exposes a live count as the launcher's secondary description", () => {
    type Context = Parameters<typeof promptPanelLauncher>[0]
    type Session = NonNullable<ReturnType<Context["sessions"]["current"]>>
    let description: string | undefined
    const item = promptPanelLauncher(
      { sessions: { current: () => undefined as Session | undefined }, layout: { state: () => "closed", open: vi.fn() } },
      {
        id: "reusable-prompts-open-panel",
        panelKey: "toolkit:reusable-prompts",
        icon: "file-document",
        keybind: "toolkit.reusable-prompts-open-panel",
        title: () => "Reusable prompts",
        description: () => description,
      },
    )

    expect(item.description).toBeUndefined()
    description = "0 prompts"
    expect(item.description).toBe("0 prompts")
    description = "1 prompt"
    expect(item.description).toBe("1 prompt")
  })

  it("links the displayed shortcuts to distinct side-panel commands, not the /prompt picker", () => {
    const scheduled = readFileSync(new URL("../src/scheduled-prompts/ui/register.tsx", import.meta.url), "utf8")
    const reusable = readFileSync(new URL("../src/reusable-prompts/ui/register.tsx", import.meta.url), "utf8")
    expect(scheduled).toContain('keybind: `${ctx.id}.scheduled-prompts-open`')
    expect(scheduled).toMatch(/id: "scheduled-prompts-open",[\s\S]*?bind: "ctrl\+alt\+a"/)
    expect(reusable).toContain('keybind: `${ctx.id}.reusable-prompts-open-panel`')
    expect(reusable).toMatch(/ctx\.add\(Command, \{[\s\S]*?id: "reusable-prompts-open-panel",[\s\S]*?bind: "ctrl\+alt\+u",[\s\S]*?run: launcher\.run/)
    expect(reusable).toMatch(/id: "reusable-prompts-open",[\s\S]*?slash: \{ name: "prompt" \}/)
  })

  it.each(["scheduled-prompts", "reusable-prompts"])("registers the %s panel in the native launcher", (feature) => {
    const source = readFileSync(new URL(`../src/${feature}/ui/register.tsx`, import.meta.url), "utf8")
    expect(source).toContain("promptPanelLauncher(ctx, {")
    expect(source).toContain("ctx.add(MenuItem,")
    expect(source).toMatch(/ctx\.add\(MenuItem,\s*\(\) => \{\s*const count = promptCount\.value\(\)/)
    expect(source).toContain(`id: "${feature}-open-panel"`)
    expect(source).toContain("panelKey,")
  })
})
