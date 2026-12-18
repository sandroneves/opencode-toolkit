import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it } from "vitest"

const source = readFileSync(new URL("../gui/provider-storage-ui.js", import.meta.url), "utf8")
const localeIDs = ["en", "pt-BR", "pt-PT", "es", "it", "fr", "de", "zh-Hans", "zh-Hant"]
const catalogs = Object.fromEntries(localeIDs.map((locale) => [
  locale,
  JSON.parse(readFileSync(new URL(`../gui/locales/${locale}.json`, import.meta.url), "utf8")),
])) as Record<string, Record<string, string>>
const english = catalogs.en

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

type HarnessOptions = {
  locale?: string
  directory?: string
  selectedPath?: string | null
  relativePath?: string | null
  schedule?: Record<string, any>
  policies?: Record<string, any>[]
  models?: Record<string, any>[]
  capabilities?: Record<string, any>
  failMethods?: string[]
  errorMessages?: Record<string, string>
  cleanupItems?: Record<string, any>[]
  backupEstimate?: Record<string, any>
  backupStarted?: boolean
  confirm?: boolean
}

const capabilities = {
  sameProviderAccountBinding: false,
  automaticCrossProvider: true,
  manualSessionModelRecovery: true,
  scheduledPauseAttribution: true,
}

const accounts = [
  {
    id: "account-active",
    providerID: "openai",
    providerName: "OpenAI",
    label: "Work",
    email: "work@example.test",
    active: true,
    ok: true,
    planType: "Pro",
    limitReached: true,
    authStatus: "ok",
    fetchedAt: Date.now(),
    primary: { remainingPercent: 0, usedPercent: 100 },
  },
  {
    id: "account-free",
    providerID: "openai",
    providerName: "OpenAI",
    label: "Free",
    email: "free@example.test",
    active: false,
    ok: true,
    planType: "Free",
    limitReached: false,
    authStatus: "ok",
    fetchedAt: Date.now(),
    primary: { remainingPercent: 70, usedPercent: 30 },
  },
  {
    id: "account-plus",
    providerID: "openai",
    providerName: "OpenAI",
    label: "Plus",
    email: "plus@example.test",
    active: false,
    ok: true,
    planType: "Plus",
    limitReached: false,
    authStatus: "ok",
    fetchedAt: Date.now(),
    primary: { remainingPercent: 20, usedPercent: 80 },
  },
]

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
    button: (props: Record<string, any>) => ({ type: "button", props, children: [] }),
    select: (props: Record<string, any>) => ({ type: "select", props, children: [] }),
    switch: (props: Record<string, any>) => ({ type: "switch", props, children: [] }),
    checkbox: (props: Record<string, any>) => ({ type: "checkbox", props, children: [] }),
    loader: (props: Record<string, any> = {}) => ({ type: "loader", props, children: [] }),
    divider: (props: Record<string, any> = {}) => ({ type: "divider", props, children: [] }),
  }
}

function mockI18n(locale: string) {
  const catalog = catalogFor(locale)
  return {
    Has(key: string) {
      return Object.prototype.hasOwnProperty.call(catalog, key)
        || Object.prototype.hasOwnProperty.call(catalog, `${key}.one`)
        || Object.prototype.hasOwnProperty.call(catalog, `${key}.other`)
        || Object.prototype.hasOwnProperty.call(english, key)
        || Object.prototype.hasOwnProperty.call(english, `${key}.one`)
        || Object.prototype.hasOwnProperty.call(english, `${key}.other`)
    },
    T(key: string, args?: Record<string, unknown>) {
      const count = args?.count === undefined ? undefined : Number(args.count)
      let message = count === undefined
        ? catalog[key] ?? english[key]
        : catalog[`${key}.${count === 1 ? "one" : "other"}`]
          ?? catalog[key]
          ?? english[`${key}.${count === 1 ? "one" : "other"}`]
          ?? english[key]
      message ??= key
      for (const [name, value] of Object.entries(args ?? {})) {
        message = message.replaceAll(`{{${name}}}`, String(value))
      }
      return message
    },
    Number(value: number, format?: Record<string, any>) {
      return new Intl.NumberFormat(locale, {
        style: format?.style,
        currency: format?.currency,
        notation: format?.notation,
        maximumFractionDigits: format?.maxFraction ?? 3,
      }).format(value)
    },
    Date(value: number) {
      return new Date(value).toISOString()
    },
    Locale() {
      return { id: locale, tag: locale, name: locale, direction: "ltr" }
    },
  }
}

function analyticsResult(range = "7d") {
  const usage = {
    model: { providerID: "openai", id: "gpt-4.1" },
    steps: 3,
    cost: 1.25,
    unpricedTokens: 2,
    tokens: {
      input: 40,
      output: 20,
      reasoning: 0,
      cache: { read: 10, write: 0 },
    },
  }
  return {
    range: { from: 1, to: 2 },
    sessions: 2,
    tokens: usage.tokens,
    cost: usage.cost,
    activity: [{ date: "2026-12-16", steps: 3 }],
    models: [usage],
    modelDays: [{ ...usage, date: "2026-12-16" }],
    sessionOptions: [{ id: "session-1", title: `Session ${range}` }],
    providerSessions: { openai: 1 },
  }
}

