import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it, vi } from "vitest"

const source = readFileSync(new URL("../gui/prompt-meeting-ui.js", import.meta.url), "utf8")
const localeIDs = ["en", "pt-BR", "pt-PT", "es", "it", "fr", "de", "zh-Hans", "zh-Hant"]
const supplementalPromptCopyKeys = [
  "prompt.scheduled.new",
  "prompt.scheduled.edit",
  "prompt.scheduled.noTasks",
  "prompt.scheduled.noMatches",
  "prompt.saved.empty",
  "prompt.saved.noMatches",
  "prompt.saved.choose",
  "prompt.saved.legacy",
  "prompt.variables.required",
  "prompt.variables.title",
  "prompt.summary.filtered",
  "prompt.saved.showBody",
  "prompt.saved.hideBody",
  "prompt.saved.unavailable",
  "prompt.saved.unavailableOption",
  "prompt.saved.repair",
  "history.queued",
  "history.completed",
  "history.failed",
  "history.paused",
  "history.skipped",
  "history.unknownStatus",
  "history.destination",
  "history.prompt",
  "history.revision",
  "reason.already-running",
  "reason.accepted-by-session",
  "reason.session-became-idle",
  "reason.activity-unverifiable",
  "reason.session-not-idle",
  "reason.session-unavailable",
  "reason.execution-error",
  "reason.missed-while-offline",
  "reason.quota-exhausted",
  "reason.prompt-ref-missing",
  "reason.prompt-variable-missing",
  "reason.session-completed",
  "reason.unknown",
  "prompt.variables.invalid",
]
const catalogs = Object.fromEntries(localeIDs.map((locale) => [
  locale,
  JSON.parse(readFileSync(new URL(`../gui/locales/${locale}.json`, import.meta.url), "utf8")),
])) as Record<string, Record<string, string>>

function catalogFor(locale: string) {
  if (catalogs[locale]) return catalogs[locale]
  if (/^zh-(?:tw|hant)/i.test(locale)) return catalogs["zh-Hant"]
  const language = locale.split(/[-_]/)[0].toLowerCase()
  return catalogs[localeIDs.find((id) => id.toLowerCase() === language) || "en"]
}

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
    col: container("col"),
    row: container("row"),
    frame: container("frame"),
    divider: (props: Record<string, any> = {}) => ({ type: "divider", props, children: [] }),
    text: (value: string | number, props: Record<string, any> = {}) => ({
      type: "text",
      text: String(value),
      props,
    }),
    button: (props: Record<string, any>) => ({ type: "button", props, children: [] }),
    field: (props: Record<string, any>) => ({ type: "field", props, children: [] }),
    select: (props: Record<string, any>) => ({ type: "select", props, children: [] }),
    checkbox: (props: Record<string, any>) => ({ type: "checkbox", props, children: [] }),
    loader: (props: Record<string, any> = {}) => ({ type: "loader", props, children: [] }),
    pill: (props: Record<string, any>) => ({ type: "pill", props, children: [] }),
  }
}

function signal() {
  let version = 0
  const listeners: ((...args: any[]) => void)[] = []
  return {
    Fire(...args: any[]) {
      version += 1
      for (const listener of listeners) listener(...args)
    },
    Version() {
      return version
    },
    Connect(listener: (...args: any[]) => void) {
      listeners.push(listener)
      return { Disconnect() {} }
    },
  }
}

function createEditor(initial = "") {
  let value = initial
  let version = 0
  const changed = signal()
  return {
    Text: () => value,
    SetText(next: string) {
      value = next
      version += 1
      changed.Fire(next)
    },
    Version: () => version,
    Focus() {},
    Blur() {},
    SelectAll() {},
    Focused: () => false,
    Selection: () => ({ start: 0, stop: 0 }),
    SetSelection() {},
    Insert() {},
    Undo() {},
    Redo() {},
    Changed: changed,
  }
}

