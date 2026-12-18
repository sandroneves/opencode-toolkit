import { readFileSync, readdirSync } from "node:fs"
import { createRequire } from "node:module"
import { runInNewContext } from "node:vm"
import { describe, expect, it } from "vitest"

const source = readFileSync(new URL("../gui/window-ui.js", import.meta.url), "utf8")
const nodeRequire = createRequire(import.meta.url)
const localeDirectory = new URL("../gui/locales/", import.meta.url)
const english = JSON.parse(readFileSync(new URL("../gui/locales/en.json", import.meta.url), "utf8"))

type UiNode = {
  type: string
  text?: string
  props?: Record<string, any>
  children?: UiNode[]
}

function makeUi() {
  const container = (type: string) => (props: Record<string, any>, children: UiNode[] = []) => ({
    type,
    props,
    children,
  })
  return {
    box: container("box"),
    col: container("col"),
    row: container("row"),
    frame: container("frame"),
    settingsList: container("settingsList"),
    settingsRow: (props: Record<string, any>, control?: UiNode) => ({
      type: "settingsRow",
      props,
      children: control ? [control] : [],
    }),
    text: (text: string | number, props: Record<string, any> = {}) => ({
      type: "text",
      text: String(text),
      props,
    }),
    icon: (name: string, props: Record<string, any> = {}) => ({
      type: "icon",
      text: name,
      props,
    }),
    button: (props: Record<string, any>) => ({ type: "button", props, children: [] }),
    pill: (props: Record<string, any>) => ({ type: "pill", props, children: [] }),
    loader: (props: Record<string, any> = {}) => ({ type: "loader", props, children: [] }),
    divider: (props: Record<string, any> = {}) => ({ type: "divider", props, children: [] }),
  }
}

function mockI18n() {
  return {
    T(key: string, args?: Record<string, unknown>) {
      let message = english[key] ?? key
      if (args?.count !== undefined) {
        const count = Number(args.count)
        message = english[`${key}.${count === 1 ? "one" : "other"}`] ?? message
      }
      for (const [name, value] of Object.entries(args ?? {})) {
        message = message.replaceAll(`{{${name}}}`, String(value))
      }
      return message
    },
    Number(value: number, format?: { style?: string; maxFraction?: number }) {
      return format?.style === "percent"
        ? `${Math.round(value * 100)}%`
        : new Intl.NumberFormat("en-US", {
          maximumFractionDigits: format?.maxFraction ?? 3,
        }).format(value)
    },
    Date(value: number) {
      return new Date(value).toISOString()
    },
  }
}

