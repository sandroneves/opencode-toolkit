import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { runInNewContext } from "node:vm"
import { describe, expect, it, vi } from "vitest"

type NativeNode = {
  type: string
  text?: string
  props?: Record<string, any>
  children?: NativeNode[]
}

type TestSession = {
  id: string
  serverId: string
  directory: string
  projectId?: string
  providerId?: string
  modelId?: string
}

const source = readFileSync(new URL("../gui/window-ui.js", import.meta.url), "utf8")
const nodeRequire = createRequire(import.meta.url)
const english = JSON.parse(readFileSync(new URL("../gui/locales/en.json", import.meta.url), "utf8"))
const supportedLocales = [
  "en",
  "pt-BR",
  "pt-PT",
  "es",
  "it",
  "fr",
  "de",
  "zh-Hans",
  "zh-Hant",
] as const
const localeCatalogs = Object.fromEntries(supportedLocales.map((locale) => [
  locale,
  JSON.parse(readFileSync(new URL(`../gui/locales/${locale}.json`, import.meta.url), "utf8")),
]))
const providerAccountLocalizationKeys = [
  "provider.useAccount",
  "provider.accountActivated",
  "provider.activationFailed",
] as const
const sessionPanelLocalizationKeys = [
  "menu.openScheduledPrompts",
  "menu.manageSavedPrompts",
] as const

function node(type: string, first?: any, second?: any): NativeNode {
  if (typeof first === "string" || typeof first === "number") {
    return { type, text: String(first), props: second || {}, children: [] }
  }
  return {
    type,
    props: first || {},
    children: Array.isArray(second) ? second : [],
  }
}

function findNodes(value: unknown, predicate: (value: NativeNode) => boolean): NativeNode[] {
  if (Array.isArray(value)) return value.flatMap((item) => findNodes(item, predicate))
  if (!value || typeof value !== "object") return []
  const item = value as NativeNode
  const found = predicate(item) ? [item] : []
  return found.concat(findNodes(item.children, predicate))
}

function collectText(value: unknown): string {
  if (Array.isArray(value)) return value.map(collectText).join(" ")
  if (!value || typeof value !== "object") return ""
  const item = value as NativeNode
  return [item.text || "", item.props?.text || "", collectText(item.children)].filter(Boolean).join(" ")
}

function view() {
  return {
    Handler: (handler: (...args: any[]) => any) => handler,
    Memo: (_key: string, _version: number, build: () => NativeNode) => build(),
  }
}