function createHarness(options: HarnessOptions = {}) {
  const contributions: {
    panels: any[]
    commands: any[]
    menus: any[]
    settings: any[]
    dialogs: any[]
  } = { panels: [], commands: [], menus: [], settings: [], dialogs: [] }
  const calls: any[][] = []
  const pending = new Set<Promise<unknown>>()
  const layoutCalls: any[][] = []
  const confirmationCalls: any[] = []
  const dialogCalls: any[][] = []
  const workspaceCalls: any[][] = []
  const failureMethods = new Set(options.failMethods ?? [])
  const failureMessages = new Map(Object.entries(options.errorMessages ?? {}))
  const signal = {
    version: 0,
    Fire() {
      this.version += 1
    },
    Version() {
      return this.version
    },
  }
  const policyState: any[] = [...(options.policies ?? [])]
  const harnessCapabilities = { ...capabilities, ...options.capabilities }
  let modelEntries = options.models ?? [
    { providerId: "openai", modelId: "gpt-4.1", name: "GPT-4.1", providerName: "OpenAI", free: false, paid: true },
  ]
  const modelChangedListeners = new Set<() => void>()
  let storageSettings: Record<string, any> = {
    version: 1,
    keepGenerations: 2,
    toolOutputDays: 30,
    logDays: 30,
    logCapMB: 100,
  }
  let storageSchedule = options.schedule ?? {
    version: 1,
    enabled: false,
    mode: "report",
    categories: { staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
    previewSeen: { staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
    lastRunAt: null,
  }
  const preferenceValue = { current: { excludedProviderIDs: [] as string[] } }
  const preferenceWrites: any[] = []
  const ui = makeUi()
  const storageRun = {
    ranAt: 1_700_000_000_000,
    mode: "report",
    plannedItems: 2,
    plannedBytes: 8192,
    freedBytes: 0,
    deferredCount: 1,
    outcome: "report-only",
  }
  const cleanupItems = options.cleanupItems ?? [
    {
      id: "cleanup-item-1",
      category: "tool-output",
      reason: "tool-output-aged",
      bytes: 2048,
      ageMs: 30 * 24 * 60 * 60 * 1000,
      path: "C:\\private\\opencode\\secret-output.json",
    },
  ]
  const respond = (args: any[]) => {
    const [rpcID, method, input] = args
    if (rpcID === "provider-usage.usage" && method === "read") {
      return { ok: true, accounts, fetchedAt: Date.now() }
    }
    if (rpcID === "provider-usage.usage" && method === "analytics") {
      return analyticsResult(input.range)
    }
    if (rpcID === "provider-usage.usage" && method === "failoverRead") {
      return { ok: true, policies: policyState, capabilities: harnessCapabilities }
    }
    if (rpcID === "provider-usage.usage" && method === "failoverWrite") {
      const index = policyState.findIndex((policy) => policy.providerID === input.policy.providerID)
      if (index >= 0) policyState[index] = input.policy
      else policyState.push(input.policy)
      return { ok: true, policies: [...policyState], capabilities: harnessCapabilities }
    }
    if (rpcID === "storage.inventory" && method === "scan") {
      return {
        scannedAt: 1_700_000_000_000,
        pluginCacheBytes: 12_345,
        categories: [{ id: "database", bytes: 23_456, fileCount: 12, exists: true }],
        roots: { data: "C:\\private\\opencode" },
        pluginKeys: [{ key: "C:\\private\\opencode\\cache", bytes: 1 }],
        errors: [{ path: "C:\\private\\opencode\\secret", message: "private" }],
      }
    }
    if (rpcID === "storage.inventory" && method === "settingsRead") return storageSettings
    if (rpcID === "storage.inventory" && method === "settingsWrite") {
      storageSettings = input.settings
      return storageSettings
    }
    if (rpcID === "storage.inventory" && method === "scheduleRead") return storageSchedule
    if (rpcID === "storage.inventory" && method === "scheduleHistory") return { runs: [storageRun] }
    if (rpcID === "storage.inventory" && method === "scheduleWrite") {
      storageSchedule = input.schedule
      return storageSchedule
    }
    if (rpcID === "storage.inventory" && method === "cleanupPreview") {
      for (const item of cleanupItems) {
        if (item?.category && Object.prototype.hasOwnProperty.call(storageSchedule.previewSeen, item.category)) {
          storageSchedule.previewSeen[item.category] = true
        }
      }
      return {
        previewId: "cleanup-preview-token",
        generatedAt: 1_700_000_000_000,
        totalBytes: cleanupItems.reduce((sum, item) => sum + item.bytes, 0),
        items: cleanupItems,
        roots: { data: "C:\\private\\opencode" },
      }
    }
    if (rpcID === "storage.inventory" && method === "cleanupExecute") {
      return {
        outcomes: input.itemIds.map((id: string) => ({
          id,
          category: "tool-output",
          status: "deleted",
          bytesFreed: 2048,
          path: "C:\\private\\opencode\\secret-output.json",
          error: "failed at C:\\private\\opencode\\secret",
        })),
        totalFreedBytes: 2048,
        path: "C:\\private\\opencode\\secret",
      }
    }
    if (rpcID === "storage.inventory" && method === "backupDestination") {
      return { destinationId: "backup-destination-token", path: "C:\\private\\opencode\\secret" }
    }
    if (rpcID === "storage.inventory" && method === "backupEstimate") {
      return options.backupEstimate ?? {
        estimatedBytes: 8192,
        fileCount: 4,
        errors: [],
        warnings: ["database-not-found"],
        path: "C:\\private\\opencode\\secret",
      }
    }
    if (rpcID === "storage.inventory" && method === "backupStart") {
      return { started: options.backupStarted !== false, error: "failed at C:\\private\\opencode\\secret" }
    }
    throw new Error(`Unexpected RPC ${rpcID}.${method}`)
  }
  const services: Record<string, any> = {
    Layout: {
      OpenPanel: (...args: any[]) => layoutCalls.push(["open-panel", ...args]),
      OpenSettings: (...args: any[]) => layoutCalls.push(["open-settings", ...args]),
    },
    I18n: mockI18n(options.locale ?? "en"),
    Store: {
      Value(key: string) {
        expect(key).toBe("provider-usage.excluded-providers.v1")
        return {
          Get: () => preferenceValue.current,
          Set(value: any) {
            preferenceValue.current = value
            preferenceWrites.push(value)
          },
          Changed: { Connect: () => ({ Disconnect() {} }) },
        }
      },
    },
    Models: {
      List: () => modelEntries,
      Changed: {
        Connect(listener: () => void) {
          modelChangedListeners.add(listener)
          return { Disconnect: () => modelChangedListeners.delete(listener) }
        },
      },
    },
    Dialog: {
      Open: (...args: any[]) => dialogCalls.push(["open", ...args]),
      Close: () => dialogCalls.push(["close"]),
      ConfirmAsync: async (value: any) => {
        confirmationCalls.push(value)
        return options.confirm ?? true
      },
    },
    Workspace: {
      PickDirectoryAsync: async (value: any) => {
        workspaceCalls.push(["pick", value])
        return options.selectedPath === undefined
          ? "C:\\workspace\\project\\backups"
          : options.selectedPath
      },
      Relative: (selectedPath: string, directory: string) => {
        workspaceCalls.push(["relative", selectedPath, directory])
        return options.relativePath === undefined ? "backups" : options.relativePath
      },
    },
  }
  services.Server = {
    RpcAsync: (...args: any[]) => {
      calls.push(args)
      const promise = Promise.resolve().then(() => {
        if (failureMethods.has(args[1])) {
          throw new Error(failureMessages.get(args[1]) || "server-write capability denied")
        }
        return { ok: true, status: 200, json: respond(args) }
      })
      pending.add(promise)
      void promise.then(
        () => pending.delete(promise),
        () => pending.delete(promise),
      )
      return promise
    },
  }

  const module = { exports: {} as any }
  runInNewContext(source, {
    module,
    exports: module.exports,
    require(id: string) {
      if (id === "@opencode/ui") return ui
      throw new Error(`Unexpected module: ${id}`)
    },
  })
  const api = module.exports({
    ui,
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
    AddDialog: (spec: any) => contributions.dialogs.push(spec),
  })
  const view = {
    Memo: (_key: string, _version: unknown, build: () => UiNode) => build(),
    Handler: (handler: (event?: unknown) => unknown) => handler,
  }
  const createView = () => ({
    Memo: (_key: string, _version: unknown, build: () => UiNode) => build(),
    Handler: (handler: (event?: unknown) => unknown) => handler,
  })
  async function settle() {
    let idleTurns = 0
    for (let count = 0; count < 20; count += 1) {
      const current = [...pending]
      if (current.length) {
        idleTurns = 0
        await Promise.allSettled(current)
      } else {
        idleTurns += 1
      }
      await Promise.resolve()
       if (idleTurns >= 12) return
    }
  }
  function focusPanel(id: string) {
    const panel = contributions.panels.find((item) => item.id === id)
    panel.onFocus?.({ sessionId: "session-1", width: 360, height: 640 })
  }
  function renderPanel(id: string) {
    const panel = contributions.panels.find((item) => item.id === id)
    return panel.render(view, {
      sessionId: "session-1",
      directory: options.directory ?? "C:\\workspace\\project",
      width: 360,
      height: 640,
    })
  }
  function renderSettings() {
    return contributions.settings.find((item) => item.id === "provider-storage-settings").render(view, {})
  }
  function remountSettings() {
    return contributions.settings.find((item) => item.id === "provider-storage-settings").render(createView(), {})
  }
  function renderDialog(id: string) {
    const dialog = contributions.dialogs.find((item) => item.id === id)
    const opened = dialogCalls.slice().reverse().find((call) => call[0] === "open" && call[1] === id)
    return dialog.render(view, { data: opened?.[2] })
  }
  function failMethod(method: string, message = "server-write capability denied") {
    failureMethods.add(method)
    failureMessages.set(method, message)
  }
  return {
    api,
    calls,
    copyProposals: module.exports.copyProposals,
    confirmationCalls,
    contributions,
    dialogCalls,
    failMethod,
    focusPanel,
    layoutCalls,
    preferenceValue,
    preferenceWrites,
    renderPanel,
    renderDialog,
    renderSettings,
    remountSettings,
    setModels(models: Record<string, any>[]) {
      modelEntries = models
      for (const listener of modelChangedListeners) listener()
    },
    workspaceCalls,
    settle,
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
  return [...(predicate(node) ? [node] : []), ...findNodes(node.children, predicate)]
}

function pressButton(tree: any, text: string) {
  const button = findNode(tree, (node) => node.type === "button" && node.props?.text === text)
  expect(button).toBeDefined()
  return button.props.onPress()
}

function flattenText(node: any): string {
  if (!node) return ""
  if (Array.isArray(node)) return node.map(flattenText).join(" ")
  const ownText = node.type === "text"
    ? node.text
    : node.type === "button"
      ? `${node.props?.text ?? ""} ${node.props?.help ?? ""}`
      : node.type === "checkbox"
        ? `${node.props?.text ?? ""} ${node.props?.description ?? ""}`
      : node.type === "settingsRow"
        ? `${node.props?.title ?? ""} ${node.props?.description ?? ""}`
      : node.type === "select"
        ? (node.props?.options ?? []).map((option: any) => option.label).join(" ")
        : ""
  return `${ownText} ${flattenText(node.children)}`
}

describe("native GUI provider and storage panels", () => {
  it("registers the native dialogs and exposes cleanup and backup without showing local paths", async () => {
    const harness = createHarness()
    await harness.settle()

    expect(harness.contributions.panels.map((panel) => panel.id)).toEqual([
      "provider-analytics",
      "storage-management",
    ])
    expect(harness.contributions.settings.map((page) => page.id)).toEqual(["provider-storage-settings"])
    expect(harness.contributions.dialogs.map((dialog) => dialog.id)).toEqual([
      "storage-cleanup-review",
      "storage-backup-setup",
    ])

    const panel = harness.renderPanel("storage-management")
    const buttons = findNodes(panel, (node) => node.type === "button")
    const cleanup = buttons.find((button) => button.props.text === "Review cleanup")
    const backup = buttons.find((button) => button.props.text === "Create a backup")
    expect(cleanup?.props.disabled).toBe(false)
    expect(backup?.props.disabled).toBe(false)
    expect(flattenText(panel)).not.toContain("absolute paths")
    expect(flattenText(panel)).not.toContain("Sessions database")
    pressButton(panel, "Show storage breakdown")
    expect(flattenText(harness.renderPanel("storage-management"))).toContain("23 KB")
    expect(flattenText(panel)).not.toContain("C:\\private\\opencode")
    expect(flattenText(panel)).not.toContain("secret")

    expect(harness.calls.every((call) => call[3]?.server === "local")).toBe(true)
    expect(JSON.stringify(harness.calls)).not.toMatch(/[A-Z]:\\\\/)
  })

  it("ships provider and storage copy in every supported locale and preserves interpolation variables", async () => {
    const harness = createHarness()
    const messages = harness.copyProposals as Array<{ key: string; en: string }>
    expect(messages.length).toBeGreaterThan(0)
    for (const locale of localeIDs) {
      const catalog = catalogs[locale]
      for (const { key, en } of messages) {
        const message = catalog[key]
        expect(message, `${locale}:${key}`).toBeTypeOf("string")
        expect(message.trim(), `${locale}:${key}`).not.toBe("")
        const variables = (value: string) => [...value.matchAll(/\{\{([^{}]+)\}\}/g)]
          .map((match) => match[1])
          .sort()
        expect(variables(message), `${locale}:${key} interpolation`).toEqual(variables(en))
        const interpolated = message.replace(/\{\{([^{}]+)\}\}/g, (_match, name) => `TEST_${name}`)
        expect(interpolated).not.toMatch(/\{\{[^{}]+\}\}/)
        for (const name of variables(en)) expect(interpolated).toContain(`TEST_${name}`)
      }
    }
  })

  it("localizes the workspace-required backup explanation for every shipped host locale", async () => {
    const samples = [
      ["de-DE", "de"],
      ["en", "en"],
      ["es-ES", "es"],
      ["fr-FR", "fr"],
      ["it-IT", "it"],
      ["pt-BR", "pt-BR"],
      ["pt-PT", "pt-PT"],
      ["zh-Hans", "zh-Hans"],
      ["zh-Hant", "zh-Hant"],
    ]
    for (const [locale, catalogID] of samples) {
      const harness = createHarness({ locale, directory: "" })
      await harness.settle()
      const backup = findNodes(harness.renderPanel("storage-management"), (node) => node.type === "button")
        .find((node) => node.props.text === catalogs[catalogID]["storage.management.backup"])
      expect(backup).toBeDefined()
      backup.props.onPress()
      expect(flattenText(harness.renderDialog("storage-backup-setup")))
        .toContain(catalogs[catalogID]["storage.backup.workspaceRequired"])
    }
  })

  it("reviews cleanup with opaque item IDs and confirms a path-free deletion request", async () => {
    const harness = createHarness()
    await harness.settle()
    pressButton(harness.renderPanel("storage-management"), "Review cleanup")

    const loading = harness.renderDialog("storage-cleanup-review")
    expect(flattenText(loading)).toContain("Preparing a fresh cleanup review")
    await harness.settle()

    let dialog = harness.renderDialog("storage-cleanup-review")
    expect(flattenText(dialog)).toContain("Aged tool output")
    expect(flattenText(dialog)).toContain("Past the configured retention period")
    expect(flattenText(dialog)).not.toContain("C:\\private\\opencode")
    expect(flattenText(dialog)).not.toContain("secret-output")
    const item = findNodes(dialog, (node) => node.type === "checkbox")
      .find((node) => node.props.text === "Aged tool output")
    item.props.onChange({ checked: true })
    dialog = harness.renderDialog("storage-cleanup-review")
    const remove = findNodes(dialog, (node) => node.type === "button")
      .find((node) => node.props.text === "Delete selected items")
    expect(remove.props.disabled).toBe(false)
    remove.props.onPress()
    await harness.settle()

    expect(harness.confirmationCalls.at(-1)).toMatchObject({
      title: "Confirm cleanup",
      confirmLabel: "Delete items",
      destructive: true,
    })
    expect(harness.confirmationCalls.at(-1).body).toContain("1 · 2 KB")
    expect(harness.confirmationCalls.at(-1).body).not.toContain("C:\\")
    const previewCall = harness.calls.find((call) => call[1] === "cleanupPreview")
    expect(previewCall[2]).toEqual({})
    const executeCall = harness.calls.find((call) => call[1] === "cleanupExecute")
    expect(executeCall[2]).toEqual({
      previewId: "cleanup-preview-token",
      itemIds: ["cleanup-item-1"],
    })
    dialog = harness.renderDialog("storage-cleanup-review")
    expect(flattenText(dialog)).toContain("Cleanup finished")
    expect(flattenText(dialog)).not.toContain("C:\\private\\opencode")
    expect(JSON.stringify(harness.calls)).not.toMatch(/[A-Z]:\\\\/)
  })

  it("shows an empty cleanup review without enabling deletion", async () => {
    const harness = createHarness({ cleanupItems: [] })
    await harness.settle()
    pressButton(harness.renderPanel("storage-management"), "Review cleanup")
    await harness.settle()

    const dialog = harness.renderDialog("storage-cleanup-review")
    expect(flattenText(dialog)).toContain("Nothing is currently eligible for cleanup.")
    const remove = findNodes(dialog, (node) => node.type === "button")
      .find((node) => node.props.text === "Delete selected items")
    expect(remove.props.disabled).toBe(true)
    expect(harness.calls.some((call) => call[1] === "cleanupExecute")).toBe(false)
  })

  it("keeps a failed cleanup refresh visibly stale and cannot execute the old preview", async () => {
    const harness = createHarness()
    await harness.settle()
    pressButton(harness.renderPanel("storage-management"), "Review cleanup")
    await harness.settle()
    harness.failMethod("cleanupPreview", "Could not scan C:\\private\\opencode\\secret")
    pressButton(harness.renderPanel("storage-management"), "Review cleanup")
    await harness.settle()

    const dialog = harness.renderDialog("storage-cleanup-review")
    expect(flattenText(dialog)).toContain("This review could not be refreshed.")
    expect(flattenText(dialog)).toContain("Could not prepare the cleanup review.")
    expect(flattenText(dialog)).not.toContain("C:\\private\\opencode")
    const remove = findNodes(dialog, (node) => node.type === "button")
      .find((node) => node.props.text === "Delete selected items")
    expect(remove.props.disabled).toBe(true)
    expect(harness.calls.some((call) => call[1] === "cleanupExecute")).toBe(false)
    expect(JSON.stringify(harness.calls)).not.toMatch(/[A-Z]:\\\\/)
  })

  it("uses a workspace-relative destination token for backup estimate and start", async () => {
    const harness = createHarness({ relativePath: "backups/nightly" })
    await harness.settle()
    pressButton(harness.renderPanel("storage-management"), "Create a backup")
    pressButton(harness.renderDialog("storage-backup-setup"), "Choose backup folder")

    expect(flattenText(harness.renderDialog("storage-backup-setup"))).toContain("Choose backup folder")
    expect(findNodes(harness.renderDialog("storage-backup-setup"), (node) => node.type === "loader").length)
      .toBeGreaterThan(0)
    await harness.settle()
    expect(flattenText(harness.renderDialog("storage-backup-setup")))
      .toContain("Selected folder: backups/nightly")
    expect(flattenText(harness.renderDialog("storage-backup-setup"))).toContain(
      "Backup folder selected inside this workspace.",
    )
    expect(harness.workspaceCalls).toContainEqual([
      "relative",
      "C:\\workspace\\project\\backups",
      "C:\\workspace\\project",
    ])
    expect(harness.calls.find((call) => call[1] === "backupDestination")?.[2])
      .toEqual({ workspaceRelativePath: "backups/nightly" })

    pressButton(harness.renderDialog("storage-backup-setup"), "Estimate backup")
    expect(flattenText(harness.renderDialog("storage-backup-setup"))).toContain("Estimating backup contents")
    await harness.settle()
    expect(flattenText(harness.renderDialog("storage-backup-setup"))).toContain("4 files · 8.2 KB estimated")
    expect(flattenText(harness.renderDialog("storage-backup-setup"))).toContain("The sessions database was not found.")

    pressButton(harness.renderDialog("storage-backup-setup"), "Start backup")
    await harness.settle()
    expect(harness.confirmationCalls.at(-1)).toMatchObject({
      title: "Confirm backup",
      confirmLabel: "Start backup",
      destructive: false,
    })
    expect(harness.confirmationCalls.at(-1).body).toContain("8.2 KB across 4 files")
    expect(harness.confirmationCalls.at(-1).body).toContain("backups/nightly")
    expect(harness.confirmationCalls.at(-1).body).not.toContain("C:\\")
    expect(harness.calls.find((call) => call[1] === "backupEstimate")?.[2])
      .toMatchObject({
        selection: {
          config: true,
          secrets: false,
          data: true,
          toolkitState: true,
          pluginManifest: true,
          toolOutput: false,
          logs: false,
          pluginCache: false,
        },
        destinationId: "backup-destination-token",
      })
    expect(harness.calls.find((call) => call[1] === "backupStart")?.[2])
      .toEqual(harness.calls.find((call) => call[1] === "backupEstimate")?.[2])
    expect(flattenText(harness.renderDialog("storage-backup-setup")))
      .toContain("Backup started in backups/nightly.")
    expect(flattenText(harness.renderDialog("storage-backup-setup"))).not.toContain("C:\\private\\opencode")
    expect(flattenText(harness.renderDialog("storage-backup-setup"))).not.toContain("backup-destination-token")
    expect(JSON.stringify(harness.calls)).not.toMatch(/[A-Z]:\\\\/)
  })

  it("fails closed for an outside-workspace folder and hides server paths in backup failures", async () => {
    for (const relativePath of [null, "", "C:\\outside\\secret"]) {
      const outside = createHarness({
        selectedPath: "C:\\outside\\secret",
        relativePath,
      })
      await outside.settle()
      pressButton(outside.renderPanel("storage-management"), "Create a backup")
      pressButton(outside.renderDialog("storage-backup-setup"), "Choose backup folder")
      await outside.settle()
      expect(flattenText(outside.renderDialog("storage-backup-setup"))).toContain(
        "Choose a folder inside the active workspace.",
      )
      expect(flattenText(outside.renderDialog("storage-backup-setup"))).not.toContain("C:\\outside")
      expect(outside.calls.some((call) => call[1] === "backupDestination")).toBe(false)
      expect(JSON.stringify(outside.calls)).not.toMatch(/[A-Z]:\\\\/)
    }

    const failed = createHarness({
      errorMessages: { backupDestination: "Could not validate C:\\private\\opencode\\secret" },
    })
    failed.failMethod("backupDestination", "Could not validate C:\\private\\opencode\\secret")
    await failed.settle()
    pressButton(failed.renderPanel("storage-management"), "Create a backup")
    pressButton(failed.renderDialog("storage-backup-setup"), "Choose backup folder")
    await failed.settle()
    const error = flattenText(failed.renderDialog("storage-backup-setup"))
    expect(error).toContain("Could not load data from the local OpenCode server.")
    expect(error).not.toContain("C:\\private\\opencode")
    expect(failed.calls.find((call) => call[1] === "backupDestination")?.[2])
      .toEqual({ workspaceRelativePath: "backups" })
    expect(JSON.stringify(failed.calls)).not.toMatch(/[A-Z]:\\\\/)

    const staleEstimate = createHarness()
    await staleEstimate.settle()
    pressButton(staleEstimate.renderPanel("storage-management"), "Create a backup")
    pressButton(staleEstimate.renderDialog("storage-backup-setup"), "Choose backup folder")
    await staleEstimate.settle()
    pressButton(staleEstimate.renderDialog("storage-backup-setup"), "Estimate backup")
    await staleEstimate.settle()
    staleEstimate.failMethod("backupEstimate", "Estimate failed at C:\\private\\opencode\\secret")
    pressButton(staleEstimate.renderDialog("storage-backup-setup"), "Estimate backup")
    await staleEstimate.settle()
    const staleText = flattenText(staleEstimate.renderDialog("storage-backup-setup"))
    expect(staleText).toContain("This estimate is out of date.")
    expect(staleText).toContain("Could not load data from the local OpenCode server.")
    expect(staleText).not.toContain("C:\\private\\opencode")
    const start = findNodes(staleEstimate.renderDialog("storage-backup-setup"), (node) => node.type === "button")
      .find((node) => node.props.text === "Start backup")
    expect(start.props.disabled).toBe(true)
    expect(JSON.stringify(staleEstimate.calls)).not.toMatch(/[A-Z]:\\\\/)
  })

  it("loads analytics, filters by provider and session, and accepts rapid range changes", async () => {
    const harness = createHarness()
    await harness.settle()
    harness.focusPanel("provider-analytics")
    await harness.settle()

    const panel = harness.renderPanel("provider-analytics")
    expect(flattenText(panel)).toContain("Detailed usage")
    expect(flattenText(panel)).toContain("$1.25")
    expect(flattenText(panel)).toContain("2 unpriced tokens")
    expect(flattenText(panel)).toContain("gpt-4.1")

    const range = findNodes(panel, (node) => node.type === "select")
      .find((node) => node.props.label === "Period")
    range.props.onChange({ value: "30d" })
    range.props.onChange({ value: "90d" })
    await harness.settle()
    expect(harness.calls.filter((call) => call[1] === "analytics").map((call) => call[2].range))
      .toContain("90d")

    const updated = harness.renderPanel("provider-analytics")
    const selectedRange = findNodes(updated, (node) => node.type === "select")
      .find((node) => node.props.label === "Period")
    expect(selectedRange.props.value).toBe("90d")
    const provider = findNodes(updated, (node) => node.type === "select")
      .find((node) => node.props.label === "Provider")
    provider.props.onChange({ value: "openai" })
    const providerFiltered = harness.renderPanel("provider-analytics")
    expect(flattenText(providerFiltered)).not.toContain("Daily activity is not separated by provider.")
    const session = findNodes(updated, (node) => node.type === "select")
      .find((node) => node.props.label === "Session and subagents")
    session.props.onChange({ value: "session-1" })
    await harness.settle()
    expect(harness.calls.some((call) => call[1] === "analytics" && call[2].sessionID === "session-1"))
      .toBe(true)
  })

  it("persists provider visibility preferences in the declared plugin store", async () => {
    const harness = createHarness()
    await harness.settle()

    const tree = harness.renderSettings()
    const providerSwitch = findNodes(tree, (node) => node.type === "switch")
      .find((node) => node.props.label === "Show OpenAI in the composer summary")
    expect(providerSwitch?.props.checked).toBe(true)
    providerSwitch.props.onChange({ checked: false })

    expect(harness.preferenceWrites).toHaveLength(1)
    expect(harness.preferenceValue.current.excludedProviderIDs).toEqual(["openai"])
    const refreshed = findNodes(harness.renderSettings(), (node) => node.type === "switch")
      .find((node) => node.props.label === "Show OpenAI in the composer summary")
    expect(refreshed.props.checked).toBe(false)
  })

  it("offers manual provider refresh after data has loaded and preserves last-good settings on failure", async () => {
    const harness = createHarness()
    await harness.settle()

    const initial = harness.renderSettings()
    const refresh = findNodes(initial, (node) => node.type === "button")
      .find((node) => node.props.text === "Refresh")
    expect(refresh).toBeDefined()
    expect(findNodes(initial, (node) => node.type === "switch")
      .some((node) => node.props.label === "Show OpenAI in the composer summary")).toBe(true)

    await refresh.props.onPress()
    expect(harness.calls.filter((call) => call[1] === "read").at(-1)[2]).toEqual({ fresh: true })

    harness.failMethod("read", "temporary provider refresh failure")
    await refresh.props.onPress()
    await harness.settle()
    const afterFailure = harness.renderSettings()
    expect(flattenText(afterFailure)).toContain("Could not load data from the local OpenCode server.")
    expect(findNodes(afterFailure, (node) => node.type === "switch")
      .some((node) => node.props.label === "Show OpenAI in the composer summary")).toBe(true)
    expect(findNodes(afterFailure, (node) => node.type === "button")
      .some((node) => node.props.text === "Refresh")).toBe(true)
  })

  it("confirms provider failover writes and orders accounts by known quota and plan", async () => {
    const harness = createHarness()
    await harness.settle()

    const tree = harness.renderSettings()
    expect(flattenText(tree)).toContain("This host cannot bind an isolated account switch")
    const accountSwitch = findNodes(tree, (node) => node.type === "switch")
      .find((node) => node.props.label === "Switch to another account for OpenAI")
    expect(accountSwitch?.props.disabled).toBe(false)
    await accountSwitch.props.onChange({ checked: true })
    await harness.settle()

    expect(harness.confirmationCalls[0]).toMatchObject({
      confirmLabel: "Switch to another account for openai",
      cancelLabel: "Cancel",
      destructive: false,
    })
    expect(harness.confirmationCalls[0].body).toContain("Other sessions")
    const write = harness.calls.find((call) => call[1] === "failoverWrite")
    expect(write[2].policy).toMatchObject({
      providerID: "openai",
      accountSwitchEnabled: true,
      accountOrder: ["account-plus", "account-free", "account-active"],
    })
    expect(flattenText(harness.renderSettings())).toContain("Failover settings saved.")
  })

  it("requires confirmation before saving a preset that can switch a session model", async () => {
    const harness = createHarness()
    await harness.settle()

    const tree = harness.renderSettings()
    const mode = findNodes(tree, (node) => node.type === "select")
      .find((node) => node.props.label === "When OpenAI reaches its limit")
    mode.props.onChange({ value: "preset" })
    const pending = harness.renderSettings()
    const destination = findNodes(pending, (node) => node.type === "select")
      .find((node) => node.props.label === "Destination model for OpenAI")
    destination.props.onChange({ value: "openai|gpt-4.1" })
    await harness.settle()

    expect(harness.confirmationCalls[0].body).toContain("switch to OpenAI · GPT-4.1 automatically")
    expect(harness.confirmationCalls[0].body).toContain("work already in progress is not resent")
    expect(harness.calls.find((call) => call[1] === "failoverWrite")?.[2].policy)
      .toMatchObject({
        providerID: "openai",
        fallbackMode: "preset",
        destination: { providerID: "openai", modelID: "gpt-4.1" },
      })
  })

  it("keeps a pending preset choice across a Settings page remount", async () => {
    const harness = createHarness()
    await harness.settle()

    const mode = findNodes(harness.renderSettings(), (node) => node.type === "select")
      .find((node) => node.props.label === "When OpenAI reaches its limit")
    mode.props.onChange({ value: "preset" })

    const remounted = harness.remountSettings()
    const remountedMode = findNodes(remounted, (node) => node.type === "select")
      .find((node) => node.props.label === "When OpenAI reaches its limit")
    expect(remountedMode.props.value).toBe("preset")
    expect(harness.calls.some((call) => call[1] === "failoverWrite")).toBe(false)
  })

  it("revalidates the exact saved destination after catalog and provider refreshes without substituting a model", async () => {
    const savedDestination = { providerID: "openai", modelID: "gpt-4.1-mini" }
    const harness = createHarness({
      policies: [{
        version: 1,
        providerID: "openai",
        accountSwitchEnabled: false,
        accountOrder: [],
        pauseScheduledPrompts: false,
        fallbackMode: "preset",
        destination: savedDestination,
      }],
      models: [
        { providerId: "openai", modelId: "gpt-4.1", name: "GPT-4.1", providerName: "OpenAI" },
      ],
    })
    await harness.settle()

    const assertExactUnavailableDestination = (tree: any, catalogModelID: string) => {
      expect(flattenText(tree)).toContain("The saved model is not in the current catalog.")
      const destination = findNodes(tree, (node) => node.type === "select")
        .find((node) => node.props.label === "Destination model for OpenAI")
      expect(destination.props.value).toBe("openai|gpt-4.1-mini")
      expect(destination.props.options.map((option: any) => option.value)).toEqual([`openai|${catalogModelID}`])
    }
    assertExactUnavailableDestination(harness.renderSettings(), "gpt-4.1")

    harness.setModels([
      { providerId: "openai", modelId: "gpt-4.1-nano", name: "GPT-4.1 Nano", providerName: "OpenAI" },
    ])
    assertExactUnavailableDestination(harness.renderSettings(), "gpt-4.1-nano")

    const refresh = findNodes(harness.renderSettings(), (node) => node.type === "button")
      .find((node) => node.props.text === "Refresh")
    await refresh.props.onPress()
    assertExactUnavailableDestination(harness.renderSettings(), "gpt-4.1-nano")
    expect(harness.calls.some((call) => call[1] === "failoverWrite")).toBe(false)

    harness.setModels([
      { providerId: savedDestination.providerID, modelId: savedDestination.modelID, name: "GPT-4.1 Mini", providerName: "OpenAI" },
    ])
    const available = harness.renderSettings()
    const destination = findNodes(available, (node) => node.type === "select")
      .find((node) => node.props.label === "Destination model for OpenAI")
    expect(destination.props.value).toBe("openai|gpt-4.1-mini")
    expect(destination.props.options.map((option: any) => option.value)).toEqual(["openai|gpt-4.1-mini"])
    expect(flattenText(available)).not.toContain("The saved model is not in the current catalog.")
  })

  it("keeps scheduled-prompt quota preflight as a saved policy, not a settings-side preflight call", async () => {
    const harness = createHarness({
      policies: [{
        version: 1,
        providerID: "openai",
        accountSwitchEnabled: false,
        accountOrder: [],
        pauseScheduledPrompts: false,
        fallbackMode: "stop",
      }],
    })
    await harness.settle()

    const pause = findNodes(harness.renderSettings(), (node) => node.type === "switch")
      .find((node) => node.props.label === "Pause scheduled prompts for OpenAI")
    await pause.props.onChange({ checked: true })
    await harness.settle()

    expect(harness.calls.find((call) => call[1] === "failoverWrite")?.[2].policy)
      .toMatchObject({ providerID: "openai", pauseScheduledPrompts: true })
    expect(harness.calls.some((call) => call[1] === "failoverPrepareScheduled")).toBe(false)
  })

  it("writes storage retention and report-only schedules without enabling destructive operations", async () => {
    const harness = createHarness()
    await harness.settle()

    pressButton(harness.renderSettings(), "Show retention settings")
    const tree = harness.renderSettings()
    const retention = findNodes(tree, (node) => node.type === "select")
      .find((node) => node.props.label === "Log retention (days)")
    retention.props.onChange({ value: "90" })
    await harness.settle()
    expect(harness.calls.find((call) => call[1] === "settingsWrite")?.[2].settings)
      .toMatchObject({ version: 1, logDays: 90 })

    pressButton(harness.renderSettings(), "Show schedule settings")
    const scheduleSwitch = findNodes(harness.renderSettings(), (node) => node.type === "switch")
      .find((node) => node.props.label === "Run scheduled cleanup")
    scheduleSwitch.props.onChange({ checked: true })
    await harness.settle()
    expect(harness.calls.find((call) => call[1] === "scheduleWrite")?.[2].schedule)
      .toMatchObject({ enabled: true, mode: "report" })
    expect(harness.confirmationCalls).toHaveLength(0)
    pressButton(harness.renderSettings(), "Show run history")
    expect(flattenText(harness.renderSettings())).toContain("items planned")
    expect(harness.calls.every((call) => !["cleanupExecute", "backupStart"].includes(call[1]))).toBe(true)
  })

  it("keeps schedule defaults safe and restores report/auto and weekly controls without running cleanup", async () => {
    const harness = createHarness()
    await harness.settle()

    pressButton(harness.renderSettings(), "Show schedule settings")
    let tree = harness.renderSettings()
    const categoryLabels = [
      "Abandoned staging installs",
      "Surplus plugin generations",
      "Unreferenced plugin caches",
      "Aged tool output",
      "Old or oversized logs",
    ]
    const mode = findNodes(tree, (node) => node.type === "select")
      .find((node) => node.props.label === "Mode")
    expect(mode.props.value).toBe("report")
    expect(mode.props.disabled).toBe(false)
    expect(mode.props.options.map((option: any) => option.value)).toEqual(["report", "auto"])

    const categories = findNodes(tree, (node) => node.type === "switch")
      .filter((node) => categoryLabels.includes(node.props.label))
    expect(categories.map((node) => node.props.label)).toEqual(categoryLabels)
    expect(categories.every((node) => node.props.checked === false && node.props.disabled === true)).toBe(true)
    for (const label of categoryLabels) {
      const row = findNodes(tree, (node) => node.type === "settingsRow")
        .find((node) => node.props.title === label)
      expect(row?.props.description).toBe(english["storage.schedule.autoUnavailable"])
    }

    let enabled = findNodes(tree, (node) => node.type === "switch")
      .find((node) => node.props.label === "Run scheduled cleanup")
    expect(enabled?.props.checked).toBe(false)
    expect(enabled?.props.disabled).toBe(false)
    await enabled.props.onChange({ checked: true })
    await harness.settle()
    expect(harness.calls.filter((call) => call[1] === "scheduleWrite").at(-1)[2].schedule)
      .toMatchObject({
        enabled: true,
        mode: "report",
        categories: { staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
      })

    tree = harness.renderSettings()
    const editableMode = findNodes(tree, (node) => node.type === "select")
      .find((node) => node.props.label === "Mode")
    editableMode.props.onChange({ value: "auto" })
    await harness.settle()
    expect(harness.calls.filter((call) => call[1] === "scheduleWrite").at(-1)[2].schedule)
      .toMatchObject({
        enabled: true,
        mode: "auto",
        categories: { staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
      })

    tree = harness.renderSettings()
    enabled = findNodes(tree, (node) => node.type === "switch")
      .find((node) => node.props.label === "Run scheduled cleanup")
    expect(enabled.props.disabled).toBe(false)
    await enabled.props.onChange({ checked: false })
    await harness.settle()
    tree = harness.renderSettings()
    enabled = findNodes(tree, (node) => node.type === "switch")
      .find((node) => node.props.label === "Run scheduled cleanup")
    expect(enabled.props.checked).toBe(false)
    expect(enabled.props.disabled).toBe(false)
    await enabled.props.onChange({ checked: true })
    await harness.settle()
    expect(harness.calls.filter((call) => call[1] === "scheduleWrite").at(-1)[2].schedule)
      .toMatchObject({ enabled: true, mode: "auto" })
    expect(harness.confirmationCalls).toHaveLength(0)
    expect(harness.calls.some((call) => ["cleanupExecute", "backupStart"].includes(call[1]))).toBe(false)
  })

  it("allows editing an existing automatic schedule while gating each category on preview history", async () => {
    const harness = createHarness({
      schedule: {
        version: 1,
        enabled: true,
        mode: "auto",
        categories: { staging: true, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
        previewSeen: { staging: true, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
        lastRunAt: 1_700_000_000_000,
      },
    })
    await harness.settle()

    pressButton(harness.renderSettings(), "Show schedule settings")
    let tree = harness.renderSettings()
    expect(flattenText(tree)).not.toContain("Automatic deletion is configured")
    const categoryLabels = [
      "Abandoned staging installs",
      "Surplus plugin generations",
      "Unreferenced plugin caches",
      "Aged tool output",
      "Old or oversized logs",
    ]
    const categories = findNodes(tree, (node) => node.type === "switch")
      .filter((node) => categoryLabels.includes(node.props.label))
    expect(categories.map((node) => node.props.label)).toEqual(categoryLabels)
    expect(categories.map((node) => [node.props.checked, node.props.disabled])).toEqual([
      [true, false],
      [false, true],
      [false, true],
      [false, true],
      [false, true],
    ])
    for (const label of categoryLabels.slice(1)) {
      const row = findNodes(tree, (node) => node.type === "settingsRow")
        .find((node) => node.props.title === label)
      expect(row?.props.description).toBe(english["storage.schedule.autoUnavailable"])
    }

    const switches = findNodes(tree, (node) => node.type === "switch")
    const mode = findNodes(tree, (node) => node.type === "select")
      .find((node) => node.props.label === "Mode")
    expect(mode.props.value).toBe("auto")
    expect(mode.props.disabled).toBe(false)
    expect(mode.props.options.map((option: any) => option.value)).toEqual(["report", "auto"])
    const unpreviewed = categories[1]
    unpreviewed.props.onChange({ checked: true })
    await harness.settle()
    expect(harness.calls.some((call) => call[1] === "scheduleWrite")).toBe(false)

    categories[0].props.onChange({ checked: false })
    await harness.settle()
    expect(harness.calls.find((call) => call[1] === "scheduleWrite")?.[2].schedule)
      .toMatchObject({
        mode: "auto",
        enabled: true,
        categories: { staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
        previewSeen: { staging: true, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
        lastRunAt: 1_700_000_000_000,
      })
    tree = harness.renderSettings()
    const staging = findNodes(tree, (node) => node.type === "switch")
      .find((node) => node.props.label === "Abandoned staging installs")
    expect(staging.props.checked).toBe(false)
    expect(staging.props.disabled).toBe(false)
    staging.props.onChange({ checked: true })
    await harness.settle()
    expect(harness.calls.filter((call) => call[1] === "scheduleWrite").at(-1)[2].schedule)
      .toMatchObject({
        categories: { staging: true, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
        previewSeen: { staging: true, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
        lastRunAt: 1_700_000_000_000,
      })
    tree = harness.renderSettings()
    const editableMode = findNodes(tree, (node) => node.type === "select")
      .find((node) => node.props.label === "Mode")
    editableMode.props.onChange({ value: "report" })
    await harness.settle()
    expect(harness.calls.filter((call) => call[1] === "scheduleWrite").at(-1)[2].schedule)
      .toMatchObject({ mode: "report", enabled: true })
    expect(harness.confirmationCalls).toHaveLength(0)
    expect(harness.calls.some((call) => ["cleanupExecute", "backupStart"].includes(call[1]))).toBe(false)
  })

  it("shows schedule-write busy and failure feedback while preserving the last saved value", async () => {
    const harness = createHarness({
      failMethods: ["scheduleWrite"],
      schedule: {
        version: 1,
        enabled: false,
        mode: "report",
        categories: { staging: false, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
        previewSeen: { staging: true, generations: false, "orphan-keys": false, "tool-output": false, logs: false },
        lastRunAt: null,
      },
    })
    await harness.settle()
    pressButton(harness.renderSettings(), "Show schedule settings")

    let enabled = findNodes(harness.renderSettings(), (node) => node.type === "switch")
      .find((node) => node.props.label === "Run scheduled cleanup")
    enabled.props.onChange({ checked: true })
    let tree = harness.renderSettings()
    enabled = findNodes(tree, (node) => node.type === "switch")
      .find((node) => node.props.label === "Run scheduled cleanup")
    expect(enabled.props.disabled).toBe(true)
    expect(flattenText(tree)).toContain("Saving storage settings…")

    await harness.settle()
    tree = harness.renderSettings()
    enabled = findNodes(tree, (node) => node.type === "switch")
      .find((node) => node.props.label === "Run scheduled cleanup")
    expect(enabled.props.checked).toBe(false)
    expect(enabled.props.disabled).toBe(false)
    expect(flattenText(tree)).toContain("Could not save the schedule. Showing the last saved settings.")
    expect(harness.calls.filter((call) => call[1] === "scheduleWrite")).toHaveLength(1)
  })

  it("unlocks only categories observed by a manual cleanup preview without executing cleanup", async () => {
    const harness = createHarness({
      cleanupItems: [{
        id: "cleanup-tool-output",
        category: "tool-output",
        reason: "tool-output-aged",
        bytes: 2048,
        ageMs: 30 * 24 * 60 * 60 * 1000,
        path: "C:\\private\\opencode\\secret-output.json",
      }],
    })
    await harness.settle()

    pressButton(harness.renderSettings(), "Show schedule settings")
    let categories = findNodes(harness.renderSettings(), (node) => node.type === "switch")
    const category = () => categories.find((node) => node.props.label === "Aged tool output")
    expect(category()?.props.disabled).toBe(true)

    pressButton(harness.renderPanel("storage-management"), "Review cleanup")
    await harness.settle()
    categories = findNodes(harness.renderSettings(), (node) => node.type === "switch")
    expect(category()?.props.checked).toBe(false)
    expect(category()?.props.disabled).toBe(false)
    expect(categories.find((node) => node.props.label === "Abandoned staging installs")?.props.disabled).toBe(true)
    expect(harness.calls.some((call) => ["cleanupExecute", "backupStart"].includes(call[1]))).toBe(false)
    expect(harness.confirmationCalls).toHaveLength(0)
  })

  it("keeps the last settings and explains a rejected storage write", async () => {
    const harness = createHarness({ failMethods: ["settingsWrite"] })
    await harness.settle()
    pressButton(harness.renderSettings(), "Show retention settings")
    const retention = findNodes(harness.renderSettings(), (node) => node.type === "select")
      .find((node) => node.props.label === "Log retention (days)")
    retention.props.onChange({ value: "90" })
    await harness.settle()

    const tree = harness.renderSettings()
    expect(flattenText(tree)).toContain("Could not save. Showing the last saved settings.")
    const persisted = findNodes(tree, (node) => node.type === "select")
      .find((node) => node.props.label === "Log retention (days)")
    expect(persisted.props.value).toBe("30")
  })
})