function createHarness(options: {
  rpc?: (...args: any[]) => Promise<any>
  serverAvailable?: boolean
} = {}) {
  const contributions: {
    panels: any[]
    commands: any[]
    menus: any[]
    settings: any[]
  } = { panels: [], commands: [], menus: [], settings: [] }
  const calls: any[][] = []
  const layoutCalls: any[][] = []
  const signal = {
    version: 0,
    Fire() {
      this.version += 1
    },
    Version() {
      return this.version
    },
  }
  const services: Record<string, any> = {
    Layout: {
      OpenPanel: (...args: any[]) => layoutCalls.push(["open-panel", ...args]),
      OpenSettings: (...args: any[]) => layoutCalls.push(["open-settings", ...args]),
    },
    I18n: mockI18n(),
  }
  if (options.serverAvailable !== false) {
    services.Server = {
      RpcAsync: async (...args: any[]) => {
        calls.push(args)
        if (options.rpc) return options.rpc(...args)
        if (args[0] === "provider-usage.usage") {
          return {
            ok: true,
            status: 200,
            json: {
              ok: true,
              accounts: [{
                id: "account-1",
                providerID: "openai",
                providerName: "OpenAI",
                label: "Work",
                active: true,
                ok: true,
                authStatus: "ok",
                primary: { remainingPercent: 42, label: "5-hour window" },
              }],
            },
          }
        }
        return {
          ok: true,
          status: 200,
          json: {
            scannedAt: 1_700_000_000_000,
            pluginCacheBytes: 12_345,
            categories: [{ id: "database", bytes: 23_456, fileCount: 12 }],
            roots: { data: "C:\\private\\opencode" },
            pluginKeys: [{ key: "C:\\private\\opencode\\cache", bytes: 1 }],
            errors: [{ path: "C:\\private\\opencode\\secret", message: "private" }],
          },
        }
      },
    }
  }
  const ui = makeUi()
  const plugin = {
    defineWindow(setup: (ctx: any) => void) {
      return { setup }
    },
  }
  const module = { exports: {} as any }
  runInNewContext(source, {
    module,
    exports: module.exports,
      require(id: string) {
        if (id === "@opencode/plugin") return plugin
        if (id === "@opencode/ui") return ui
        if (id === "./provider-storage-ui") {
          return (ctx: any) => {
            for (const panelId of ["provider-analytics", "storage-management"]) {
              ctx.AddPanel({ id: panelId, render: () => ({ type: "text" }) })
            }
          }
        }
        if (id === "./prompt-meeting-ui") {
          return {
            registerPromptMeetingUi(ctx: any) {
              for (const panelId of ["prompts", "saved-prompts", "meetings", "guided-import"]) {
                ctx.AddPanel({ id: panelId, render: () => ({ type: "text" }) })
              }
            },
          }
        }
        if (id === "./prompt-invocation-ui") {
          return { registerPromptInvocationUi() {} }
        }
        if (id === "./runtime/provider-usage/reset-events") {
          return nodeRequire("../gui/runtime/provider-usage/reset-events.js")
        }
        throw new Error(`Unexpected module: ${id}`)
      },
  })

  module.exports.setup({
    GetService(name: string) {
      const service = services[name]
      if (!service) throw new Error(`No service: ${name}`)
      return service
    },
    CreateSignal: () => signal,
    AddPanel: (spec: any) => contributions.panels.push(spec),
    AddCommand: (spec: any) => contributions.commands.push(spec),
    AddMenuItem: (spec: any) => contributions.menus.push(spec),
    AddSettingsPage: (spec: any) => contributions.settings.push(spec),
    AddComposerPill: () => undefined,
    AddSlot: () => undefined,
    AddPopover: () => undefined,
  })

  const view = {
    Memo: (_key: string, _version: unknown, build: () => UiNode) => build(),
    Handler: (handler: (event?: unknown) => unknown) => handler,
  }
  return { contributions, calls, layoutCalls, view, ui, services }
}

function findNode(node: any, predicate: (candidate: any) => boolean): any {
  if (!node) return undefined
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findNode(child, predicate)
      if (found) return found
    }
    return undefined
  }
  if (predicate(node)) return node
  return findNode(node.children, predicate)
}

function flattenText(node: any): string {
  if (!node) return ""
  if (Array.isArray(node)) return node.map(flattenText).join(" ")
  const ownText = node.type === "text"
    ? node.text
    : node.type === "button" || node.type === "pill"
      ? `${node.props?.text ?? ""} ${node.props?.help ?? ""}`
      : ""
  return `${ownText} ${flattenText(node.children)}`
}

async function pressRefresh(harness: ReturnType<typeof createHarness>, panelId: string) {
  const panel = harness.contributions.panels.find((item) => item.id === panelId)
  const tree = panel.render(harness.view, { width: 360, height: 640 })
  const button = findNode(tree, (node) => node.type === "button" && node.props?.text === "Refresh")
  expect(button).toBeDefined()
  await button.props.onPress()
  return panel.render(harness.view, { width: 360, height: 640 })
}

