import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it, vi } from "vitest"
import { promptVariables, renderPrompt } from "../src/reusable-prompts/core"

const source = readFileSync(new URL("../gui/prompt-invocation-ui.js", import.meta.url), "utf8")

type UiNode = {
  type: string
  text?: string
  props?: Record<string, any>
  children?: UiNode[]
}

function signal() {
  const listeners: ((...args: any[]) => void)[] = []
  let version = 0
  return {
    Connect(listener: (...args: any[]) => void) {
      listeners.push(listener)
      return { Disconnect() {} }
    },
    Fire(...args: any[]) {
      version += 1
      for (const listener of listeners) listener(...args)
    },
    Version: () => version,
  }
}

function makeUi() {
  const container = (type: string) =>
    (props: Record<string, any>, children: UiNode[] = []) => ({ type, props, children })
  return {
    col: container("col"),
    row: container("row"),
    frame: container("frame"),
    text: (value: string | number, props: Record<string, any> = {}) => ({
      type: "text",
      text: String(value),
      props,
    }),
    button: (props: Record<string, any>) => ({ type: "button", props, children: [] }),
    field: (props: Record<string, any>) => ({ type: "field", props, children: [] }),
    loader: (props: Record<string, any> = {}) => ({ type: "loader", props, children: [] }),
  }
}

function createEditor(initial = "") {
  let value = initial
  const changed = signal()
  return {
    Text: () => value,
    SetText(next: string) {
      value = next
      changed.Fire(next)
    },
    Changed: changed,
  }
}

