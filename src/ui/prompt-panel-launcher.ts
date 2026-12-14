import type { MenuItem, Plugin } from "@opencode/plugin/gui"

type GuiContext = Parameters<Plugin.Setup>[0]
type PanelMenuItem = Extract<MenuItem, { menu: "session.panel" }>
type LauncherContext = {
  sessions: Pick<GuiContext["sessions"], "current">
  layout: Pick<GuiContext["layout"], "open" | "state">
}

export function promptPanelLauncher(ctx: LauncherContext, options: {
  id: string
  panelKey: string
  icon: PanelMenuItem["icon"]
  keybind: string
  title: () => string
  description?: () => string | undefined
}): PanelMenuItem {
  const description = options.description
  const item: PanelMenuItem = {
    id: options.id,
    menu: "session.panel",
    icon: options.icon,
    keybind: options.keybind,
    get title() { return options.title() },
    get opened() {
      const session = ctx.sessions.current()
      return Boolean(session && ctx.layout.state(options.panelKey, session) !== "closed")
    },
    run() {
      const session = ctx.sessions.current()
      if (session) ctx.layout.open(options.panelKey, session)
    },
  }
  if (description) Object.defineProperty(item, "description", { get: description, enumerable: true })
  return item
}