function createHarness(options: {
  sessions?: TestSession[]
  routed?: TestSession
  projects?: Record<string, any[]>
  projectFailures?: string[]
  moveOk?: boolean
  accounts?: Record<string, any[]>
  stores?: Record<string, any>
  failoverPolicies?: any[]
  failoverReadFailure?: boolean
  rpcFailures?: string[]
  preferences?: string[]
  models?: any[]
  composerModel?: Record<string, any>
  onFailoverRead?: () => Promise<any>
  onDialogSelect?: (spec: any) => Promise<string | undefined>
  onDialogConfirm?: (spec: any) => Promise<boolean>
  onRead?: (serverID: string, input: any) => Promise<any>
  onProject?: (serverID: string) => Promise<any>
  onActivate?: (serverID: string, input: any) => Promise<any>
  confirmResult?: boolean
} = {}) {
  const registrations: string[] = []
  const panels = new Map<string, any>()
  const commands = new Map<string, any>()
  const menus: any[] = []
  const slots = new Map<string, any>()
  const composerPills = new Map<string, any>()
  const popovers = new Map<string, any>()
  const requests: Array<{ method: string; path: string; body: any; options: any }> = []
  const rpcCalls: Array<{ rpcID: string; method: string; input: any; options: any }> = []
  const toasts: Array<{ spec: any; dismissed: boolean }> = []
  const dialogs: any[] = []
  const eventListeners = new Map<string, Set<(event: any) => void>>()
  const storeValues = new Map<string, any>()
  const scheduledTimers = new Map<number, { callback: () => void; due: number; interval?: number }>()
  let timerID = 0
  let timerNow = 0
  let selectedDirectory: string | undefined
  let selectedDialogValue: string | undefined
  let storedPreferences = { excludedProviderIDs: options.preferences || [] }
  const makeSignal = () => {
    const listeners = new Set<(...args: any[]) => void>()
    return {
      Connect(listener: (...args: any[]) => void) {
        listeners.add(listener)
        return { Disconnect: () => listeners.delete(listener) }
      },
      Fire(...args: any[]) {
        for (const listener of [...listeners]) listener(...args)
      },
      listeners,
    }
  }
  const scheduleTimer = (callback: () => void, ms = 0, interval?: number) => {
    const id = ++timerID
    scheduledTimers.set(id, { callback, due: timerNow + ms, ...(interval ? { interval } : {}) })
    return id
  }
  const settle = async () => {
    for (let index = 0; index < 12; index += 1) await Promise.resolve()
  }
  const advanceTime = async (ms: number) => {
    const target = timerNow + ms
    while (true) {
      const next = [...scheduledTimers.entries()]
        .filter(([, timer]) => timer.due <= target)
        .sort((a, b) => a[1].due - b[1].due)[0]
      if (!next) break
      const [id, timer] = next
      timerNow = timer.due
      if (timer.interval) timer.due += timer.interval
      else scheduledTimers.delete(id)
      timer.callback()
      await settle()
    }
    timerNow = target
    await settle()
  }
  const storeValueFor = (name: string, initial: any) => {
    if (storeValues.has(name)) return storeValues.get(name)
    let value = options.stores?.[name] ?? (name === "provider-usage.excluded-providers.v1"
      ? storedPreferences
      : initial)
    const listeners = new Set<() => void>()
    const entry = {
      Get: () => value,
      Set(next: any) {
        value = next
        if (name === "provider-usage.excluded-providers.v1") storedPreferences = next
        for (const listener of listeners) listener()
      },
      Changed: {
        Connect(listener: () => void) {
          listeners.add(listener)
          return { Disconnect: () => listeners.delete(listener) }
        },
      },
    }
    storeValues.set(name, entry)
    return entry
  }
  const server = {
    EncodeUri: encodeURIComponent,
    async RequestAsync(method: string, path: string, body?: any, requestOptions?: any) {
      requests.push({ method, path, body, options: requestOptions })
      const serverID = requestOptions?.server || "local"
      if (path === "/api/project") {
        if (options.onProject) return options.onProject(serverID)
        if (options.projectFailures?.includes(serverID)) return { ok: false, error: "project list failed" }
        return { ok: true, json: options.projects?.[serverID] || [] }
      }
      if (method === "POST" && path.endsWith("/move")) {
        return { ok: options.moveOk !== false }
      }
      throw new Error(`Unexpected request: ${method} ${path}`)
    },
    async RpcAsync(rpcID: string, method: string, input?: any, requestOptions?: any) {
      const serverID = requestOptions?.server || "local"
      rpcCalls.push({ rpcID, method, input, options: requestOptions })
      if (options.rpcFailures?.includes(serverID) && method === "read") {
        return { ok: false, error: "provider read failed" }
      }
      if (method === "read" && options.onRead) return options.onRead(serverID, input)
      if (method === "activate" && options.onActivate) {
        return options.onActivate(serverID, input)
      }
      if (method === "activate") return { ok: true, json: { ok: true } }
      if (method === "failoverRead") {
        if (options.failoverReadFailure) return { ok: false, error: "failover policy read failed" }
        if (options.onFailoverRead) return options.onFailoverRead()
        return { ok: true, json: { ok: true, policies: options.failoverPolicies || [], capabilities: {} } }
      }
      return {
        ok: true,
        json: { ok: true, accounts: options.accounts?.[serverID] || [] },
      }
    },
    OnEvent(prefix: string, eventOptions?: any) {
      const key = `${prefix}\0${eventOptions?.server || ""}`
      if (!eventListeners.has(key)) eventListeners.set(key, new Set())
      const listeners = eventListeners.get(key)!
      return {
        Connect(listener: (event: any) => void) {
          listeners.add(listener)
          return { Disconnect: () => listeners.delete(listener) }
        },
      }
    },
  }
  const routedChanged = makeSignal()
  const disposing = makeSignal()
  const modelsChanged = makeSignal()
  const composerModel = options.composerModel || {
    providerId: "openai",
    modelId: "gpt-4.1",
    name: "GPT-4.1",
  }
  const composer = {
    Model: () => composerModel,
    SetModel: vi.fn((providerId: string, modelId: string, variant?: string) => {
      Object.assign(composerModel, { providerId, modelId, ...(variant ? { variant } : {}) })
    }),
  }
  const modelEntries = [
    { providerId: "openai", modelId: "gpt-4.1", name: "GPT-4.1", providerName: "OpenAI" },
    { providerId: "anthropic", modelId: "claude-3.7", name: "Claude 3.7", providerName: "Anthropic" },
  ]
  const preferenceListenersForStore = new Set<() => void>()
  const storeValueLegacy = {
    Get: () => storedPreferences,
    Set: (value: typeof storedPreferences) => {
      storedPreferences = value
      for (const listener of preferenceListenersForStore) listener()
    },
    Changed: {
      Connect(listener: () => void) {
        preferenceListenersForStore.add(listener)
        return { Disconnect: () => preferenceListenersForStore.delete(listener) }
      },
    },
  }
  storeValues.set("provider-usage.excluded-providers.v1", storeValueLegacy)
  const services: Record<string, any> = {
    Layout: { OpenPanel: vi.fn(), OpenSettings: vi.fn() },
    Server: server,
    I18n: {
      T(key: string, args?: Record<string, any>) {
        let message = english[key] || key
        for (const [name, value] of Object.entries(args || {})) {
          message = message.replaceAll(`{{${name}}}`, String(value))
        }
        return message
      },
      Number(value: number, format?: { style?: string }) {
        return format?.style === "percent" ? `${Math.round(value * 100)}%` : String(value)
      },
      Date: String,
    },
    Sessions: {
      Routed: () => options.routed || options.sessions?.[0],
      List: () => options.sessions || [],
      Get: (sessionID: string) => options.sessions?.find((session) => session.id === sessionID),
      RoutedChanged: routedChanged,
    },
    Models: {
      List: () => options.models || modelEntries,
      Changed: modelsChanged,
    },
    Composer: composer,
    Store: {
      Value(name: string, initial: any) {
        if (name === "provider-usage.excluded-providers.v1") return storeValueLegacy
        return storeValueFor(name, initial)
      },
    },
    Disposing: disposing,
    Dialog: {
      async SelectAsync(spec: any) {
        dialogs.push(spec)
        if (options.onDialogSelect) return options.onDialogSelect(spec)
        return selectedDialogValue ?? selectedDirectory
      },
      async ConfirmAsync(spec: any) {
        dialogs.push(spec)
        if (options.onDialogConfirm) return options.onDialogConfirm(spec)
        return options.confirmResult !== false
      },
    },
    Toast: {
      Show(spec: any) {
        const entry = { spec, dismissed: false }
        toasts.push(entry)
        return { Dismiss: () => { entry.dismissed = true } }
      },
    },
  }
  const ui = {
    col: (props: any, children?: any) => node("col", props, children),
    row: (props: any, children?: any) => node("row", props, children),
    text: (text: any, props?: any) => node("text", text, props),
    icon: (name: string, props?: any) => node("icon", name, props),
    button: (props: any) => node("button", props),
    iconButton: (props: any) => node("icon-button", props),
    pill: (props: any) => node("pill", props),
    loader: (props: any) => node("loader", props),
    divider: (props: any) => node("divider", props),
    frame: (props: any, children?: any) => node("frame", props, children),
    flyoutRow: (props: any) => node("flyout-row", props),
    settingsList: (props: any, children?: any) => node("settings-list", props, children),
    settingsRow: (props: any, child?: any) => node("settings-row", props, [child]),
  }
  const module = { exports: {} as any }
  const plugin = { defineWindow: (setup: (ctx: any) => void) => ({ setup }) }
  const promptMeetingUi = {
    registerPromptMeetingUi() {
      registrations.push("prompt-meeting")
    },
  }
  const promptInvocationUi = {
    registerPromptInvocationUi() {
      registrations.push("prompt-invocation")
    },
  }
  const providerStorageUi = () => registrations.push("provider-storage")

  runInNewContext(source, {
    module,
    exports: module.exports,
    setTimeout: (callback: () => void, ms?: number) => scheduleTimer(callback, ms),
    clearTimeout: (id?: number) => scheduledTimers.delete(Number(id)),
    setInterval: (callback: () => void, ms?: number) => scheduleTimer(callback, ms, ms),
    clearInterval: (id?: number) => scheduledTimers.delete(Number(id)),
    require(id: string) {
      if (id === "@opencode/plugin") return plugin
      if (id === "@opencode/ui") return ui
      if (id === "./provider-storage-ui") return providerStorageUi
      if (id === "./prompt-meeting-ui") return promptMeetingUi
      if (id === "./prompt-invocation-ui") return promptInvocationUi
      if (id === "./runtime/provider-usage/reset-events") {
        return nodeRequire("../gui/runtime/provider-usage/reset-events.js")
      }
      throw new Error(`Unexpected module: ${id}`)
    },
  })

  let version = 0
  module.exports.setup({
    GetService(name: string) {
      if (name in services) return services[name]
      throw new Error(`Unexpected service: ${name}`)
    },
    CreateSignal: () => ({
      Fire() { version += 1 },
      Version: () => version,
    }),
    Disposing: disposing,
    AddPanel(spec: any) {
      panels.set(spec.id, spec)
      return { Refresh: vi.fn() }
    },
    AddCommand(spec: any) {
      commands.set(spec.id, spec)
      return { Refresh: vi.fn() }
    },
    AddMenuItem(spec: any) {
      menus.push(spec)
      return { Refresh: vi.fn() }
    },
    AddComposerPill(spec: any) {
      composerPills.set(spec.id, spec)
      return { Refresh: vi.fn() }
    },
    AddSlot(spec: any) {
      slots.set(spec.at, spec)
      return { Refresh: vi.fn() }
    },
    AddPopover(spec: any) {
      popovers.set(spec.id, spec)
      return { Refresh: vi.fn() }
    },
    AddSettingsPage: () => ({ Refresh: vi.fn() }),
  })

  return {
    registrations,
    panels,
    commands,
    menus,
    slots,
    composerPills,
    popovers,
    requests,
    rpcCalls,
    toasts,
    dialogs,
    eventListeners,
    scheduledTimers,
    services,
    storeValue: storeValueLegacy,
    storeValues,
    setSelectedDirectory(directory: string) {
      selectedDirectory = directory
    },
    setSelectedDialogValue(value: string | undefined) {
      selectedDialogValue = value
    },
    settle,
    async advanceTime(ms: number) {
      await advanceTime(ms)
    },
    fireServerEvent(event: any, serverID = "local") {
      for (const [key, listeners] of eventListeners) {
        const [prefix, subscribedServer] = key.split("\0")
        if (event.type.startsWith(prefix) && (!subscribedServer || subscribedServer === serverID || subscribedServer === "*")) {
          for (const listener of [...listeners]) listener({ ...event, serverId: serverID })
        }
      }
    },
    fireRouted(session?: TestSession) {
      if (session) {
        options.routed = session
      } else {
        options.routed = undefined
        options.sessions = []
      }
      routedChanged.Fire(session)
    },
    dispose() {
      disposing.Fire("window-close")
    },
  }
}