function live(initial: unknown, state = "active") {
  let current = initial
  let currentState = state
  const changed = signal()
  return {
    State: () => currentState,
    Get: () => current,
    Generation: () => 0,
    Changed: changed,
    set(value: unknown, nextState = "active") {
      current = value
      currentState = nextState
      changed.Fire(nextState)
    },
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function createHarness(options: {
  scheduled?: Record<string, any>
  localData?: Record<string, any>
  scheduledState?: string
  localDataState?: string
  confirm?: boolean | (() => boolean | Promise<boolean>)
  storeValue?: any
  locale?: string
  pendingRecovery?: { sourceMatches: boolean }
} = {}) {
  const panels: any[] = []
  const uses: string[] = []
  const serviceReads: string[] = []
  const rpcCalls: any[][] = []
  const confirmCalls: any[] = []
  const appCalls: { prompts: any[]; meetings: any[]; import: any[] } = {
    prompts: [],
    meetings: [],
    import: [],
  }
  const editors: ReturnType<typeof createEditor>[] = []
  const scheduledLive = live(options.scheduled ?? {
    list: async () => [],
    sessions: async () => [{ id: "session-1", title: "Session one", serverID: "local" }],
    savedPrompts: async () => [],
    add: async (input: any) => { appCalls.prompts.push(["scheduled-add", input]); return input },
    update: async (input: any) => { appCalls.prompts.push(["scheduled-update", input]); return input },
    pause: async (input: any) => { appCalls.prompts.push(["pause", input]) },
    remove: async (input: any) => { appCalls.prompts.push(["remove", input]) },
    runNow: async (input: any) => { appCalls.prompts.push(["runNow", input]); return { status: "queued" } },
    convertLegacy: async (input: any) => { appCalls.prompts.push(["convertLegacy", input]); return input },
  }, options.scheduledState)
  const prompts = options.localData?.prompts ?? {
    list: async () => ({ prompts: [] }),
    create: async (draft: any) => { appCalls.prompts.push(["create", draft]); return { id: "prompt-1", ...draft } },
    update: async (input: any) => { appCalls.prompts.push(["update", input]); return input },
    recordUse: async (input: any) => { appCalls.prompts.push(["recordUse", input]); return input },
    delete: async (input: any) => { appCalls.prompts.push(["delete", input]) },
  }
  const meetings = {
    listProjects: async () => ({ projects: [] }),
    getProject: async ({ projectKey }: any) => ({ key: projectKey, title: projectKey, client: "", context: "" }),
    saveProject: async (input: any) => { appCalls.meetings.push(["saveProject", input]); return { ok: true } },
    listMeetings: async () => ({ meetings: [] }),
    getMeeting: async ({ meetingId }: any) => ({ id: meetingId, title: "Local meeting", notes: "PRIVATE MEETING NOTES" }),
    saveMeeting: async (input: any) => { appCalls.meetings.push(["saveMeeting", input]); return { ok: true } },
    readDaily: async (input: any) => {
      appCalls.meetings.push(["readDaily", input])
      return { markdown: "" }
    },
    appendDaily: async (input: any) => {
      appCalls.meetings.push(["appendDaily", input])
      return { status: "appended" }
    },
    ...options.localData?.meetings,
  }
  const importer = options.localData?.import ?? {
    preview: async (input: any) => {
      appCalls.import.push(["preview", input])
      return {
        counts: {
          prompts: 2,
          meetingFiles: 3,
          meetingDirectories: 1,
          bytes: 512,
          ignoredPromptFiles: 0,
          databaseRows: 3,
        },
        sources: {
          integratedState: {
            scheduledTasks: { status: "present", count: 4 },
            meetingSettings: { status: "present" },
            providerUsage: { status: "present", count: 5 },
          },
        },
        privateValue: "DO-NOT-RENDER",
        sourcePath: input.sourcePath,
        ...(options.pendingRecovery ? { pendingRecovery: options.pendingRecovery } : {}),
      }
    },
    backup: async (input: any) => {
      appCalls.import.push(["backup", input])
      return { ok: true }
    },
    verify: async (input: any) => {
      appCalls.import.push(["verify", input])
      return { valid: true, backupPath: input.backupPath }
    },
    import: async (input: any) => {
      appCalls.import.push(["import", input])
      return {
        counts: {
          prompts: 2,
          meetingFiles: 3,
          meetingDirectories: 1,
          bytes: 512,
          databaseRows: 3,
          copied: 3,
          identical: 0,
        },
        sources: {
          integratedState: {
            scheduledTasks: { status: "present", count: 4 },
            meetingSettings: { status: "present" },
            providerUsage: { status: "present", count: 5 },
          },
        },
        internalData: "DO-NOT-RENDER",
      }
    },
  }
  const localDataLive = live({ prompts, meetings, import: importer }, options.localDataState)
  const storeValue = options.storeValue ?? {
    value: { settings: { audioHelperPath: "", sttHelperPath: "", sttModel: "", retentionDays: 7, promptRefs: {}, armed: false } },
    Get() { return this.value },
    Set(value: any) { this.value = value },
    Changed: signal(),
  }
  const scheduledRunEventsValue = {
    value: { sequence: 0 },
    Get() { return this.value },
    Set(value: any) {
      this.value = value
      this.Changed.Fire(value)
    },
    Changed: signal(),
  }
  const locale = options.locale ?? "en"
  const catalog = catalogFor(locale)
  const services: Record<string, any> = {
    I18n: {
      T: (key: string, args?: Record<string, unknown>) => {
        let message = catalog[key] ?? catalogs.en[key] ?? key
        for (const [name, value] of Object.entries(args ?? {})) {
          message = message.replaceAll(`{{${name}}}`, String(value))
        }
        return message
      },
      Locale: () => ({ id: locale, tag: locale, name: locale, direction: "ltr" }),
      Date: (value: number) => new Date(value).toISOString(),
      Number: (value: number) => String(value),
    },
    Contracts: {
      Use(id: string) {
        uses.push(id)
        if (id === "opencode-toolkit.scheduled-prompts") return scheduledLive
        if (id === "opencode-toolkit.local-data") return localDataLive
        throw new Error(`Unknown contract: ${id}`)
      },
    },
    Servers: {
      List: () => [{ key: "local", name: "Local OpenCode", isLocal: true, current: true }],
      Current: () => "local",
    },
    Store: {
      Value: () => storeValue,
      Memory: () => scheduledRunEventsValue,
    },
    Dialog: {
      ConfirmAsync: vi.fn(async (input: any) => {
        confirmCalls.push(input)
        return typeof options.confirm === "function"
          ? options.confirm()
          : options.confirm ?? true
      }),
    },
    Server: {
      RpcAsync: async (...args: any[]) => {
        rpcCalls.push(args)
        return { ok: true, json: {} }
      },
    },
    Process: {
      Spawn: vi.fn(),
      RunAsync: vi.fn(),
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
  module.exports.registerPromptMeetingUi({
    CreateSignal: signal,
    CreateEditor(initial: string) {
      const value = createEditor(initial)
      editors.push(value)
      return value
    },
    GetService(name: string) {
      serviceReads.push(name)
      const service = services[name]
      if (!service) throw new Error(`No service: ${name}`)
      return service
    },
    AddPanel(spec: any) {
      panels.push(spec)
    },
  })
  const view = {
    Memo: (_key: string, _version: unknown, build: () => UiNode) => build(),
    Handler: (handler: (event?: any) => unknown) => handler,
  }
  return {
    panels,
    view,
    ui,
    editors,
    uses,
    serviceReads,
    rpcCalls,
    copyKeys: module.exports.copyKeys as string[],
    appCalls,
    confirmCalls,
    scheduledLive,
    localDataLive,
    services,
    storeValue,
    scheduledRunEventsValue,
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
  const own = node.type === "text"
    ? node.text
    : node.type === "button" || node.type === "pill"
      ? node.props?.text || ""
      : node.type === "field"
        ? node.props?.label || ""
        : node.type === "select"
          ? node.props?.label || ""
          : ""
  return `${own} ${flattenText(node.children)}`
}

function panel(harness: ReturnType<typeof createHarness>, id: string) {
  return harness.panels.find((item) => item.id === id)
}

function setField(tree: any, label: string, value: string) {
  const field = findNode(tree, (node) => node.type === "field" && node.props?.label === label)
  expect(field, `field ${label}`).toBeDefined()
  field.props.editor.SetText(value)
}

async function press(tree: any, label: string) {
  const control = findNode(tree, (node) => node.type === "button" && node.props?.text === label)
  expect(control, `button ${label}`).toBeDefined()
  expect(control.props.disabled).not.toBe(true)
  await control.props.onPress()
}

describe("native prompt, meeting, and guided-import UI", () => {
  it("ships every prompt and meeting copy key in all supported locales with matching interpolation", () => {
    const harness = createHarness()
    expect(harness.copyKeys.length).toBeGreaterThan(0)
    const copyKeys = [...new Set([...harness.copyKeys, ...supplementalPromptCopyKeys])]
    for (const locale of localeIDs) {
      for (const key of copyKeys) {
        const message = catalogs[locale][key]
        expect(message, `${locale}:${key}`).toBeTypeOf("string")
        expect(message.trim(), `${locale}:${key}`).not.toBe("")
        const variables = (value: string) => [...value.matchAll(/\{\{([^{}]+)\}\}/g)]
          .map((match) => match[1])
          .sort()
        expect(variables(message), `${locale}:${key} interpolation`).toEqual(variables(catalogs.en[key]))
        const rendered = message.replace(/\{\{([^{}]+)\}\}/g, (_match, name) => `TEST_${name}`)
        expect(rendered).not.toMatch(/\{\{[^{}]+\}\}/)
        for (const name of variables(catalogs.en[key])) expect(rendered).toContain(`TEST_${name}`)
      }
    }
    expect(harness.copyKeys).toEqual(expect.arrayContaining(supplementalPromptCopyKeys))
  })

  it("registers four distinct native panels and follows both local Live contracts", () => {
    const harness = createHarness()

    expect(harness.panels.map((item) => item.id)).toEqual([
      "prompts",
      "saved-prompts",
      "meetings",
      "guided-import",
    ])
    expect(harness.uses).toEqual([
      "opencode-toolkit.scheduled-prompts",
      "opencode-toolkit.local-data",
    ])
    for (const item of harness.panels) {
      expect(item.render).toBeTypeOf("function")
      expect(item.title).not.toMatch(/^prompt\./)
    }
    expect(source).not.toMatch(/GetService\(["']Process["']\)|\.Spawn\(|RunAsync\(|RpcAsync\(/)
    expect(harness.serviceReads).not.toContain("Process")
    expect(harness.rpcCalls).toEqual([])
  })

  it("shows loading, empty, and recoverable error states for scheduled prompts", async () => {
    const pending = deferred<any[]>()
    let shouldFail = false
    const harness = createHarness({
      scheduled: {
        list: async () => {
          if (shouldFail) throw new Error("sensitive prompt body")
          return pending.promise
        },
        sessions: async () => [{ id: "session-1", title: "Session one", serverID: "local" }],
        savedPrompts: async () => [],
        add: vi.fn(),
        update: vi.fn(),
        pause: vi.fn(),
        remove: vi.fn(),
        runNow: vi.fn(),
        convertLegacy: vi.fn(),
      },
    })
    const spec = panel(harness, "prompts")
    const loading = spec.onFocus()
    expect(flattenText(spec.render(harness.view, { width: 360, height: 640 }))).toContain("Loading local data")

    pending.resolve([])
    await loading
    const empty = spec.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(empty)).toContain("No scheduled prompts yet.")
    expect(flattenText(empty)).not.toContain("No scheduled prompts match these filters.")

    shouldFail = true
    await spec.onFocus()
    const failed = spec.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(failed)).toContain("Could not load or save this local data")
    expect(flattenText(failed)).not.toContain("sensitive prompt body")
    expect(findNode(failed, (node) => node.type === "button" && node.props?.text === "Retry")).toBeDefined()
    expect(harness.rpcCalls).toEqual([])
  })

  it("saves scheduled and reusable prompt data only through local contracts", async () => {
    const harness = createHarness({
      scheduled: {
        list: async () => [],
        sessions: async () => [{ id: "session-1", title: "Session one", serverID: "local" }],
        savedPrompts: async () => [{
          id: "saved-1",
          title: "Schedule prompt",
          tags: [],
          variables: [],
          revision: "rev-1",
        }],
        add: async (input: any) => { harness.appCalls.prompts.push(["scheduled-add", input]); return input },
        update: async (input: any) => { harness.appCalls.prompts.push(["scheduled-update", input]); return input },
        pause: async (input: any) => { harness.appCalls.prompts.push(["pause", input]) },
        remove: async (input: any) => { harness.appCalls.prompts.push(["remove", input]) },
        runNow: async (input: any) => { harness.appCalls.prompts.push(["runNow", input]); return { status: "queued" } },
        convertLegacy: async (input: any) => { harness.appCalls.prompts.push(["convertLegacy", input]); return input },
      },
    })
    const scheduler = panel(harness, "prompts")
    await scheduler.onFocus()
    let tree = scheduler.render(harness.view, { width: 360, height: 640 })
    setField(tree, "Title", "Local schedule")
    const reference = findNode(tree, (node) => node.type === "select" && node.props?.label === "Saved prompt")
    await reference.props.onChange({ value: "saved-1" })
    await press(tree, "Create prompt")
    expect(harness.appCalls.prompts).toContainEqual([
        "scheduled-add",
        expect.objectContaining({
          title: "Local schedule",
          promptRef: { promptId: "saved-1" },
          serverID: "local",
        targetSessionID: "session-1",
      }),
    ])

    const saved = panel(harness, "saved-prompts")
    await saved.onFocus()
    tree = saved.render(harness.view, { width: 360, height: 640 })
    setField(tree, "Title", "Saved locally")
    setField(tree, "Prompt", "PRIVATE REUSABLE BODY")
    await press(tree, "Create prompt")
    expect(harness.appCalls.prompts).toContainEqual([
      "create",
      { title: "Saved locally", body: "PRIVATE REUSABLE BODY", tags: [] },
    ])
    expect(harness.rpcCalls).toEqual([])
    expect(harness.serviceReads).not.toContain("Process")
    expect(source).not.toMatch(/GetService\(["']Process["']\)|\.Spawn\(|RunAsync\(|RpcAsync\(/)
  })

  it("requires a saved prompt for new schedules and persists exact required variable values", async () => {
    const harness = createHarness({
      scheduled: {
        list: async () => [],
        sessions: async () => [{ id: "session-1", title: "Session one", serverID: "local" }],
        savedPrompts: async () => [{
          id: "saved-1",
          title: "Saved prompt",
          tags: ["work"],
          variables: ["name", "context"],
          revision: "rev-1",
        }],
        add: vi.fn(async (input: any) => { harness.appCalls.prompts.push(["scheduled-add", input]); return input }),
        update: vi.fn(),
        pause: vi.fn(),
        remove: vi.fn(),
        runNow: vi.fn(),
        convertLegacy: vi.fn(),
      },
    })
    const scheduler = panel(harness, "prompts")
    await scheduler.onFocus()
    let tree = scheduler.render(harness.view, { width: 360, height: 640 })
    setField(tree, "Title", "Schedule with a reference")

    await press(tree, "Create prompt")
    expect(harness.appCalls.prompts).not.toContainEqual(
      expect.arrayContaining(["scheduled-add", expect.anything()]),
    )
    expect(flattenText(scheduler.render(harness.view, { width: 360, height: 640 })))
      .toContain("Complete the required fields and choose a valid schedule.")

    tree = scheduler.render(harness.view, { width: 360, height: 640 })
    const reference = findNode(tree, (node) => node.type === "select" && node.props?.label === "Saved prompt")
    expect(reference).toBeDefined()
    await reference.props.onChange({ value: "saved-1" })
    tree = scheduler.render(harness.view, { width: 360, height: 640 })
    const name = findNode(tree, (node) => node.type === "field" && node.props?.label === "{{name}} · Required")
    const context = findNode(tree, (node) => node.type === "field" && node.props?.label === "{{context}} · Required")
    expect(name).toBeDefined()
    expect(context).toBeDefined()

    await press(tree, "Create prompt")
    expect(harness.appCalls.prompts).toHaveLength(0)
    expect(flattenText(scheduler.render(harness.view, { width: 360, height: 640 })))
      .toContain("Enter a nonblank value for every required prompt field.")

    const exactName = "  Ada\nLovelace  "
    const exactContext = "  keep surrounding whitespace  "
    name.props.editor.SetText(exactName)
    context.props.editor.SetText(exactContext)
    await press(scheduler.render(harness.view, { width: 360, height: 640 }), "Create prompt")

    expect(harness.appCalls.prompts).toContainEqual([
      "scheduled-add",
      expect.objectContaining({
        title: "Schedule with a reference",
        promptRef: { promptId: "saved-1", variables: { name: exactName, context: exactContext } },
      }),
    ])
  })

  it("preloads saved-prompt variables when editing and lets a dangling reference be repaired explicitly", async () => {
    const original = {
      id: "task-with-dangling-reference",
      title: "Repair this schedule",
      promptRef: { promptId: "missing-prompt", variables: { name: "Original value" } },
      serverID: "local",
      targetSessionID: "session-1",
      destination: "task",
      busyPolicy: "idle-only",
      schedule: { type: "interval", minutes: 30 },
      status: "paused",
      nextDueAt: 90_000,
      createdAt: 42,
      tags: ["important"],
      history: [{ at: 1_000, status: "queued", reason: "accepted-by-session", sessionID: "task-session" }],
    }
    const updates: any[] = []
    const harness = createHarness({
      scheduled: {
        list: async () => [original],
        sessions: async () => [{ id: "session-1", title: "Session one", serverID: "local" }],
        savedPrompts: async () => [{
          id: "replacement",
          title: "Replacement",
          tags: ["work"],
          variables: ["name"],
          revision: "rev-replacement",
        }],
        add: vi.fn(),
        update: async (input: any) => { updates.push(input); return input },
        pause: vi.fn(),
        remove: vi.fn(),
        runNow: vi.fn(),
        convertLegacy: vi.fn(),
      },
    })
    const scheduler = panel(harness, "prompts")
    await scheduler.onFocus()
    let tree = scheduler.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Saved prompt unavailable: missing-prompt")
    await press(tree, "Repair prompt")
    tree = scheduler.render(harness.view, { width: 360, height: 640 })

    const reference = findNode(tree, (node) => node.type === "select" && node.props?.label === "Saved prompt")
    expect(reference.props.value).toBe("missing-prompt")
    expect(reference.props.options).toContainEqual({
      value: "missing-prompt",
      label: "Unavailable: missing-prompt",
    })
    await press(tree, "Save changes")
    expect(updates).toHaveLength(0)

    tree = scheduler.render(harness.view, { width: 360, height: 640 })
    const repairReference = findNode(tree, (node) => node.type === "select" && node.props?.label === "Saved prompt")
    await repairReference.props.onChange({ value: "replacement" })
    tree = scheduler.render(harness.view, { width: 360, height: 640 })
    const variable = findNode(tree, (node) => node.type === "field" && node.props?.label === "{{name}} · Required")
    expect(variable).toBeDefined()
    expect(variable.props.editor.Text()).toBe("")
    variable.props.editor.SetText("  replacement value  ")
    await press(scheduler.render(harness.view, { width: 360, height: 640 }), "Save changes")

    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({
      id: original.id,
      title: original.title,
      promptRef: { promptId: "replacement", variables: { name: "  replacement value  " } },
      serverID: original.serverID,
      targetSessionID: original.targetSessionID,
      destination: original.destination,
      busyPolicy: original.busyPolicy,
      schedule: original.schedule,
      tags: original.tags,
    })
    expect(updates[0]).not.toHaveProperty("prompt")
  })

  it("preloads the reference and exact variable values for an existing saved-prompt task", async () => {
    const task = {
      id: "task-with-reference",
      title: "Existing schedule",
      promptRef: { promptId: "saved-1", variables: { name: "  Ada Lovelace  " } },
      serverID: "local",
      targetSessionID: "session-1",
      destination: "target",
      busyPolicy: "queue",
      schedule: { type: "interval", minutes: 10 },
      status: "active",
      nextDueAt: 90_000,
      createdAt: 42,
      tags: [],
      history: [],
    }
    const harness = createHarness({
      scheduled: {
        list: async () => [task],
        sessions: async () => [{ id: "session-1", title: "Session one", serverID: "local" }],
        savedPrompts: async () => [{
          id: "saved-1",
          title: "Saved prompt",
          tags: [],
          variables: ["name"],
          revision: "rev-1",
        }],
        add: vi.fn(),
        update: vi.fn(),
        pause: vi.fn(),
        remove: vi.fn(),
        runNow: vi.fn(),
        convertLegacy: vi.fn(),
      },
    })
    const scheduler = panel(harness, "prompts")
    await scheduler.onFocus()
    const tree = scheduler.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("New scheduled prompt")
    await press(tree, "Edit")
    const editing = scheduler.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(editing)).toContain("Edit scheduled prompt")
    expect(findNode(editing, (node) => node.type === "select" && node.props?.label === "Saved prompt").props.value)
      .toBe("saved-1")
    expect(findNode(editing, (node) => node.type === "field" && node.props?.label === "{{name}} · Required").props.editor.Text())
      .toBe("  Ada Lovelace  ")
  })

  it("keeps a scheduled draft and selected reference after a failed write", async () => {
    const add = vi.fn(async () => { throw new Error("synthetic write failure") })
    const harness = createHarness({
      scheduled: {
        list: async () => [],
        sessions: async () => [{ id: "session-1", title: "Session one", serverID: "local" }],
        savedPrompts: async () => [{
          id: "saved-1",
          title: "Saved prompt",
          tags: [],
          variables: [],
          revision: "rev-1",
        }],
        add,
        update: vi.fn(),
        pause: vi.fn(),
        remove: vi.fn(),
        runNow: vi.fn(),
        convertLegacy: vi.fn(),
      },
    })
    const scheduler = panel(harness, "prompts")
    await scheduler.onFocus()
    let tree = scheduler.render(harness.view, { width: 360, height: 640 })
    setField(tree, "Title", "Keep this failed draft")
    const reference = findNode(tree, (node) => node.type === "select" && node.props?.label === "Saved prompt")
    await reference.props.onChange({ value: "saved-1" })
    await press(scheduler.render(harness.view, { width: 360, height: 640 }), "Create prompt")

    tree = scheduler.render(harness.view, { width: 360, height: 640 })
    expect(add).toHaveBeenCalledOnce()
    expect(findNode(tree, (node) => node.type === "field" && node.props?.label === "Title").props.editor.Text())
      .toBe("Keep this failed draft")
    expect(findNode(tree, (node) => node.type === "select" && node.props?.label === "Saved prompt").props.value)
      .toBe("saved-1")
    expect(flattenText(tree)).toContain("Could not load or save this local data.")
  })

  it("shows scheduled run history as localized persisted context, initially collapsed, and reloads once per event burst", async () => {
    const task = {
      id: "task-history",
      title: "History task",
      promptRef: { promptId: "history-prompt", variables: { name: "Ada" } },
      serverID: "local",
      targetSessionID: "session-1",
      destination: "task",
      busyPolicy: "queue",
      schedule: { type: "interval", minutes: 5 },
      status: "active",
      nextDueAt: 90_000,
      createdAt: 42,
      tags: [],
      history: [{
        at: 1_000,
        status: "queued",
        reason: "accepted-by-session",
        sessionID: "task-session",
        promptId: "history-prompt",
        revision: "revision-123456789",
      }],
    }
    const reload = deferred<any[]>()
    let holdReload = false
    let activeLoads = 0
    let maxActiveLoads = 0
    const list = vi.fn(async () => {
      activeLoads += 1
      maxActiveLoads = Math.max(maxActiveLoads, activeLoads)
      try {
        return holdReload ? await reload.promise : [task]
      } finally {
        activeLoads -= 1
      }
    })
    const harness = createHarness({
      scheduled: {
        list,
        sessions: async () => [{ id: "session-1", title: "Session one", serverID: "local" }],
        savedPrompts: async () => [{
          id: "history-prompt",
          title: "History context",
          tags: [],
          variables: ["name"],
          revision: "revision-123456789",
        }],
        add: vi.fn(),
        update: vi.fn(),
        pause: vi.fn(),
        remove: vi.fn(),
        runNow: vi.fn(),
        convertLegacy: vi.fn(),
      },
    })
    const scheduler = panel(harness, "prompts")
    await scheduler.onFocus()
    let tree = scheduler.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).not.toContain("The chat accepted the prompt.")
    const historyToggle = findNode(tree, (node) => node.type === "button" && node.props?.text === "Show history")
    expect(historyToggle.props.pressed).toBe(false)
    await press(tree, "Show history")
    tree = scheduler.render(harness.view, { width: 360, height: 640 })
    expect(findNode(tree, (node) => node.type === "button" && node.props?.text === "Hide history").props.pressed)
      .toBe(true)
    const historyText = flattenText(tree)
    expect(historyText).toContain("Queued")
    expect(historyText).toContain("1970-01-01T00:00:01.000Z")
    expect(historyText).toContain("The chat accepted the prompt.")
    expect(historyText).toContain("task-session")
    expect(historyText).toContain("History context")
    expect(historyText).toContain("revision-123")
    expect(historyText).not.toContain("accepted-by-session")

    const before = list.mock.calls.length
    holdReload = true
    harness.scheduledRunEventsValue.Set({ sequence: 1 })
    await Promise.resolve()
    harness.scheduledRunEventsValue.Set({ sequence: 2 })
    harness.scheduledRunEventsValue.Set({ sequence: 3 })
    await Promise.resolve()
    holdReload = false
    reload.resolve([task])
    for (let index = 0; index < 12; index += 1) await Promise.resolve()
    expect(list.mock.calls.length - before).toBe(2)
    expect(maxActiveLoads).toBe(1)
  })

  it("shows Saved Prompt totals, filtered counts, excerpts, full-body disclosure, and distinct empty states", async () => {
    const longBody = "First paragraph. ".repeat(20)
    const prompts = [
      { id: "first", title: "First prompt", body: longBody, tags: ["work"], useHistory: [] },
      { id: "second", title: "Second prompt", body: "A short body", tags: ["home"], useHistory: [] },
    ]
    const harness = createHarness({
      localData: {
        prompts: {
          list: async () => ({ prompts }),
          create: vi.fn(),
          update: vi.fn(),
          recordUse: vi.fn(),
          delete: vi.fn(),
        },
      },
    })
    const saved = panel(harness, "saved-prompts")
    await saved.onFocus()
    let tree = saved.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Prompts: 2")
    expect(flattenText(tree)).toContain(longBody.slice(0, 100))
    expect(flattenText(tree)).not.toContain(longBody)

    const disclosure = findNode(tree, (node) => node.type === "button" && node.props?.text === "Show full prompt")
    expect(disclosure).toBeDefined()
    expect(disclosure.props.pressed).toBe(false)
    await disclosure.props.onPress()
    tree = saved.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain(longBody)

    setField(tree, "Search by title or prompt", "First")
    tree = saved.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Prompts: 2")
    expect(flattenText(tree)).toContain("Shown: 1")
    expect(flattenText(tree)).not.toContain("Second prompt")

    setField(tree, "Search by title or prompt", "no such prompt")
    tree = saved.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("No saved prompts match these filters.")
    expect(flattenText(tree)).not.toContain("Nothing here yet.")

    const emptyHarness = createHarness()
    const empty = panel(emptyHarness, "saved-prompts")
    await empty.onFocus()
    expect(flattenText(empty.render(emptyHarness.view, { width: 360, height: 640 })))
      .toContain("No saved prompts yet.")
  })

  it("localizes Saved Prompt disclosure labels and keeps disclosure on a native pressed button", async () => {
    const localized = createHarness({
      locale: "pt-BR",
      localData: {
        prompts: {
          list: async () => ({
            prompts: [{ id: "localized", title: "Prompt", body: "Texto do prompt", tags: [], useHistory: [] }],
          }),
          create: vi.fn(),
          update: vi.fn(),
          recordUse: vi.fn(),
          delete: vi.fn(),
        },
      },
    })
    const saved = panel(localized, "saved-prompts")
    await saved.onFocus()
    let tree = saved.render(localized.view, { width: 360, height: 640 })
    let disclosure = findNode(tree, (node) => node.type === "button" && node.props?.text === "Mostrar prompt completo")
    expect(disclosure).toBeDefined()
    expect(disclosure.props.pressed).toBe(false)
    await disclosure.props.onPress()
    tree = saved.render(localized.view, { width: 360, height: 640 })
    disclosure = findNode(tree, (node) => node.type === "button" && node.props?.text === "Ocultar prompt completo")
    expect(disclosure).toBeDefined()
    expect(disclosure.props.pressed).toBe(true)
    expect(flattenText(tree)).toContain("Texto do prompt")
  })

  it("keeps project, meeting, and meeting-setting data in local contracts and native Store", async () => {
    const meetingCalls: any[] = []
    const harness = createHarness({
      localData: {
        meetings: {
          listProjects: async () => ({ projects: [{ key: "project-1", title: "Project one", client: "Client", context: "PRIVATE PROJECT CONTEXT" }] }),
          getProject: async () => ({ key: "project-1", title: "Project one", client: "Client", context: "PRIVATE PROJECT CONTEXT" }),
          saveProject: async (input: any) => { meetingCalls.push(["saveProject", input]); return { ok: true } },
          listMeetings: async () => ({ meetings: [{ id: "meeting-1", title: "Meeting one" }] }),
          getMeeting: async () => ({ id: "meeting-1", title: "Meeting one", notes: "PRIVATE MEETING NOTES" }),
          saveMeeting: async (input: any) => { meetingCalls.push(["saveMeeting", input]); return { ok: true } },
        },
      },
    })

    const meetings = panel(harness, "meetings")
    await meetings.onFocus()
    let tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(findNode(tree, (node) => node.type === "field" && node.props?.label === "Project context")?.props.editor.Text())
      .toBe("PRIVATE PROJECT CONTEXT")
    expect(flattenText(tree)).toContain("Capture is disarmed in saved settings.")
    const meetingSelect = findNode(tree, (node) => node.type === "select" && node.props?.label === "Meetings")
    expect(meetingSelect).toBeDefined()
    await meetingSelect.props.onChange({ value: "meeting-1" })
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(findNode(tree, (node) => node.type === "field" && node.props?.label === "Meeting notes")?.props.editor.Text())
      .toBe("PRIVATE MEETING NOTES")
    await press(tree, "Save meeting")
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    await press(tree, "Save project")
    expect(meetingCalls.map(([method]) => method)).toContain("saveProject")
    expect(meetingCalls).toContainEqual([
      "saveMeeting",
      expect.objectContaining({
        projectKey: "project-1",
        meeting: expect.objectContaining({ notes: "PRIVATE MEETING NOTES" }),
      }),
    ])
    setField(tree, "Audio helper path", "C:\\private\\audio-helper")
    await press(tree, "Save capture settings")
    expect(harness.storeValue.value.settings.audioHelperPath).toBe("C:\\private\\audio-helper")
    expect(harness.storeValue.value.settings.armed).toBe(false)
    expect(harness.rpcCalls).toEqual([])
  })

  it("loads today's register through the local helper, shows commitments and timeline, and opens and confirms a meeting", async () => {
    const meetingCalls: any[] = []
    const dailyCalls: any[] = []
    const harness = createHarness({
      localData: {
        prompts: {
          list: async () => ({ prompts: [{ id: "daily-prompt", title: "Daily" }] }),
        },
        meetings: {
          listProjects: async () => ({
            projects: [{ key: "project-1", title: "Project one", client: "Client", context: "Local context", createdAt: 1 }],
          }),
          getProject: async () => ({
            key: "project-1", title: "Project one", client: "Client", context: "Local context", createdAt: 1,
          }),
          listMeetings: async () => ({
            meetings: [{
              id: "meeting-draft",
              projectKey: "project-1",
              title: "Planning",
              type: "minutes",
              startedAt: 1_735_689_600_000,
              participants: ["Ana"],
              status: "draft",
              speakersConfirmed: false,
              createdAt: 1_735_689_600_000,
            }],
          }),
          readDaily: async (input: any) => {
            dailyCalls.push(["readDaily", input])
            return {
              markdown: [
                "# Ana",
                "## Feito",
                "- Reviewed the design",
                "## À Fazer",
                "- Send the final draft",
                "<!-- meeting:stored-meeting-id -->",
                "## Em andamento",
                "- Prepare the next review",
              ].join("\n"),
            }
          },
          appendDaily: async (input: any) => { dailyCalls.push(["appendDaily", input]); return { ok: true } },
          getMeeting: async (input: any) => ({
            id: input.meetingId,
            projectKey: input.projectKey,
            title: "Planning",
            type: "minutes",
            startedAt: 1_735_689_600_000,
            participants: ["Ana"],
            status: "draft",
            speakersConfirmed: false,
            createdAt: 1_735_689_600_000,
          }),
          saveMeeting: async (input: any) => { meetingCalls.push(input); return { ok: true } },
        },
      },
    })
    const meetings = panel(harness, "meetings")
    await meetings.onFocus()
    let tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(dailyCalls[0]).toEqual([
      "readDaily",
      { projectKey: "project-1", dateISO: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) },
    ])
    expect(flattenText(tree)).toContain("Today's register")
    expect(flattenText(tree)).toContain("Reviewed the design")
    expect(flattenText(tree)).toContain("Open commitments")
    expect(flattenText(tree)).toContain("Send the final draft")
    expect(flattenText(tree)).toContain("Prepare the next review")
    expect(flattenText(tree)).not.toContain("meeting:stored-meeting-id")
    expect(flattenText(tree)).toContain("1 meeting needs speaker confirmation.")
    expect(flattenText(tree)).toContain("Meeting timeline")

    await press(tree, "Open meeting")
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(findNode(tree, (node) => node.type === "field" && node.props?.label === "Meeting title")?.props.editor.Text())
      .toBe("Planning")

    await press(tree, "Confirm speakers")
    expect(meetingCalls).toContainEqual(expect.objectContaining({
      projectKey: "project-1",
      meeting: expect.objectContaining({
        id: "meeting-draft",
        speakersConfirmed: true,
        status: "confirmed",
      }),
    }))
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).not.toContain("1 meeting needs speaker confirmation.")
    expect(harness.rpcCalls).toEqual([])
  })

  it("shows daily loading, empty, stale error and retry states, and appends with the local daily contract", async () => {
    const pending = deferred<any>()
    const dailyStarted = deferred<void>()
    let readPending = true
    let failRead = false
    let failAppend = true
    let dailyMarkdown = ""
    const dailyCalls: any[] = []
    const harness = createHarness({
      localData: {
        meetings: {
          listProjects: async () => ({
            projects: [{ key: "project-1", title: "Project one", client: "", context: "", createdAt: 1 }],
          }),
          getProject: async () => ({
            key: "project-1", title: "Project one", client: "", context: "", createdAt: 1,
          }),
          readDaily: async (input: any) => {
            dailyCalls.push(["readDaily", input])
            if (readPending) {
              dailyStarted.resolve()
              return pending.promise
            }
            if (failRead) throw new Error("PRIVATE LOCAL FAILURE")
            return { markdown: dailyMarkdown }
          },
          appendDaily: async (input: any) => {
            dailyCalls.push(["appendDaily", input])
            if (failAppend) throw new Error("PRIVATE LOCAL FAILURE")
            return { ok: true }
          },
        },
      },
    })
    const meetings = panel(harness, "meetings")
    const loading = meetings.onFocus()
    await dailyStarted.promise
    expect(flattenText(meetings.render(harness.view, { width: 360, height: 640 })))
      .toContain("Loading today's register")
    pending.resolve({ markdown: "" })
    await loading
    let tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("No entries have been added to today's register.")

    readPending = false
    dailyMarkdown = "# Ana\n## À Fazer\n- Keep this saved commitment"
    await meetings.onFocus()
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Keep this saved commitment")
    failRead = true
    // The dedicated daily retry appears after the local read fails.
    await meetings.onFocus()
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Could not load today's register.")
    expect(flattenText(tree)).toContain("Showing the last saved version.")
    expect(flattenText(tree)).toContain("Keep this saved commitment")
    expect(flattenText(tree)).not.toContain("PRIVATE LOCAL FAILURE")
    const dailyRetry = findNode(tree, (node) => node.type === "button" && node.props?.text === "Retry")
    expect(dailyRetry).toBeDefined()
    failRead = false
    await dailyRetry.props.onPress()

    tree = meetings.render(harness.view, { width: 360, height: 640 })
    setField(tree, "Person", "Ana")
    setField(tree, "Register entry", "Share the update")
    const append = findNode(tree, (node) => node.type === "button" && node.props?.text === "Add to today's register")
    await append.props.onPress()
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Could not add this entry.")
    expect(findNode(tree, (node) => node.type === "field" && node.props?.label === "Person")?.props.editor.Text())
      .toBe("Ana")
    const firstAppend = dailyCalls.find(([method]) => method === "appendDaily")?.[1]
    failAppend = false
    await press(tree, "Add to today's register")
    const appendCalls = dailyCalls.filter(([method]) => method === "appendDaily").map(([, input]) => input)
    expect(appendCalls).toHaveLength(2)
    expect(appendCalls[1]).toEqual(firstAppend)
    expect(appendCalls[1]).toMatchObject({
      projectKey: "project-1",
      dateISO: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      meetingId: expect.stringMatching(/^native-daily-\d+-[a-z0-9]+$/),
      markdown: "# Ana\n- À Fazer: Share the update",
    })
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Entry added to today's register.")
  })

  it("loads, saves, and reloads all three saved-prompt references without dropping unrelated settings", async () => {
    const storeValue = {
      value: {
        settings: {
          audioHelperPath: "local-audio-helper",
          sttHelperPath: "local-stt-helper",
          sttModel: "local-model",
          retentionDays: 12,
          promptRefs: {
            daily: "daily-old",
            minutes: "minutes-old",
            "process-detail": "process-old",
            custom: "keep-this-reference",
          },
          armed: false,
          futureSetting: { keep: true },
        },
      },
      Get() { return this.value },
      Set(value: any) { this.value = value },
      Changed: signal(),
    }
    const localData = {
      prompts: {
        list: async () => ({
          prompts: [
            { id: "daily-new", title: "Daily accompaniment" },
            { id: "minutes-new", title: "Meeting notes" },
            { id: "process-new", title: "Process detail" },
          ],
        }),
      },
      meetings: {
        listProjects: async () => ({
          projects: [{ key: "project-1", title: "Project one", client: "", context: "", createdAt: 1 }],
        }),
        getProject: async () => ({
          key: "project-1", title: "Project one", client: "", context: "", createdAt: 1,
        }),
      },
    }
    let harness = createHarness({ localData, storeValue })
    const meetings = panel(harness, "meetings")
    await meetings.onFocus()
    let tree = meetings.render(harness.view, { width: 360, height: 640 })
    const findSelect = (label: string) => findNode(
      tree,
      (node) => node.type === "select" && node.props?.label === label,
    )
    const daily = findSelect("Daily register prompt")
    const minutes = findSelect("Meeting minutes prompt")
    const process = findSelect("Process detail prompt")
    expect(daily.props.value).toBe("daily-old")
    expect(minutes.props.value).toBe("minutes-old")
    expect(process.props.value).toBe("process-old")
    expect(daily.props.options).toContainEqual({ value: "daily-new", label: "Daily accompaniment" })

    daily.props.onChange({ value: "daily-new" })
    minutes.props.onChange({ value: "minutes-new" })
    process.props.onChange({ value: "process-new" })
    tree = meetings.render(harness.view, { width: 360, height: 640 })
    await press(tree, "Save capture settings")
    expect(storeValue.value.settings).toMatchObject({
      audioHelperPath: "local-audio-helper",
      sttHelperPath: "local-stt-helper",
      sttModel: "local-model",
      retentionDays: 12,
      promptRefs: {
        daily: "daily-new",
        minutes: "minutes-new",
        "process-detail": "process-new",
        custom: "keep-this-reference",
      },
      armed: false,
      futureSetting: { keep: true },
    })

    harness = createHarness({ localData, storeValue })
    await panel(harness, "meetings").onFocus()
    tree = panel(harness, "meetings").render(harness.view, { width: 360, height: 640 })
    expect(findNode(tree, (node) => node.type === "select" && node.props?.label === "Daily register prompt")?.props.value)
      .toBe("daily-new")
    expect(findNode(tree, (node) => node.type === "select" && node.props?.label === "Meeting minutes prompt")?.props.value)
      .toBe("minutes-new")
    expect(findNode(tree, (node) => node.type === "select" && node.props?.label === "Process detail prompt")?.props.value)
      .toBe("process-new")
  })

  it("requires preview, backup verification, and a separate confirmation before import", async () => {
    let confirmed = false
    const harness = createHarness({
      confirm: () => confirmed,
    })
    const spec = panel(harness, "guided-import")
    let tree = spec.render(harness.view, { width: 360, height: 640 })
    setField(tree, "Selected source path", "C:\\private\\legacy")
    setField(tree, "Selected database path", "C:\\private\\opencode.db")
    setField(tree, "Selected backup path", "D:\\private\\backup")

    tree = spec.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Import from the standalone scheduled-prompts plugin is unavailable")
    await press(tree, "Preview selection")
    expect(harness.appCalls.import[0]).toEqual([
      "preview",
      {
        sourcePath: "C:\\private\\legacy",
        databasePath: "C:\\private\\opencode.db",
        backupPath: "D:\\private\\backup",
      },
    ])
    tree = spec.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Prompts: 2")
    expect(flattenText(tree)).toContain("Meeting files: 3")
    expect(flattenText(tree)).toContain("Scheduled tasks: 4")
    expect(flattenText(tree)).toContain("Meeting settings: 1")
    expect(flattenText(tree)).toContain("Provider preferences: 5")
    expect(flattenText(tree)).toContain("full copy of the selected OpenCode database")
    expect(flattenText(tree)).toContain("copies of the selected Toolkit prompt and meeting files")
    expect(flattenText(tree)).toContain("meeting files may contain transcripts")
    expect(flattenText(tree)).not.toContain("DO-NOT-RENDER")
    expect(flattenText(tree)).not.toContain("C:\\private\\legacy")

    await press(tree, "Create backup")
    tree = spec.render(harness.view, { width: 360, height: 640 })
    await press(tree, "Verify backup")
    tree = spec.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Backup verified and ready.")

    await press(tree, "Import selected data")
    expect(harness.appCalls.import.some(([method]) => method === "import")).toBe(false)
    expect(harness.confirmCalls[0].body).toContain("Scheduled tasks: 4")
    expect(harness.confirmCalls[0].body).toContain("full copy of the selected OpenCode database")
    expect(harness.confirmCalls[0].body).toContain("copies of the selected Toolkit prompt and meeting files")

    confirmed = true
    tree = spec.render(harness.view, { width: 360, height: 640 })
    await press(tree, "Import selected data")
    const importCall = harness.appCalls.import.find(([method]) => method === "import")
    expect(importCall?.[1]).toEqual({
      sourcePath: "C:\\private\\legacy",
      databasePath: "C:\\private\\opencode.db",
      backupPath: "D:\\private\\backup",
      confirmed: true,
    })
    tree = spec.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Imported scheduled tasks stay paused and meeting capture remains disarmed.")
    expect(flattenText(tree)).toContain("Copied: 3")
    expect(flattenText(tree)).toContain("Scheduled tasks: 4")
    expect(flattenText(tree)).toContain("Meeting settings: 1")
    expect(flattenText(tree)).toContain("Provider preferences: 5")
    expect(flattenText(tree)).not.toContain("C:\\private\\opencode.db")
    expect(flattenText(tree)).not.toContain("DO-NOT-RENDER")
    expect(harness.rpcCalls).toEqual([])
    expect(harness.serviceReads).not.toContain("Process")
  })

  it("explains resumable imports and blocks a different pending source", async () => {
    const paths = {
      sourcePath: "C:\\private\\legacy",
      databasePath: "C:\\private\\opencode.db",
      backupPath: "D:\\private\\backup",
    }
    const sameSource = createHarness({
      pendingRecovery: { sourceMatches: true },
    })
    let tree = panel(sameSource, "guided-import").render(sameSource.view, { width: 360, height: 640 })
    for (const [label, value] of [
      ["Selected source path", paths.sourcePath],
      ["Selected database path", paths.databasePath],
      ["Selected backup path", paths.backupPath],
    ]) setField(tree, label, value)
    tree = panel(sameSource, "guided-import").render(sameSource.view, { width: 360, height: 640 })
    await press(tree, "Preview selection")
    tree = panel(sameSource, "guided-import").render(sameSource.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("An interrupted import for this exact source was found")

    const changedSource = createHarness({
      pendingRecovery: { sourceMatches: false },
    })
    tree = panel(changedSource, "guided-import").render(changedSource.view, { width: 360, height: 640 })
    for (const [label, value] of [
      ["Selected source path", paths.sourcePath],
      ["Selected database path", paths.databasePath],
      ["Selected backup path", paths.backupPath],
    ]) setField(tree, label, value)
    tree = panel(changedSource, "guided-import").render(changedSource.view, { width: 360, height: 640 })
    await press(tree, "Preview selection")
    tree = panel(changedSource, "guided-import").render(changedSource.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Select the original source and database to resume it")
    expect(flattenText(tree)).toContain("there is no safe in-app reset")
    expect(findNode(tree, (node) =>
      node.type === "button" && node.props?.text === "Import selected data")?.props.disabled).toBe(true)
  })

  it("visibly reports inactive standalone contracts and keeps the import confirmation gate closed", () => {
    const harness = createHarness({
      scheduledState: "inactive",
      localDataState: "inactive",
    })
    for (const id of ["prompts", "saved-prompts", "meetings", "guided-import"]) {
      const tree = panel(harness, id).render(harness.view, { width: 360, height: 640 })
      expect(flattenText(tree)).toContain("Unsupported in standalone mode")
      expect(findNode(tree, (node) => node.type === "button" && node.props?.text === "Retry")).toBeDefined()
    }
    const importTree = panel(harness, "guided-import").render(harness.view, { width: 360, height: 640 })
    expect(findNode(importTree, (node) => node.type === "button" && node.props?.text === "Import selected data")).toBeUndefined()
  })

  it("does not render arbitrary local contract errors or full import results", async () => {
    const harness = createHarness({
      localData: {
        import: {
          preview: async () => { throw new Error("C:\\private\\secret\\prompt.json") },
          backup: async () => ({ ok: true }),
          verify: async () => ({ valid: true }),
          import: async () => ({ ok: true, summary: { tasks: 1, transcript: "PRIVATE TRANSCRIPT" } }),
        },
      },
    })
    const spec = panel(harness, "guided-import")
    let tree = spec.render(harness.view, { width: 360, height: 640 })
    setField(tree, "Selected source path", "C:\\private\\legacy")
    setField(tree, "Selected database path", "C:\\private\\opencode.db")
    setField(tree, "Selected backup path", "D:\\private\\backup")
    tree = spec.render(harness.view, { width: 360, height: 640 })
    await press(tree, "Preview selection")
    tree = spec.render(harness.view, { width: 360, height: 640 })
    expect(flattenText(tree)).toContain("Could not load or save this local data")
    expect(flattenText(tree)).not.toContain("C:\\private\\secret")
    expect(flattenText(tree)).not.toContain("PRIVATE TRANSCRIPT")
  })
})