describe("native GUI surfaces", () => {
  it("registers native panels, commands, settings and host session-panel actions", () => {
    const harness = createHarness()

    expect(harness.contributions.panels.map((panel) => panel.id).sort()).toEqual([
      "guided-import",
      "meetings",
      "overview",
      "prompts",
      "provider-analytics",
      "provider-usage",
      "saved-prompts",
      "storage",
      "storage-management",
    ])
    expect(harness.contributions.commands.map((command) => command.id)).toContain("open-overview")
    expect(harness.contributions.commands.map((command) => command.id)).toContain("open-provider-usage")
    expect(harness.contributions.commands.find((command) => command.id === "open-provider-usage")?.bind)
      .toBe("ctrl+alt+q")
    expect(harness.contributions.settings.map((page) => page.id)).toEqual(["toolkit"])
    expect(harness.contributions.menus.map(({ id, order }) => [id, order])).toEqual([
      ["open-toolkit", 10],
      ["open-provider-usage", 20],
      ["open-storage", 30],
      ["open-scheduled-prompts", 40],
      ["open-saved-prompts-manager", 50],
    ])

    harness.contributions.menus[1].run("session-1")
    expect(harness.layoutCalls).toContainEqual([
      "open-panel",
      "provider-usage",
      { sessionId: "session-1" },
    ])
  })

  it("targets both summary RPCs at the local server and renders only aggregate storage data", async () => {
    const harness = createHarness()
    const providers = await pressRefresh(harness, "provider-usage")
    const storage = await pressRefresh(harness, "storage")

    expect(harness.calls[0]).toEqual([
      "provider-usage.usage",
      "read",
      { fresh: true },
      { server: "local" },
    ])
    expect(harness.calls.find((call) => call[0] === "storage.inventory")).toEqual([
      "storage.inventory",
      "scan",
      { fresh: true },
      { server: "local" },
    ])
    expect(flattenText(providers)).toContain("OpenAI")
    expect(flattenText(providers)).toContain("1 connected account")
    expect(flattenText(providers)).toContain("42% remaining")
    expect(flattenText(storage)).toContain("Sessions database")
    expect(flattenText(storage)).toContain("23 KB")
    expect(flattenText(storage)).not.toContain("C:\\private\\opencode")
    expect(flattenText(storage)).not.toContain("secret")
    expect(JSON.stringify(harness.calls)).not.toMatch(/[A-Z]:\\\\/)
  })

  it("shows a server-write denial and preserves a retry action", async () => {
    const harness = createHarness({
      rpc: async () => {
        throw new Error("server-write capability denied")
      },
    })

    const tree = await pressRefresh(harness, "provider-usage")
    expect(flattenText(tree)).toContain("server-write capability")
    expect(findNode(tree, (node) => node.type === "text" && node.props?.role === "alert")).toBeDefined()
    expect(findNode(tree, (node) => node.type === "button" && node.props?.text === "Refresh")).toBeDefined()
  })

  it("shows a server error and a visible local-server-unavailable state", async () => {
    const failed = createHarness({
      rpc: async () => ({ ok: false, status: 500, error: "internal failure" }),
    })
    const failedTree = await pressRefresh(failed, "storage")
    expect(flattenText(failedTree)).toContain("Could not load data from the local OpenCode server")

    const missing = createHarness({ serverAvailable: false })
    const missingTree = await pressRefresh(missing, "provider-usage")
    expect(flattenText(missingTree)).toContain("The local OpenCode server is not available")
  })

  it("delegates guided import to the app-local prompt module", () => {
    expect(source).not.toMatch(/GetService\(["']Process["']\)|\.Spawn\(|RunAsync\(|ReadFileAsync\(|WriteFileAsync\(/)
    expect(source).toContain("registerPromptMeetingUi(ctx)")
    expect(source).not.toContain("placeholderPanel")
  })

  it("ships complete localized labels for every existing Toolkit locale", () => {
    const expectedKeys = Object.keys(english).sort()
    const localeFiles = readdirSync(localeDirectory).filter((name) => name.endsWith(".json"))

    expect(localeFiles.sort()).toEqual([
      "de.json",
      "en.json",
      "es.json",
      "fr.json",
      "it.json",
      "pt-BR.json",
      "pt-PT.json",
      "zh-Hans.json",
      "zh-Hant.json",
    ])
    for (const file of localeFiles) {
      const catalog = JSON.parse(readFileSync(new URL(file, localeDirectory), "utf8"))
      expect(Object.keys(catalog).sort(), file).toEqual(expectedKeys)
    }
  })
})