const project = (id: string, canonical: string, name: string) => ({ id, canonical, name })
const session: TestSession = {
  id: "session/123",
  serverId: "remote-2",
  directory: "/workspace/current-worktree",
  projectId: "current-project",
}

const account = (overrides: Record<string, any> = {}) => ({
  id: "credential-1",
  providerID: "openai",
  providerName: "OpenAI",
  label: "private@example.com",
  email: "private@example.com",
  active: true,
  ok: true,
  authStatus: "ok",
  primary: { remainingPercent: 42 },
  ...overrides,
})

const currentTimeSec = () => Math.floor(Date.now() / 1000)
const exhaustedAccount = (overrides: Record<string, any> = {}) => account({
  id: "source-account",
  active: true,
  ok: true,
  authStatus: "ok",
  limitReached: true,
  fetchedAt: currentTimeSec(),
  windows: [{ remainingPercent: 0 }],
  primary: undefined,
  secondary: undefined,
  ...overrides,
})
const availableAccount = (id: string, overrides: Record<string, any> = {}) => account({
  id,
  active: false,
  ok: true,
  authStatus: "ok",
  limitReached: false,
  fetchedAt: currentTimeSec(),
  windows: [{ remainingPercent: 80 }],
  primary: undefined,
  secondary: undefined,
  ...overrides,
})
const failoverPolicy = (overrides: Record<string, any> = {}) => ({
  version: 1,
  providerID: "openai",
  accountSwitchEnabled: false,
  accountOrder: [],
  pauseScheduledPrompts: false,
  fallbackMode: "stop",
  ...overrides,
})