function createHarness(options: {
  prompts?: any[]
  list?: () => Promise<any>
  activeComposer?: boolean
  insertThrows?: boolean
  route?: { id: string; serverId: string } | undefined
} = {}) {
  const commands: any[] = []
  const dialogs: any[] = []
  const serviceReads: string[] = []
  const contractUses: string[] = []
  const calls: any[] = []
  const notifications: any[] = []
  const routedChanged = signal()
  const localDataChanged = signal()
  const api = {
    list: vi.fn(options.list ?? (async () => ({ ok: true, prompts: options.prompts ?? [] }))),
    recordUse: vi.fn(async (input: any) => {
      calls.push(["recordUse", input])
      return { ok: true }
    }),
  }
  let routed = Object.hasOwn(options, "route")
    ? options.route
    : { id: "session-1", serverId: "local" }
  let openDialog: string | undefined
  const dialogService = {
    Open: vi.fn((id: string) => { openDialog = id }),
    Close: vi.fn(() => { openDialog = undefined }),
    IsOpen: vi.fn((id: string) => openDialog === id),
  }
  const composer = {
    Active: vi.fn(() => options.activeComposer !== false),
    InsertText: vi.fn((text: string) => {
      calls.push(["insert", text])
      if (options.insertThrows) throw new Error("native insertion failed")
    }),
    Focus: vi.fn(),
  }
  const i18nCopy: Record<string, string> = {
    "prompt.saved.title": "Saved prompts",
    "prompt.saved.description": "Manage locally saved prompts.",
    "prompt.search": "Search by title or prompt",
    "prompt.tag": "Tag filter",
    "prompt.allTags": "All tags",
    "prompt.retry": "Try again",
    "prompt.usage": "Usage history",
    "prompt.noUse": "No usage recorded.",
  }
  const i18n = {
    Has: (key: string) => Object.hasOwn(i18nCopy, key),
    T: (key: string) => i18nCopy[key] ?? key,
    Date: (value: number) => new Date(value).toISOString(),
  }
  const localDataLive = {
    State: () => "active",
    Get: () => ({ prompts: api }),
    Changed: localDataChanged,
  }
  const services: Record<string, any> = {
    I18n: i18n,
    Contracts: {
      Use(id: string) {
        contractUses.push(id)
        if (id !== "opencode-toolkit.local-data") throw new Error(`Unknown contract: ${id}`)
        return localDataLive
      },
    },
    Sessions: {
      Routed: () => routed,
      RoutedChanged: routedChanged,
    },
    Composer: composer,
    Dialog: dialogService,
    Toast: {
      Show: vi.fn((spec: any) => notifications.push(spec)),
    },
  }
  const ui = makeUi()
  const module = { exports: {} as any }
  runInNewContext(source, {
    module,
    exports: module.exports,
    require(id: string) {
      if (id === "@opencode/ui") return ui
      throw new Error(`Unexpected module: ${id}`)
    },
  })
  module.exports.registerPromptInvocationUi({
    ui,
    CreateSignal: signal,
    CreateEditor: (initialText: string) => createEditor(initialText),
    GetService(name: string) {
      serviceReads.push(name)
      const result = services[name]
      if (!result) throw new Error(`No service: ${name}`)
      return result
    },
    AddCommand(spec: any) { commands.push(spec) },
    AddDialog(spec: any) { dialogs.push(spec) },
  })
  const view = {
    Memo: (_key: string, _version: unknown, build: () => UiNode) => build(),
    Handler: (handler: (...args: any[]) => unknown) => handler,
  }
  return {
    commands,
    dialogs,
    view,
    ui,
    serviceReads,
    contractUses,
    calls,
    notifications,
    api,
    composer,
    dialogService,
    get openDialog() { return openDialog },
    routeTo(next: { id: string; serverId: string } | undefined) {
      routed = next
      routedChanged.Fire(next)
    },
  }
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

function findNodes(node: any, predicate: (candidate: any) => boolean): any[] {
  if (!node) return []
  if (Array.isArray(node)) return node.flatMap((child) => findNodes(child, predicate))
  return [
    ...(predicate(node) ? [node] : []),
    ...findNodes(node.children, predicate),
  ]
}

function flattenText(node: any): string {
  if (!node) return ""
  if (Array.isArray(node)) return node.map(flattenText).join(" ")
  return `${node.type === "text" ? node.text : node.props?.text || ""} ${flattenText(node.children)}`
}

function dialog(harness: ReturnType<typeof createHarness>, id: string) {
  return harness.dialogs.find((item) => item.id === id)
}

function command(harness: ReturnType<typeof createHarness>) {
  return harness.commands.find((item) => item.slash?.name === "prompt")
}

function render(harness: ReturnType<typeof createHarness>, id: string) {
  return dialog(harness, id).render(harness.view, {})
}

async function press(tree: any, label: string) {
  const control = findNode(tree, (node) => node.type === "button" && node.props?.text === label)
  expect(control, `button ${label}`).toBeDefined()
  await control.props.onPress()
}

async function settle() {
  await Promise.resolve()
  await Promise.resolve()
}

describe("native Saved Prompts invocation", () => {
  it("registers a native /prompt command and host dialogs against the app-local contract only", () => {
    const harness = createHarness()
    const picker = dialog(harness, "saved-prompt-picker")
    const variables = dialog(harness, "saved-prompt-variables")

    expect(command(harness)).toMatchObject({
      id: "saved-prompt-invocation",
      slash: { name: "prompt" },
      requiresSession: true,
    })
    expect(picker).toMatchObject({ title: "Saved prompts", size: "large" })
    expect(variables).toMatchObject({ title: "Fill in prompt variables", size: "large" })
    expect(harness.contractUses).toEqual(["opencode-toolkit.local-data"])
    expect(harness.serviceReads).not.toContain("Server")
    expect(source).not.toMatch(/Server\.RpcAsync|RpcAsync\(|@opencode\/plugin\/gui|solid-js/)
  })

  it("shows loading, recovers from a local list error, and retries", async () => {
    let attempt = 0
    const harness = createHarness({
      list: async () => {
        attempt += 1
        if (attempt === 1) throw new Error("PRIVATE PROMPT BODY")
        return { ok: true, prompts: [{ id: "p1", title: "Local prompt", body: "Body", tags: [] }] }
      },
    })
    command(harness).run()
    expect(flattenText(render(harness, "saved-prompt-picker"))).toContain("Loading saved prompts…")
    await settle()

    let tree = render(harness, "saved-prompt-picker")
    expect(flattenText(tree)).toContain("Could not load saved prompts. Try again.")
    expect(flattenText(tree)).not.toContain("PRIVATE PROMPT BODY")
    await press(tree, "Try again")
    await settle()
    tree = render(harness, "saved-prompt-picker")
    expect(flattenText(tree)).toContain("Local prompt")
    expect(flattenText(tree)).not.toContain("PRIVATE PROMPT BODY")
  })

  it("searches title and body and applies pressed-state tag filters", async () => {
    const harness = createHarness({
      prompts: [
        { id: "docs-a", title: "Review README", body: "Check exported APIs", tags: ["docs"], useHistory: [] },
        { id: "security", title: "Audit security", body: "Check token handling", tags: ["security"], useHistory: [] },
        { id: "docs-b", title: "Write release note", body: "Summarize changed files", tags: ["docs"], useHistory: [] },
      ],
    })
    command(harness).run()
    await settle()
    let tree = render(harness, "saved-prompt-picker")

    const search = findNode(tree, (node) => node.type === "field" && node.props?.label === "Search by title or prompt")
    expect(search).toBeDefined()
    expect(search.props.icon).toBe("search")
    expect(search.props.focusDown).toBe("saved-prompt-results")
    search.props.editor.SetText("token handling")
    tree = render(harness, "saved-prompt-picker")
    expect(flattenText(tree)).toContain("Audit security")
    expect(flattenText(tree)).not.toContain("Review README")
    expect(flattenText(tree)).not.toContain("Write release note")

    search.props.editor.SetText("")
    tree = render(harness, "saved-prompt-picker")
    const docs = findNode(tree, (node) => node.type === "button" && node.props?.text === "docs")
    expect(docs.props.pressed).toBe(false)
    await docs.props.onPress()
    tree = render(harness, "saved-prompt-picker")
    expect(flattenText(tree)).toContain("Review README")
    expect(flattenText(tree)).toContain("Write release note")
    expect(flattenText(tree)).not.toContain("Audit security")
    expect(findNode(tree, (node) => node.type === "button" && node.props?.text === "docs")?.props.pressed)
      .toBe(true)
  })

  it("shows the distinct empty-library and no-match states", async () => {
    const empty = createHarness()
    command(empty).run()
    await settle()
    expect(flattenText(render(empty, "saved-prompt-picker")))
      .toContain("No saved prompts yet. Add one in the Saved Prompts panel.")

    const filtered = createHarness({
      prompts: [{ id: "one", title: "Planning", body: "Write a short plan", tags: ["work"] }],
    })
    command(filtered).run()
    await settle()
    let tree = render(filtered, "saved-prompt-picker")
    const search = findNode(tree, (node) => node.type === "field")
    search.props.editor.SetText("no such prompt")
    tree = render(filtered, "saved-prompt-picker")
    expect(flattenText(tree)).toContain("No saved prompts match these filters.")
  })

  it("cancels the native picker without inserting or recording usage", async () => {
    const harness = createHarness({
      prompts: [{ id: "plain", title: "Plain", body: "Draft only", tags: [], useHistory: [] }],
    })
    command(harness).run()
    await settle()

    await press(render(harness, "saved-prompt-picker"), "Cancel")
    expect(harness.openDialog).toBeUndefined()
    expect(harness.composer.InsertText).not.toHaveBeenCalled()
    expect(harness.api.recordUse).not.toHaveBeenCalled()
  })

  it("uses the shared variable rules, preserves escapes and records use only after insertion", async () => {
    const prompt = {
      id: "templated",
      title: "Greeting",
      body: "Hello {{name}} / {{name}}. Literal \\{{example}}. Echo {{name}}.",
      tags: ["greeting"],
      useHistory: [],
    }
    const events: string[] = []
    const harness = createHarness({ prompts: [prompt] })
    harness.composer.InsertText.mockImplementation((text: string) => {
      events.push("insert")
      harness.calls.push(["insert", text])
    })
    harness.api.recordUse.mockImplementation(async (input: any) => {
      events.push("recordUse")
      harness.calls.push(["recordUse", input])
      return { ok: true }
    })
    command(harness).run()
    await settle()
    await press(render(harness, "saved-prompt-picker"), "Insert prompt")
    expect(harness.openDialog).toBe("saved-prompt-variables")

    const variableTree = render(harness, "saved-prompt-variables")
    const field = findNode(variableTree, (node) => node.type === "field" && node.props?.label.includes("{{name}}"))
    expect(field).toBeDefined()
    expect(promptVariables(prompt.body)).toEqual(["name"])

    await press(variableTree, "Insert into chat")
    expect(flattenText(render(harness, "saved-prompt-variables")))
      .toContain("Enter a nonblank value for each required field.")
    expect(harness.composer.InsertText).not.toHaveBeenCalled()
    expect(harness.api.recordUse).not.toHaveBeenCalled()

    const value = "Ada\n{{name}}"
    field.props.editor.SetText(value)
    await press(render(harness, "saved-prompt-variables"), "Insert into chat")
    await settle()
    expect(harness.composer.InsertText).toHaveBeenCalledExactlyOnceWith(renderPrompt(prompt.body, { name: value }))
    expect(harness.calls.map(([method]) => method)).toEqual(["insert", "recordUse"])
    expect(events).toEqual(["insert", "recordUse"])
    expect(harness.api.recordUse).toHaveBeenCalledExactlyOnceWith({ id: "templated" })
    expect(harness.composer.Focus).toHaveBeenCalledOnce()
    expect(harness.openDialog).toBeUndefined()
  })

  it("cancels on route changes, including a return to the same session, without inserting or recording", async () => {
    const prompt = {
      id: "templated",
      title: "Greeting",
      body: "Hello {{name}}",
      tags: [],
      useHistory: [],
    }
    const harness = createHarness({ prompts: [prompt] })
    command(harness).run()
    await settle()
    await press(render(harness, "saved-prompt-picker"), "Insert prompt")
    expect(harness.openDialog).toBe("saved-prompt-variables")
    const staleTree = render(harness, "saved-prompt-variables")

    harness.routeTo({ id: "session-2", serverId: "local" })
    expect(harness.openDialog).toBeUndefined()
    harness.routeTo({ id: "session-1", serverId: "local" })
    await press(staleTree, "Insert into chat")
    expect(harness.composer.InsertText).not.toHaveBeenCalled()
    expect(harness.api.recordUse).not.toHaveBeenCalled()
    expect(harness.notifications.map((item) => item.title))
      .toContain("The chat changed. The prompt was not inserted.")
  })

  it("fails visibly without a native composer or when native insertion throws, without recording use", async () => {
    const prompt = { id: "plain", title: "Plain", body: "Draft only", tags: [], useHistory: [] }
    const noComposer = createHarness({ prompts: [prompt], activeComposer: false })
    command(noComposer).run()
    await settle()
    await press(render(noComposer, "saved-prompt-picker"), "Insert prompt")
    expect(noComposer.composer.InsertText).not.toHaveBeenCalled()
    expect(noComposer.api.recordUse).not.toHaveBeenCalled()
    expect(noComposer.notifications.map((item) => item.title))
      .toContain("The chat composer is unavailable. The prompt was not inserted.")

    const insertionFails = createHarness({ prompts: [prompt], insertThrows: true })
    command(insertionFails).run()
    await settle()
    await press(render(insertionFails, "saved-prompt-picker"), "Insert prompt")
    expect(insertionFails.api.recordUse).not.toHaveBeenCalled()
    expect(insertionFails.notifications.map((item) => item.title))
      .toContain("Could not insert the prompt. Nothing was added to the chat.")
  })

  it("does not record use when no routed session exists", async () => {
    const harness = createHarness({ route: undefined, prompts: [] })
    command(harness).run()
    expect(harness.openDialog).toBeUndefined()
    expect(harness.api.list).not.toHaveBeenCalled()
    expect(harness.api.recordUse).not.toHaveBeenCalled()
    expect(harness.notifications.map((item) => item.title))
      .toContain("Open a chat before using a saved prompt.")
  })
})
