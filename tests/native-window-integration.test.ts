import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { runInNewContext } from "node:vm"
import { describe, expect, it } from "vitest"

const source = readFileSync(new URL("../gui/window-ui.js", import.meta.url), "utf8")
const nodeRequire = createRequire(import.meta.url)

describe("native window integration", () => {
  it("registers provider, storage, prompt/meeting and prompt-invocation modules with the native window context", () => {
    const registrations: string[] = []
    const panels: string[] = []
    const module = { exports: {} as any }
    const plugin = {
      defineWindow(setup: (ctx: any) => void) {
        return { setup }
      },
    }
    const ui = {
      col: () => ({ type: "col", children: [] }),
      text: () => ({ type: "text" }),
      button: () => ({ type: "button" }),
      icon: () => ({ type: "icon" }),
      pill: () => ({ type: "pill" }),
      frame: () => ({ type: "frame" }),
      row: () => ({ type: "row" }),
      settingsList: () => ({ type: "settings-list" }),
      settingsRow: () => ({ type: "settings-row" }),
    }
    const promptMeetingUi = {
      registerPromptMeetingUi(ctx: unknown) {
        registrations.push("prompt-meeting")
        expect(ctx).toBeDefined()
        panels.push("prompts", "saved-prompts", "meetings", "guided-import")
      },
    }
    const promptInvocationUi = {
      registerPromptInvocationUi(ctx: unknown) {
        registrations.push("prompt-invocation")
        expect(ctx).toBe(context)
      },
    }
    const providerStorageUi = (ctx: unknown) => {
      registrations.push("provider-storage")
      expect(ctx).toBeDefined()
      panels.push("provider-analytics", "storage-management")
    }

    runInNewContext(source, {
      module,
      exports: module.exports,
      require(id: string) {
        if (id === "@opencode/plugin") return plugin
        if (id === "@opencode/ui") return ui
        if (id === "./prompt-meeting-ui") return promptMeetingUi
        if (id === "./prompt-invocation-ui") return promptInvocationUi
        if (id === "./provider-storage-ui") return providerStorageUi
        if (id === "./runtime/provider-usage/reset-events") {
          return nodeRequire("../gui/runtime/provider-usage/reset-events.js")
        }
        throw new Error(`Unexpected module: ${id}`)
      },
    })

    const context = {
      GetService(name: string) {
        if (name === "I18n") return { T: (key: string) => key, Number: String }
        if (name === "Layout") return {}
        if (name === "Server") return { RpcAsync: async () => ({ ok: true, json: {} }) }
        throw new Error(`Unexpected service: ${name}`)
      },
      CreateSignal: () => ({ Fire() {}, Version: () => 0 }),
      AddPanel: () => undefined,
      AddCommand: () => undefined,
      AddMenuItem: () => undefined,
      AddSettingsPage: () => undefined,
      AddComposerPill: () => undefined,
      AddSlot: () => undefined,
      AddPopover: () => undefined,
    }
    module.exports.setup(context)

    expect(registrations).toEqual(["provider-storage", "prompt-meeting", "prompt-invocation"])
    expect(panels).toEqual([
      "provider-analytics",
      "storage-management",
      "prompts",
      "saved-prompts",
      "meetings",
      "guided-import",
    ])
  })
})