describe("native window actions and quota surfaces", () => {
  it("resolves provider actions and session-panel labels from every supported locale JSON", () => {
    for (const locale of supportedLocales) {
      for (const key of [...providerAccountLocalizationKeys, ...sessionPanelLocalizationKeys]) {
        const resolved = localeCatalogs[locale]?.[key] ?? key
        expect(typeof localeCatalogs[locale]?.[key], `${locale} must define ${key}`).toBe("string")
        expect(resolved.trim(), `${locale} ${key} must not be empty`).not.toBe("")
        expect(resolved, `${locale} ${key} must not fall through to the key`).not.toBe(key)
      }
    }
  })

  it("opens Scheduled and Saved Prompts from distinct ordered session-panel shortcuts", () => {
    const harness = createHarness({ sessions: [session], routed: session })
    const items = harness.menus.filter((item) => item.menu === "session.panel")

    expect(items.map(({ id, order }) => [id, order])).toEqual([
      ["open-toolkit", 10],
      ["open-provider-usage", 20],
      ["open-storage", 30],
      ["open-scheduled-prompts", 40],
      ["open-saved-prompts-manager", 50],
    ])
    expect(items.slice(-2).map(({ title, icon }) => [title, icon])).toEqual([
      [english["menu.openScheduledPrompts"], "calendar"],
      [english["menu.manageSavedPrompts"], "bookmark"],
    ])
    expect(new Set(items.map((item) => item.id)).size).toBe(items.length)
    expect(items.slice(-2).some((item) =>
      harness.commands.has(item.id) || item.id === "saved-prompt-invocation",
    )).toBe(false)

    items.at(-2).run(session.id)
    items.at(-1).run(session.id)
    expect(harness.services.Layout.OpenPanel.mock.calls.slice(-2)).toEqual([
      ["prompts", { sessionId: session.id }],
      ["saved-prompts", { sessionId: session.id }],
    ])
  })

  it("registers move, quota and prompt-invocation contributions with the native host", () => {
    const harness = createHarness({ sessions: [session] })

    expect(harness.registrations).toEqual(["provider-storage", "prompt-meeting", "prompt-invocation"])
    expect(harness.commands.get("move-session")).toMatchObject({
      bind: "mod+shift+m",
      requiresSession: true,
    })
    expect(harness.composerPills.has("provider-usage")).toBe(true)
    expect(harness.slots.has("window.bottom")).toBe(true)
    expect(harness.slots.has("session.header")).toBe(true)
    expect(harness.slots.has("session.location.menu")).toBe(true)
    expect(harness.popovers.has("move-session-projects")).toBe(true)
    const headerAction = harness.slots.get("session.header")
      .render(view(), { active: true, compact: true, sessionId: session.id })
    expect(headerAction).toMatchObject({
      type: "icon-button",
      props: { icon: "folder" },
    })
  })

  it("loads project targets and moves the selected session on its owning server", async () => {
    const harness = createHarness({
      sessions: [session],
      projects: {
        "remote-2": [
          project("current-project", "/workspace/project-root", "Current"),
          project("same-directory", session.directory, "Current worktree"),
          project("target-project", "/workspace/target", "Target project"),
        ],
      },
      moveOk: true,
    })
    harness.setSelectedDirectory("/workspace/target")

    await harness.commands.get("move-session").run()

    expect(harness.requests[0]).toMatchObject({
      method: "GET",
      path: "/api/project",
      options: { server: "remote-2" },
    })
    expect(harness.dialogs[0].options).toEqual([
      {
        label: "Target project",
        description: "/workspace/target",
        value: "/workspace/target",
      },
    ])
    expect(harness.requests[1]).toMatchObject({
      method: "POST",
      path: "/api/session/session%2F123/move",
      body: { directory: "/workspace/target" },
      options: { server: "remote-2" },
    })
    expect(harness.toasts.map(({ spec }) => spec.variant)).toContain("success")
    expect(harness.toasts.some(({ spec }) => spec.title === "status.moving")).toBe(true)
    expect(harness.toasts.find(({ spec }) => spec.title === "status.moving")?.dismissed).toBe(true)
  })

  it("shows loading and empty project states in the native location-menu flyout", async () => {
    let finishProjectList: ((response: any) => void) | undefined
    const harness = createHarness({
      sessions: [session],
      onProject: async () => new Promise((resolve) => {
        finishProjectList = resolve
      }),
    })
    const slot = harness.slots.get("session.location.menu")
    const trigger = slot.render(view(), { sessionId: session.id, shown: true })
    expect(trigger.type).toBe("flyout-row")
    const popover = harness.popovers.get("move-session-projects")
    const loading = popover.render(view(), { data: { sessionId: session.id } })
    expect(collectText(loading)).toContain("menu.loadingProjects")

    finishProjectList?.({
      ok: true,
      json: [
        project("current-project", "/workspace/project-root", "Current"),
        project("target-project", "/workspace/target", "Target project"),
      ],
    })
    await harness.settle()
    const ready = popover.render(view(), { data: { sessionId: session.id } })
    expect(collectText(ready)).toContain("Target project")
    expect(collectText(ready)).not.toContain("Current")

    const empty = createHarness({
      sessions: [session],
      projects: {
        "remote-2": [project("current-project", "/workspace/project-root", "Current")],
      },
    })
    empty.slots.get("session.location.menu")
      .render(view(), { sessionId: session.id, shown: true })
    await empty.settle()
    const emptyContent = empty.popovers.get("move-session-projects")
      .render(view(), { data: { sessionId: session.id } })
    expect(collectText(emptyContent)).toContain("menu.noProjects")
  })

  it("reports project-list errors and move failures without changing the target server", async () => {
    const harness = createHarness({
      sessions: [session],
      projects: { "remote-2": [project("target", "/workspace/target", "Target")] },
      moveOk: false,
    })
    harness.setSelectedDirectory("/workspace/target")

    await harness.commands.get("move-session").run()

    expect(harness.requests.at(-1)).toMatchObject({
      method: "POST",
      options: { server: "remote-2" },
    })
    expect(harness.toasts.map(({ spec }) => spec.variant)).toContain("error")

    const failedList = createHarness({
      sessions: [session],
      projectFailures: ["remote-2"],
    })
    const slot = failedList.slots.get("session.location.menu")
    slot.render(view(), { sessionId: session.id, shown: true })
    await failedList.settle()
    const popover = failedList.popovers.get("move-session-projects")
    const content = popover.render(view(), { data: { sessionId: session.id } })
    expect(collectText(content)).toContain("menu.projectsFailed")
    expect(failedList.requests[0].options).toEqual({ server: "remote-2" })
  })

  it("filters the composer quota summary by the shared preference and keeps empty/error states explicit", async () => {
    const harness = createHarness({
      sessions: [session],
      preferences: ["anthropic"],
      accounts: {
        "remote-2": [
          account(),
          account({
            id: "credential-anthropic",
            providerID: "anthropic",
            providerName: "Anthropic",
            primary: { remainingPercent: 20 },
          }),
        ],
      },
    })
    const pill = harness.composerPills.get("provider-usage")
    expect(pill.show({ sessionId: session.id, directory: session.directory }).label).toBe("Loading…")
    await harness.settle()
    const filtered = pill.show({ sessionId: session.id, directory: session.directory })
    expect(filtered.label).toContain("OpenAI")
    expect(filtered.label).not.toContain("Anthropic")

    harness.storeValue.Set({ excludedProviderIDs: ["openai", "anthropic"] })
    expect(pill.show({ sessionId: session.id, directory: session.directory })).toBeUndefined()

    const empty = createHarness({ sessions: [session], accounts: { "remote-2": [] } })
    const emptyPill = empty.composerPills.get("provider-usage")
    emptyPill.show({ sessionId: session.id })
    await empty.settle()
    expect(emptyPill.show({ sessionId: session.id }).label).toBe("No provider accounts are linked yet.")

    const failed = createHarness({
      sessions: [session],
      rpcFailures: ["remote-2"],
    })
    const failedPill = failed.composerPills.get("provider-usage")
    failedPill.show({ sessionId: session.id })
    await failed.settle()
    expect(failedPill.show({ sessionId: session.id })).toMatchObject({
      label: "Unavailable",
      title: expect.stringContaining("Provider data is unavailable"),
    })
    expect(harness.rpcCalls[0]).toMatchObject({
      rpcID: "provider-usage.usage",
      method: "read",
      options: { server: "remote-2" },
    })
  })

  it("activates an eligible credential once, refreshes quota data, and exposes busy state", async () => {
    let releaseActivation: ((response: any) => void) | undefined
    const harness = createHarness({
      sessions: [session],
      accounts: {
        "remote-2": [
          account({ active: false }),
          account({ id: "already-active", active: true }),
          account({ id: "unsupported-credential", providerID: "google", active: false }),
          account({ id: "", providerID: "openrouter", active: false }),
        ],
      },
      onActivate: async () => new Promise((resolve) => {
        releaseActivation = resolve
      }),
    })
    const pill = harness.composerPills.get("provider-usage")
    pill.show({ sessionId: session.id })
    await harness.settle()

    const popover = harness.composerPills.get("provider-usage").renderMenu(view(), {
      sessionId: session.id,
      directory: session.directory,
    })
    const actions = findNodes(popover, (item) => item.type === "button")
      .filter((item) => item.props?.text === "Use this account")
    const action = actions[0]
    expect(actions).toHaveLength(1)
    expect(action).toBeDefined()
    const pending = action!.props!.onPress()
    await harness.settle()
    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(1)
    expect(harness.rpcCalls.find((call) => call.method === "activate")).toMatchObject({
      rpcID: "provider-usage.usage",
      input: { credentialID: "credential-1" },
      options: { server: "remote-2" },
    })

    const busyPopover = harness.composerPills.get("provider-usage").renderMenu(view(), {
      sessionId: session.id,
    })
    const busy = findNodes(busyPopover, (item) => item.type === "button")
      .find((item) => item.props?.text === "Use this account")
    expect(busy?.props).toMatchObject({ loading: true, disabled: true })
    busy?.props?.onPress()
    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(1)

    releaseActivation?.({ ok: true, json: { ok: true } })
    await pending
    await harness.settle()
    expect(harness.rpcCalls.filter((call) => call.method === "read").map((call) => call.input))
      .toEqual([{ fresh: false }, { fresh: true }])
    expect(harness.rpcCalls.filter((call) => call.method === "read").map((call) => call.options))
      .toEqual([{ server: "remote-2" }, { server: "remote-2" }])
    expect(harness.toasts.map(({ spec }) => spec.title)).toContain("Provider account activated.")
  })

  it("reports activation rejection and does not refresh after a failed activation", async () => {
    const harness = createHarness({
      sessions: [session],
      accounts: { "remote-2": [account({ active: false })] },
      onActivate: async () => ({ ok: true, json: { ok: false, error: "rejected" } }),
    })
    harness.composerPills.get("provider-usage").show({ sessionId: session.id })
    await harness.settle()
    const content = harness.composerPills.get("provider-usage").renderMenu(view(), {
      sessionId: session.id,
    })
    const action = findNodes(content, (item) => item.type === "button")
      .find((item) => item.props?.text === "Use this account")
    await action?.props?.onPress()

    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(1)
    expect(harness.rpcCalls.filter((call) => call.method === "read")).toHaveLength(1)
    expect(harness.toasts.map(({ spec }) => spec.title)).toContain("Could not activate the provider account.")
  })

  it("renders the bottom quota summary with readable provider data and no account identity", async () => {
    const harness = createHarness({
      sessions: [session],
      routed: session,
      accounts: {
        "remote-2": [account({ primary: { remainingPercent: 42 } })],
      },
    })
    const slot = harness.slots.get("window.bottom")
    const loading = slot.render(view(), { width: 380, height: 60 })
    expect(collectText(loading)).toContain("Loading…")
    await harness.settle()
    const summary = slot.render(view(), { width: 380, height: 60 })

    expect(collectText(summary)).toContain("OpenAI")
    expect(collectText(summary)).toContain("42%")
    expect(collectText(summary)).not.toContain("private@example.com")
    expect(harness.rpcCalls[0].options).toEqual({ server: "remote-2" })
  })

  it("keeps the last good session-server quota data visible when refresh fails", async () => {
    const readFailures: string[] = []
    const harness = createHarness({
      sessions: [session],
      accounts: { "remote-2": [account()] },
      rpcFailures: readFailures,
    })
    const panel = harness.panels.get("provider-usage")
    panel.onFocus({ sessionId: session.id })
    await harness.settle()
    expect(collectText(panel.render(view(), { sessionId: session.id }))).toContain("OpenAI")

    readFailures.push("remote-2")
    const refresh = findNodes(panel.render(view(), { sessionId: session.id }), (item) => item.type === "button")
      .find((item) => item.props?.text === "Refresh")
    await refresh?.props?.onPress()

    const stale = collectText(panel.render(view(), { sessionId: session.id }))
    expect(stale).toContain("OpenAI")
    expect(stale).toContain("Could not load data from the local OpenCode server")
  })

  it("refreshes local quota on a timer and coalesced events, persists reset notices once, and disposes its listeners", async () => {
    const localSession = { ...session, id: "local-session", serverId: "local" }
    const resetAccountID = JSON.stringify(["local", "quota-account"])
    const remoteResetID = JSON.stringify(["remote-2", "remote-account"])
    const harness = createHarness({
      sessions: [localSession],
      accounts: {
        local: [account({
          id: "quota-account",
          providerName: "OpenAI",
          email: "private@example.test",
          fetchedAt: 2_000_000_050,
          primary: { resetAt: 2_000_000_100 },
        })],
      },
      stores: {
        "provider-usage.reset-snapshot.v1": {
          [resetAccountID]: { primary: 1_900_000_000 },
          [remoteResetID]: { secondary: 1_800_000_000 },
        },
      },
    })

    harness.panels.get("provider-usage").onFocus({ sessionId: localSession.id })
    await harness.settle()
    const reads = (serverID = "local") =>
      harness.rpcCalls.filter((call) => call.method === "read" && call.options.server === serverID)
    expect(reads()).toHaveLength(1)
    expect(reads()[0].options).toEqual({ server: "local" })
    expect(harness.storeValues.get("provider-usage.reset-snapshot.v1")?.Get())
      .toEqual({
        [resetAccountID]: { primary: 2_000_000_100 },
        [remoteResetID]: { secondary: 1_800_000_000 },
      })
    expect(harness.toasts).toHaveLength(1)
    expect(harness.toasts[0].spec.description || "").not.toContain("private@example.test")

    harness.fireServerEvent({ type: "session.idle" })
    harness.fireServerEvent({ type: "session.execution.succeeded" })
    await harness.advanceTime(1_199)
    expect(reads()).toHaveLength(1)
    await harness.advanceTime(1)
    expect(reads()).toHaveLength(2)
    expect(reads()[1].input).toEqual({ fresh: true })
    expect(harness.toasts).toHaveLength(1)

    harness.fireServerEvent({ type: "credential.updated" })
    await harness.settle()
    expect(reads()).toHaveLength(3)
    expect(reads()[2].input).toEqual({ fresh: true })

    harness.fireServerEvent({ type: "credential.switched" })
    await harness.settle()
    expect(reads()).toHaveLength(4)
    expect(reads()[3].input).toEqual({ fresh: true })

    harness.fireServerEvent({ type: "credential.updated" }, "remote-2")
    await harness.settle()
    expect(reads("remote-2")).toHaveLength(1)
    expect(reads("remote-2")[0].input).toEqual({ fresh: true })

    await harness.advanceTime(120_000)
    expect(reads()).toHaveLength(5)
    expect(reads()[4].input).toEqual({ fresh: true })
    expect(reads("remote-2")).toHaveLength(2)
    expect(reads("remote-2")[1].input).toEqual({ fresh: true })

    expect(harness.eventListeners.get("session.\0*")?.size).toBe(1)
    harness.dispose()
    expect(harness.eventListeners.get("session.\0*")?.size).toBe(0)
    expect(harness.scheduledTimers.size).toBe(0)
  })

  it("coalesces overlapping fresh refresh requests into one follow-up read", async () => {
    const localSession = { ...session, id: "local-session", serverId: "local" }
    let releaseFirstRead: ((result: any) => void) | undefined
    const firstRead = new Promise<any>((resolve) => {
      releaseFirstRead = resolve
    })
    let activeReads = 0
    let maxActiveReads = 0
    const harness = createHarness({
      sessions: [localSession],
      accounts: { local: [account()] },
      onRead: async () => {
        activeReads += 1
        maxActiveReads = Math.max(maxActiveReads, activeReads)
        const result = harness.rpcCalls.filter((call) => call.method === "read").length === 1
          ? await firstRead
          : { ok: true, json: { ok: true, accounts: [account()] } }
        activeReads -= 1
        return result
      },
    })

    harness.panels.get("provider-usage").onFocus({ sessionId: localSession.id })
    await harness.settle()
    harness.fireServerEvent({ type: "session.idle" })
    harness.fireServerEvent({ type: "session.execution.succeeded" })
    await harness.advanceTime(1_200)
    harness.fireServerEvent({ type: "credential.updated" })
    await harness.settle()
    expect(harness.rpcCalls.filter((call) => call.method === "read")).toHaveLength(1)

    releaseFirstRead?.({ ok: true, json: { ok: true, accounts: [account()] } })
    await harness.settle()

    const reads = harness.rpcCalls.filter((call) => call.method === "read")
    expect(reads).toHaveLength(2)
    expect(reads.map((call) => call.input)).toEqual([{ fresh: false }, { fresh: true }])
    expect(maxActiveReads).toBe(1)
    harness.dispose()
  })

  it("automatically activates only after fresh, successful known exhaustion on the owning server", async () => {
    const source = exhaustedAccount()
    const candidate = availableAccount("replacement-account")
    const harness = createHarness({
      sessions: [session],
      accounts: { "remote-2": [source, candidate] },
      failoverPolicies: [failoverPolicy({
        accountSwitchEnabled: true,
        accountOrder: [candidate.id],
      })],
    })

    harness.panels.get("provider-usage").onFocus({ sessionId: session.id })
    await harness.settle()
    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(0)
    expect(harness.rpcCalls.find((call) => call.method === "read"))
      .toMatchObject({ input: { fresh: false }, options: { server: "remote-2" } })

    // An HTTP 429/session error is not quota evidence and must not initiate
    // failover or even force a quota read.
    harness.fireServerEvent({ type: "session.error", data: { status: 429 } }, "remote-2")
    await harness.settle()
    expect(harness.rpcCalls.filter((call) => call.method === "read")).toHaveLength(1)
    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(0)

    harness.fireServerEvent({ type: "credential.updated" }, "remote-2")
    await harness.settle()
    expect(harness.rpcCalls.find((call) => call.method === "activate")).toMatchObject({
      rpcID: "provider-usage.usage",
      method: "activate",
      input: { credentialID: candidate.id },
      options: { server: "remote-2" },
    })
    expect(harness.rpcCalls.filter((call) => call.method === "read").every(
      (call) => call.options.server === "remote-2",
    )).toBe(true)
    expect(JSON.stringify(harness.rpcCalls)).not.toContain("private@example.com")
    expect(JSON.stringify(harness.rpcCalls)).not.toContain("prompt body")
  })

  it("keeps automatic failover opt-in when the saved policy is absent or stops", async () => {
    const source = exhaustedAccount()
    const candidate = availableAccount("replacement-account")
    for (const policies of [
      [],
      [failoverPolicy({ accountSwitchEnabled: false, fallbackMode: "stop" })],
    ]) {
      const harness = createHarness({
        sessions: [session],
        routed: session,
        accounts: { "remote-2": [source, candidate] },
        failoverPolicies: policies,
      })
      harness.fireServerEvent({ type: "credential.updated" }, "remote-2")
      await harness.settle()
      expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(0)
      expect(harness.services.Composer.SetModel).not.toHaveBeenCalled()
    }
  })

  it("does not automatically fail over for stale, unknown, auth-failed or unsuccessful quota reads", async () => {
    const now = currentTimeSec()
    const invalidSources = [
      exhaustedAccount({ fetchedAt: now - 30 }),
      exhaustedAccount({ fetchedAt: undefined }),
      exhaustedAccount({ authStatus: "expired" }),
      exhaustedAccount({ ok: false }),
    ]

    for (const source of invalidSources) {
      const candidate = availableAccount("replacement-account")
      const harness = createHarness({
        sessions: [session],
        accounts: { "remote-2": [source, candidate] },
        failoverPolicies: [failoverPolicy({
          accountSwitchEnabled: true,
          accountOrder: [candidate.id],
        })],
      })
      harness.fireServerEvent({ type: "credential.updated" }, "remote-2")
      await harness.settle()
      expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(0)
    }

    const failedRead = createHarness({
      sessions: [session],
      accounts: { "remote-2": [exhaustedAccount(), availableAccount("replacement-account")] },
      failoverPolicies: [failoverPolicy({
        accountSwitchEnabled: true,
        accountOrder: ["replacement-account"],
      })],
      rpcFailures: ["remote-2"],
    })
    failedRead.fireServerEvent({ type: "credential.updated" }, "remote-2")
    await failedRead.settle()
    expect(failedRead.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(0)
  })

  it("guards each automatic account-switch episode once and allows a later exhausted episode", async () => {
    const source = exhaustedAccount()
    const candidate = availableAccount("replacement-account")
    let snapshot = [source, candidate]
    const harness = createHarness({
      sessions: [session],
      failoverPolicies: [failoverPolicy({
        accountSwitchEnabled: true,
        accountOrder: [candidate.id],
      })],
      onRead: async () => ({ ok: true, json: { ok: true, accounts: snapshot } }),
    })
    const refresh = async () => {
      harness.fireServerEvent({ type: "credential.updated" }, "remote-2")
      await harness.settle()
    }

    await refresh()
    await refresh()
    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(1)

    snapshot = [account({
      ...source,
      limitReached: false,
      windows: [{ remainingPercent: 20 }],
      fetchedAt: currentTimeSec(),
    }), candidate]
    await refresh()
    snapshot = [exhaustedAccount({ id: source.id }), candidate]
    await refresh()
    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(2)
    expect(harness.rpcCalls.filter((call) => call.method === "activate").every(
      (call) => call.options.server === "remote-2",
    )).toBe(true)
  })

  it("applies an automatic preset only to the still-routed session and exact current catalog entry", async () => {
    const preset = failoverPolicy({
      fallbackMode: "preset",
      destination: { providerID: "anthropic", modelID: "claude-3.7", variant: "high" },
    })
    const harness = createHarness({
      sessions: [session],
      routed: session,
      accounts: { "remote-2": [exhaustedAccount()] },
      failoverPolicies: [preset],
    })

    harness.fireServerEvent({ type: "credential.updated" }, "remote-2")
    await harness.settle()
    expect(harness.services.Composer.SetModel).toHaveBeenCalledWith("anthropic", "claude-3.7", "high")
    expect(harness.dialogs).toHaveLength(0)
  })

  it("does not apply automatic failover after the captured routed session changes", async () => {
    let finishPolicyRead: ((value: any) => void) | undefined
    const harness = createHarness({
      sessions: [session],
      routed: session,
      accounts: { "remote-2": [exhaustedAccount()] },
      onFailoverRead: () => new Promise((resolve) => {
        finishPolicyRead = resolve
      }),
    })
    harness.fireServerEvent({ type: "credential.updated" }, "remote-2")
    await harness.settle()
    expect(finishPolicyRead).toBeDefined()

    const otherSession = { ...session, id: "other-session" }
    harness.fireRouted(otherSession)
    finishPolicyRead?.({
      ok: true,
      json: {
        ok: true,
        policies: [failoverPolicy({
          fallbackMode: "preset",
          destination: { providerID: "anthropic", modelID: "claude-3.7" },
        })],
        capabilities: {},
      },
    })
    await harness.settle()
    expect(harness.services.Composer.SetModel).not.toHaveBeenCalled()
  })

  it("confirms a manual preset and applies only its exact destination to the captured session", async () => {
    const harness = createHarness({
      sessions: [session],
      routed: session,
      accounts: { "remote-2": [exhaustedAccount()] },
      failoverPolicies: [failoverPolicy({
        fallbackMode: "preset",
        destination: { providerID: "anthropic", modelID: "claude-3.7", variant: "high" },
      })],
    })
    const panel = harness.panels.get("provider-usage")
    panel.onFocus({ sessionId: session.id })
    await harness.settle()
    const recovery = findNodes(panel.render(view(), { sessionId: session.id }), (item) =>
      item.type === "button" && String(item.props?.key).startsWith("provider-failover-recovery-"),
    )[0]
    expect(recovery).toBeDefined()
    await recovery.props.onPress()

    expect(harness.dialogs).toHaveLength(1)
    expect(harness.dialogs[0]).toMatchObject({
      body: expect.stringContaining("future prompts"),
      confirmLabel: "Use preset model",
      cancelLabel: "Cancel",
    })
    expect(harness.services.Composer.SetModel).toHaveBeenCalledWith("anthropic", "claude-3.7", "high")
    expect(harness.rpcCalls.find((call) => call.method === "read" && call.input?.fresh === true))
      .toMatchObject({ options: { server: "remote-2" }, input: { fresh: true } })
  })

  it("offers and activates only a policy-ordered account, with recovery busy state", async () => {
    const candidate = availableAccount("approved-account")
    const notApproved = availableAccount("unlisted-account")
    let releaseActivation: ((response: any) => void) | undefined
    const harness = createHarness({
      sessions: [session],
      routed: session,
      accounts: { "remote-2": [exhaustedAccount(), candidate, notApproved] },
      failoverPolicies: [failoverPolicy({
        accountSwitchEnabled: true,
        accountOrder: [candidate.id],
      })],
      onActivate: async () => new Promise((resolve) => {
        releaseActivation = resolve
      }),
    })
    const panel = harness.panels.get("provider-usage")
    panel.onFocus({ sessionId: session.id })
    await harness.settle()
    const recovery = findNodes(panel.render(view(), { sessionId: session.id }), (item) =>
      item.type === "button" && String(item.props?.key).startsWith("provider-failover-recovery-"),
    )[0]
    expect(recovery.props.text).toBe("Switch to another account for OpenAI")
    const pending = recovery.props.onPress()
    await harness.settle()

    const activation = harness.rpcCalls.find((call) => call.method === "activate")
    expect(activation).toMatchObject({
      input: { credentialID: candidate.id },
      options: { server: "remote-2" },
    })
    expect(activation?.input).not.toHaveProperty("email")
    const busy = findNodes(panel.render(view(), { sessionId: session.id }), (item) =>
      item.type === "button" && String(item.props?.key).startsWith("provider-failover-recovery-"),
    )[0]
    expect(busy.props).toMatchObject({ loading: true, disabled: true })

    releaseActivation?.({ ok: true, json: { ok: true } })
    await pending
    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(1)
    expect(JSON.stringify(harness.rpcCalls)).not.toContain("private@example.com")
  })

  it("shows localized failure feedback when manual account recovery is rejected", async () => {
    const candidate = availableAccount("approved-account")
    const harness = createHarness({
      sessions: [session],
      routed: session,
      accounts: { "remote-2": [exhaustedAccount(), candidate] },
      failoverPolicies: [failoverPolicy({
        accountSwitchEnabled: true,
        accountOrder: [candidate.id],
      })],
      onActivate: async () => ({ ok: true, json: { ok: false, error: "rejected" } }),
    })
    const panel = harness.panels.get("provider-usage")
    panel.onFocus({ sessionId: session.id })
    await harness.settle()
    const recovery = findNodes(panel.render(view(), { sessionId: session.id }), (item) =>
      item.type === "button" && String(item.props?.key).startsWith("provider-failover-recovery-"),
    )[0]
    await recovery.props.onPress()

    expect(harness.rpcCalls.find((call) => call.method === "activate")).toMatchObject({
      input: { credentialID: candidate.id },
      options: { server: "remote-2" },
    })
    expect(harness.toasts.some(({ spec }) => spec.title === "Could not activate the provider account."))
      .toBe(true)
    expect(harness.services.Composer.SetModel).not.toHaveBeenCalled()
  })

  it("does not change the model when a preset is dismissed or disappears from the catalog", async () => {
    const cancelled = createHarness({
      sessions: [session],
      routed: session,
      accounts: { "remote-2": [exhaustedAccount()] },
      failoverPolicies: [failoverPolicy({
        fallbackMode: "preset",
        destination: { providerID: "anthropic", modelID: "claude-3.7" },
      })],
      confirmResult: false,
    })
    const panel = cancelled.panels.get("provider-usage")
    panel.onFocus({ sessionId: session.id })
    await cancelled.settle()
    const recovery = findNodes(panel.render(view(), { sessionId: session.id }), (item) =>
      item.type === "button" && String(item.props?.key).startsWith("provider-failover-recovery-"),
    )[0]
    await recovery.props.onPress()
    expect(cancelled.services.Composer.SetModel).not.toHaveBeenCalled()

    const models = [
      { providerId: "anthropic", modelId: "claude-3.7", name: "Claude 3.7", providerName: "Anthropic" },
    ]
    let changedCatalog = false
    let catalogHarness: ReturnType<typeof createHarness>
    catalogHarness = createHarness({
      sessions: [session],
      routed: session,
      models,
      accounts: { "remote-2": [exhaustedAccount()] },
      failoverPolicies: [failoverPolicy({
        fallbackMode: "preset",
        destination: { providerID: "anthropic", modelID: "claude-3.7" },
      })],
      onDialogConfirm: async () => {
        if (!changedCatalog) {
          models.splice(0, models.length)
          changedCatalog = true
        }
        return true
      },
    })
    const catalogPanel = catalogHarness.panels.get("provider-usage")
    catalogPanel.onFocus({ sessionId: session.id })
    await catalogHarness.settle()
    const catalogRecovery = findNodes(catalogPanel.render(view(), { sessionId: session.id }), (item) =>
      item.type === "button" && String(item.props?.key).startsWith("provider-failover-recovery-"),
    )[0]
    await catalogRecovery.props.onPress()
    expect(catalogHarness.services.Composer.SetModel).not.toHaveBeenCalled()
    expect(catalogHarness.toasts.some(({ spec }) =>
      spec.title === "The saved model is not in the current catalog.",
    )).toBe(true)
  })

  it("offers a policy-approved model choice, revalidates catalog and route, and keeps RPC inputs content-free", async () => {
    const exactValue = JSON.stringify({ providerID: "anthropic", modelID: "claude-3.7" })
    let harness: ReturnType<typeof createHarness>
    harness = createHarness({
      sessions: [session],
      routed: session,
      accounts: { "remote-2": [exhaustedAccount({ email: "private@example.test" })] },
      failoverPolicies: [failoverPolicy({ fallbackMode: "ask" })],
      onDialogSelect: async (spec) => {
        expect(spec.options).toContainEqual(expect.objectContaining({
          value: exactValue,
        }))
        harness.fireRouted({ ...session, id: "other-session" })
        return exactValue
      },
    })
    const panel = harness.panels.get("provider-usage")
    panel.onFocus({ sessionId: session.id })
    await harness.settle()
    const recovery = findNodes(panel.render(view(), { sessionId: session.id }), (item) =>
      item.type === "button" && String(item.props?.key).startsWith("provider-failover-recovery-"),
    )[0]
    await recovery.props.onPress()

    expect(harness.services.Composer.SetModel).not.toHaveBeenCalled()
    expect(harness.dialogs).toHaveLength(1)
    expect(harness.rpcCalls.every((call) => {
      const input = JSON.stringify(call.input || {})
      return !input.includes("private@example.test") && !input.includes("prompt body")
    })).toBe(true)
  })

  it("reports a localized reason when fresh manual recovery is unavailable", async () => {
    const harness = createHarness({
      sessions: [session],
      routed: session,
      accounts: { "remote-2": [exhaustedAccount({ authStatus: "expired" })] },
    })
    const panel = harness.panels.get("provider-usage")
    panel.onFocus({ sessionId: session.id })
    await harness.settle()
    const recovery = findNodes(panel.render(view(), { sessionId: session.id }), (item) =>
      item.type === "button" && String(item.props?.key).startsWith("provider-failover-recovery-"),
    )[0]
    await recovery.props.onPress()

    expect(harness.services.Composer.SetModel).not.toHaveBeenCalled()
    expect(harness.rpcCalls.filter((call) => call.method === "activate")).toHaveLength(0)
    expect(harness.toasts.some(({ spec }) =>
      spec.title === "Provider data is unavailable. Refresh to try again."
      || spec.title === "This host cannot apply a fallback model to the current session.",
    )).toBe(true)
  })
})
