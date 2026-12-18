import { createRequire } from "node:module"
import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it, vi } from "vitest"

const require = createRequire(import.meta.url)
const runtimeModule = require("../gui/runtime/scheduled-prompts/main.js")
const source = readFileSync(new URL("../gui/app-setup.js", import.meta.url), "utf8")
const nativeClientSource = readFileSync(new URL("../gui/native-client.js", import.meta.url), "utf8")
const helperSource = "fixed storage helper source"
const task = {
  id: "legacy-task-1",
  title: "Imported schedule",
  promptRef: { promptId: "saved-prompt", variables: { person: "Ada" } },
  serverID: "server-1",
  targetSessionID: "session-1",
  destination: "task",
  busyPolicy: "idle-only",
  schedule: { type: "interval", minutes: 30 },
  status: "active",
  nextDueAt: 90_000,
  createdAt: 42,
  taskSessionID: "task-session",
  history: [{ at: 1_000, status: "completed", reason: "legacy-run", sessionID: "old-session" }],
}
const fingerprint = `sha256:${"a".repeat(64)}`
const backupFingerprint = `sha256:${"b".repeat(64)}`

function isRecordForTest(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function loadNativeClient() {
  const module = { exports: {} as Record<string, any> }
  runInNewContext(nativeClientSource, {
    module,
    exports: module.exports,
    URL,
    TextEncoder,
    ArrayBuffer,
    Uint8Array,
  })
  return module.exports
}

const nativeClientModule = loadNativeClient()

function loadSetup() {
  const module = { exports: {} as Record<string, any> }
  runInNewContext(source, {
    module,
    exports: module.exports,
    require: (id: string) => {
      if (id === "./native-client") return nativeClientModule
      if (id === "./storage-helper") return { script: helperSource }
      if (id === "./runtime/scheduled-prompts/main") return runtimeModule
      throw new Error(`Unexpected dependency: ${id}`)
    },
  })
  return module.exports.createAppSetup as (dependencies?: Record<string, any>) => (ctx: any) => void
}

function createHost(options: {
  process?: (spec: Record<string, any>) => Promise<Record<string, any>>
  tasks?: unknown[]
  taskStore?: Record<string, unknown>
  settings?: Record<string, unknown>
  providerPreferences?: Record<string, unknown>
  importMarker?: Record<string, unknown>
  loadClient?: () => Promise<unknown>
  scheduledRuntime?: Record<string, any>
  onStoreWrite?: (name: string, value: unknown) => void
} = {}) {
  const contracts = new Map<string, any>()
  const values = new Map<string, any>()
  const memoryValues = new Map<string, any>()
  const processCalls: Record<string, any>[] = []
  const serverRequests: any[][] = []
  const serverRpcCalls: any[][] = []
  const clientFactoryOptions: Record<string, any>[] = []
  const timers = { setInterval: vi.fn(() => 1), clearInterval: vi.fn() }
  let disposeCallback: (() => void) | undefined
  const server = {
    RequestAsync: vi.fn(async (...args: any[]) => {
      serverRequests.push(args)
      return { ok: true, status: 200, json: { data: [], cursor: {} }, text: "{\"data\":[],\"cursor\":{}}" }
    }),
    RpcAsync: vi.fn(async (...args: any[]) => {
      serverRpcCalls.push(args)
      return { ok: true, status: 200, json: { pause: false }, text: "{\"pause\":false}" }
    }),
  }
  const store = {
    Value(name: string, initial: unknown) {
      if (!values.has(name)) {
        let current = structuredClone(initial)
        const writes: unknown[] = []
        values.set(name, {
          Get: () => current,
          Set: (value: unknown) => {
            options.onStoreWrite?.(name, value)
            current = structuredClone(value)
            writes.push(structuredClone(value))
          },
          writes,
        })
      }
      return values.get(name)
    },
    Memory(name: string, initial: unknown) {
      if (!memoryValues.has(name)) {
        let current = structuredClone(initial)
        const listeners = new Set<(value: unknown) => void>()
        memoryValues.set(name, {
          Get: () => current,
          Set: (value: unknown) => {
            current = structuredClone(value)
            for (const listener of [...listeners]) listener(current)
          },
          Changed: {
            Connect(listener: (value: unknown) => void) {
              listeners.add(listener)
              return { Disconnect: () => listeners.delete(listener) }
            },
          },
        })
      }
      return memoryValues.get(name)
    },
  }
  if (options.taskStore) store.Value("scheduled-tasks.v1", options.taskStore)
  else if (options.tasks) store.Value("scheduled-tasks.v1", { tasks: options.tasks })
  if (options.settings) store.Value("meeting-capture.settings.v1", options.settings)
  if (options.providerPreferences) {
    store.Value("provider-usage.excluded-providers.v1", options.providerPreferences)
  }
  if (options.importMarker) store.Value("legacy-import.v1", options.importMarker)

  const process = {
    RunAsync: vi.fn(async (spec: Record<string, any>) => {
      processCalls.push(spec)
      if (options.process) return options.process(spec)
      const request = JSON.parse(spec.stdin)
      const result = request.operation === "prompt-list"
        ? { ok: true, operation: "prompt-list", status: "ready", prompts: [{ id: "local", body: "LOCAL PRIVATE PROMPT" }], issues: [] }
        : { ok: true, operation: request.operation, status: "ready" }
      return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
    }),
  }
  const ctx = {
    GetService(name: string) {
      return ({
        Contracts: {
          Provide(id: string, value: unknown) {
            contracts.set(id, value)
            return { Withdraw: vi.fn() }
          },
        },
        Store: store,
        App: { PluginDataDir: () => "C:\\synthetic\\plugin-data" },
        Process: process,
        Server: server,
        Servers: { List: () => [{ key: "server-1", name: "Synthetic" }, { key: "local", name: "Local" }] },
      } as Record<string, unknown>)[name]
    },
    Disposing: {
      Connect(callback: () => void) {
        disposeCallback = callback
        return { Disconnect: vi.fn() }
      },
    },
  }
  const setup = loadSetup()({
    loadClient: options.loadClient ?? (async () => ({
      OpenCode: {
        make: (clientOptions: Record<string, any>) => {
          clientFactoryOptions.push(clientOptions)
          return {
            session: {
              list: async () => {
                const response = await clientOptions.fetch("http://opencode.invalid/session", { method: "GET" })
                return response.json()
              },
              get: async ({ sessionID }: { sessionID: string }) => ({ id: sessionID }),
              active: async () => ({}),
              inbox: { list: async () => [] },
              form: { list: async () => [] },
              prompt: async () => ({}),
            },
            permission: { list: async () => [] },
          }
        },
      },
    })),
    createNativeClient: nativeClientModule.createNativeClient,
    helperSource,
    scheduledRuntime: runtimeModule,
    ...(options.scheduledRuntime ? { scheduledRuntime: options.scheduledRuntime } : {}),
    timers,
    now: () => 8_000,
  })(ctx)

  return {
    contracts,
    values,
    memoryValues,
    process,
    processCalls,
    server,
    serverRequests,
    serverRpcCalls,
    clientFactoryOptions,
    timers,
    dispose: () => disposeCallback?.(),
  }
}

function expectNoStoreWrites(host: ReturnType<typeof createHost>) {
  for (const name of [
    "scheduled-tasks.v1",
    "meeting-capture.settings.v1",
    "provider-usage.excluded-providers.v1",
    "legacy-import.v1",
  ]) {
    expect(host.values.get(name).writes).toEqual([])
  }
}

function syntheticImportResult(operation: string) {
  if (operation === "preview") {
    return {
      ok: true,
      operation,
      status: "ready",
      counts: { prompts: 1, meetingFiles: 2, databaseRows: 2 },
      conflicts: 0,
      fingerprint,
      sources: {
        integratedState: {
          status: "ready",
          scheduledTasks: { status: "present", count: 1 },
          meetingSettings: { status: "present" },
          providerUsage: { status: "present", count: 2 },
        },
      },
    }
  }
  if (operation === "backup") {
    return { ok: true, operation, status: "backup-created", fingerprint }
  }
  if (operation === "verify-backup") {
    return { ok: true, operation, status: "verified", fingerprint, backupFingerprint }
  }
  if (operation === "read-import-state") {
    return {
      ok: true,
      operation,
      status: "ready",
      fingerprint,
      state: syntheticImportResult("import").state,
    }
  }
  if (operation === "import") {
    return {
      ok: true,
      operation,
      status: "imported",
      fingerprint,
      counts: { copied: 3, identical: 0 },
      sources: {
        integratedState: {
          scheduledTasks: { status: "present", count: 1 },
          meetingSettings: { status: "present" },
          providerUsage: { status: "present", count: 2 },
        },
      },
      state: {
        "scheduled-tasks.v1": { tasks: [task] },
          "meeting-capture.settings.v1": {
          settings: {
            audioHelperPath: "C:/untrusted/audio.exe",
            sttHelperPath: "C:/untrusted/stt.exe",
            sttModel: "local-model",
            retentionDays: 30,
            promptRefs: { minutes: "saved-prompt" },
            armed: true,
          },
        },
        "plugin.opencode-toolkit.providerUsage": {
          excludedProviderIDs: ["provider-a", "provider-b"],
        },
      },
    }
  }
  throw new Error(`Unexpected helper operation: ${operation}`)
}

async function completeImport(localData: any, paths: Record<string, string>) {
  await localData.import.preview(paths)
  await localData.import.backup(paths)
  await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })
  return localData.import.import({ ...paths, confirmed: true })
}

describe("native app setup contracts", () => {
  it("provides recoverable contracts immediately and invokes only fixed no-shell Process requests", async () => {
    let releaseClient!: (value: unknown) => void
    const clientReady = new Promise<unknown>((resolve) => { releaseClient = resolve })
    const host = createHost({ loadClient: () => clientReady })
    const scheduled = host.contracts.get("opencode-toolkit.scheduled-prompts")
    const localData = host.contracts.get("opencode-toolkit.local-data")

    expect(scheduled).toEqual(expect.objectContaining({
      list: expect.any(Function),
      sessions: expect.any(Function),
      savedPrompts: expect.any(Function),
      add: expect.any(Function),
      update: expect.any(Function),
      pause: expect.any(Function),
      remove: expect.any(Function),
      runNow: expect.any(Function),
      convertLegacy: expect.any(Function),
    }))
    expect(localData.prompts.list).toEqual(expect.any(Function))
    expect(host.timers.setInterval).not.toHaveBeenCalled()

    const listing = scheduled.list()
    releaseClient({
      OpenCode: {
        make: (clientOptions: Record<string, any>) => {
          host.clientFactoryOptions.push(clientOptions)
          return {
            session: {
              list: async () => {
                const response = await clientOptions.fetch("http://opencode.invalid/session", { method: "GET" })
                return response.json()
              },
            },
          }
        },
      },
    })
    await expect(listing).resolves.toEqual([])
    expect(host.timers.setInterval).toHaveBeenCalledTimes(1)

    await expect(localData.prompts.list()).resolves.toMatchObject({
      prompts: [{ id: "local", body: "LOCAL PRIVATE PROMPT" }],
    })
    const call = host.processCalls[0]
    expect(call).toMatchObject({
      program: "node",
      args: ["-e", helperSource],
      stdin: JSON.stringify({
        operation: "prompt-list",
        pluginDataDir: "C:\\synthetic\\plugin-data",
      }),
      timeout: 300,
      encoding: "utf8",
    })
    expect(call).not.toHaveProperty("shell")
    expect(call).not.toHaveProperty("cwd")
    expect(call).not.toHaveProperty("env")
    expect(host.serverRpcCalls).toEqual([])
    host.dispose()
    expect(host.timers.clearInterval).toHaveBeenCalledWith(1)
  })

  it("bridges scheduled-run invalidation ephemerally without forwarding event content", async () => {
    let onRun: ((event: Record<string, unknown>) => void) | undefined
    const scheduledRuntime = {
      ...runtimeModule,
      createScheduledPromptsMain: vi.fn((dependencies: Record<string, any>) => {
        onRun = dependencies.onRun
        return {
          list: () => [],
          sessions: async () => [],
          savedPrompts: async () => [],
          add: async (input: unknown) => input,
          update: async (input: unknown) => input,
          convertLegacy: async (input: unknown) => input,
          remove: async () => undefined,
          pause: async () => undefined,
          runNow: async () => ({ status: "queued" }),
          dispose: vi.fn(),
        }
      }),
    }
    const host = createHost({ scheduledRuntime })
    for (let index = 0; index < 12; index += 1) await Promise.resolve()

    expect(onRun).toEqual(expect.any(Function))
    onRun?.({
      taskID: "task-1",
      title: "Synthetic task",
      status: "failed",
      reason: "execution-error",
      sessionID: "session-1",
      prompt: "PRIVATE PROMPT BODY",
      transcript: "PRIVATE TRANSCRIPT",
    })

    const signal = host.memoryValues.get("scheduled-run-event.v1")
    expect(signal).toBeDefined()
    expect(signal.Get()).toEqual({ sequence: 1 })
    expect(JSON.stringify(signal.Get())).not.toContain("PRIVATE PROMPT BODY")
    expect(JSON.stringify(signal.Get())).not.toContain("PRIVATE TRANSCRIPT")
    host.dispose()
  })

  it("imports locally with a fingerprint marker, pausing tasks and disarming capture", async () => {
    const storeWrites: string[] = []
    const host = createHost({
      onStoreWrite: (name) => { storeWrites.push(name) },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        const result = syntheticImportResult(request.operation)
        return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
      },
    })
    const scheduled = host.contracts.get("opencode-toolkit.scheduled-prompts")
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }

    const result = await completeImport(localData, paths)
    expect(result).toEqual({
      ok: true,
      operation: "import",
      status: "imported",
      counts: {
        copied: 3,
        identical: 0,
        tasks: 1,
        meetingSettings: 1,
        providerPreferences: 2,
      },
      fingerprint,
    })
    expect(JSON.stringify(result)).not.toContain("untrusted")

    const tasks = await scheduled.list()
    expect(tasks).toEqual([{
      ...task,
      status: "paused",
      tags: [],
    }])
    expect(host.values.get("scheduled-tasks.v1").Get().tasks[0]).toMatchObject({
      id: "legacy-task-1",
      status: "paused",
      promptRef: task.promptRef,
      history: task.history,
      taskSessionID: "task-session",
    })
    expect(host.values.get("scheduled-tasks.v1").Get().legacyImportFingerprint).toBe(fingerprint)
    expect(host.values.get("scheduled-tasks.v1").Get().legacyImportAt).toEqual(expect.any(Number))
    expect(host.values.get("meeting-capture.settings.v1").Get().settings).toMatchObject({
      audioHelperPath: "C:/untrusted/audio.exe",
      armed: false,
    })
    expect(host.values.get("provider-usage.excluded-providers.v1").Get())
      .toEqual({ excludedProviderIDs: ["provider-a", "provider-b"] })
    expect(host.values.get("legacy-import.v1").Get().imports).toEqual([
      expect.objectContaining({ fingerprint, status: "complete" }),
    ])
    expect(storeWrites.indexOf("legacy-import.v1"))
      .toBeLessThan(storeWrites.indexOf("scheduled-tasks.v1"))

    await completeImport(localData, paths)
    expect(host.processCalls.filter((call) => JSON.parse(call.stdin).operation === "import")).toHaveLength(1)
    expect(host.serverRpcCalls).toEqual([])
    expect(host.processCalls.every((call) =>
      call.program === "node" && call.args[0] === "-e" && call.args[1] === helperSource)).toBe(true)
    host.dispose()
  })

  it("resumes a pending import after restart when the task Store records the same source fingerprint", async () => {
    const importedTask = { ...task, status: "paused", tags: [] }
    const host = createHost({
      taskStore: {
        tasks: [importedTask],
        legacyImportFingerprint: fingerprint,
        legacyImportAt: 1_700_000_000_000,
      },
      importMarker: {
        imports: [{
          fingerprint,
          status: "pending",
          startedAt: 1_700_000_000_000,
          counts: { tasks: 1 },
        }],
      },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify(syntheticImportResult(request.operation)),
          stderr: "",
          timedOut: false,
        }
      },
    })
    const scheduled = host.contracts.get("opencode-toolkit.scheduled-prompts")
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }

    await expect(completeImport(localData, paths)).resolves.toMatchObject({
      status: "imported",
      fingerprint,
    })
    expect(await scheduled.list()).toHaveLength(1)
    expect(host.values.get("meeting-capture.settings.v1").Get().settings).toMatchObject({
      armed: false,
      retentionDays: 30,
    })
    expect(host.values.get("provider-usage.excluded-providers.v1").Get())
      .toEqual({ excludedProviderIDs: ["provider-a", "provider-b"] })
    expect(host.values.get("legacy-import.v1").Get().imports)
      .toEqual([expect.objectContaining({ fingerprint, status: "complete" })])
    host.dispose()
  })

  it("resumes when the pending import's settings and provider Stores are already applied", async () => {
    const importedTask = { ...task, status: "paused", tags: [] }
    const host = createHost({
      taskStore: {
        tasks: [importedTask],
        legacyImportFingerprint: fingerprint,
        legacyImportAt: 1_700_000_000_000,
      },
      settings: {
        settings: {
          audioHelperPath: "C:/untrusted/audio.exe",
          sttHelperPath: "C:/untrusted/stt.exe",
          sttModel: "local-model",
          retentionDays: 30,
          promptRefs: { minutes: "saved-prompt" },
          armed: false,
        },
      },
      providerPreferences: { excludedProviderIDs: ["provider-a", "provider-b"] },
      importMarker: {
        imports: [{
          fingerprint,
          status: "pending",
          startedAt: 1_700_000_000_000,
          counts: { tasks: 1 },
        }],
      },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify(syntheticImportResult(request.operation)),
          stderr: "",
          timedOut: false,
        }
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }

    await expect(completeImport(localData, paths)).resolves.toMatchObject({
      status: "imported",
      fingerprint,
    })
    expect(host.values.get("meeting-capture.settings.v1").writes).toEqual([])
    expect(host.values.get("provider-usage.excluded-providers.v1").writes).toEqual([])
    expect(host.values.get("legacy-import.v1").Get().imports[0].status).toBe("complete")
    host.dispose()
  })

  it("rejects pending-import recovery when a task was edited after the partial write", async () => {
    const importedTask = { ...task, status: "paused", tags: [], title: "Edited after interruption" }
    const host = createHost({
      taskStore: {
        tasks: [importedTask],
        legacyImportFingerprint: fingerprint,
        legacyImportAt: 1_700_000_000_000,
      },
      importMarker: {
        imports: [{
          fingerprint,
          status: "pending",
          startedAt: 1_700_000_000_000,
          counts: { tasks: 1 },
        }],
      },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify(syntheticImportResult(request.operation)),
          stderr: "",
          timedOut: false,
        }
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }

    await expect(completeImport(localData, paths)).rejects.toMatchObject({ code: "store-conflict" })
    expect(host.processCalls.map((call) => JSON.parse(call.stdin).operation))
      .not.toContain("import")
    expect(host.values.get("legacy-import.v1").Get().imports[0].status).toBe("pending")
    host.dispose()
  })

  it("exposes safe recovery guidance when a pending import's source fingerprint changed", async () => {
    const changedFingerprint = `sha256:${"c".repeat(64)}`
    const host = createHost({
      importMarker: {
        imports: [{
          fingerprint,
          status: "pending",
          startedAt: 1_700_000_000_000,
          counts: { tasks: 1 },
        }],
      },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        const result = syntheticImportResult(request.operation)
        if (request.operation === "preview") result.fingerprint = changedFingerprint
        return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }

    await expect(localData.import.preview(paths)).resolves.toMatchObject({
      fingerprint: changedFingerprint,
      pendingRecovery: { sourceMatches: false },
    })
    host.dispose()
  })

  it("rejects contradictory pending and complete markers for the same source", async () => {
    const host = createHost({
      importMarker: {
        imports: [
          { fingerprint, status: "pending", startedAt: 1_700_000_000_000, counts: { tasks: 1 } },
          { fingerprint, status: "complete", importedAt: 1_700_000_000_001, counts: { tasks: 1 } },
        ],
      },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify(syntheticImportResult(request.operation)),
          stderr: "",
          timedOut: false,
        }
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }
    await localData.import.preview(paths)
    await localData.import.backup(paths)
    await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })
    await expect(localData.import.import({ ...paths, confirmed: true }))
      .rejects.toMatchObject({ code: "store-conflict" })
    expect(host.processCalls.some((call) =>
      JSON.parse(call.stdin).operation === "import")).toBe(false)
    host.dispose()
  })

  it("fails closed on unknown Store wrapper fields rather than dropping them", async () => {
    const cases = [
      {
        taskStore: { tasks: [], futureTaskStoreField: { preserve: true } },
        expectedStore: "scheduled-tasks.v1",
      },
      {
        taskStore: { tasks: [] },
        settings: {
          settings: {
            audioHelperPath: "",
            sttHelperPath: "",
            sttModel: "",
            retentionDays: 7,
            promptRefs: {},
            armed: false,
          },
          futureSettingsStoreField: { preserve: true },
        },
        expectedStore: "meeting-capture.settings.v1",
      },
      {
        taskStore: { tasks: [] },
        providerPreferences: {
          excludedProviderIDs: [],
          futureProviderField: { preserve: true },
        },
        expectedStore: "provider-usage.excluded-providers.v1",
      },
    ]
    for (const scenario of cases) {
      const host = createHost({
        ...scenario,
        process: async (spec) => {
          const request = JSON.parse(spec.stdin)
          return {
            ok: true,
            code: 0,
            stdout: JSON.stringify(syntheticImportResult(request.operation)),
            stderr: "",
            timedOut: false,
          }
        },
      })
      const localData = host.contracts.get("opencode-toolkit.local-data")
      const paths = {
        sourcePath: "C:\\synthetic\\legacy",
        databasePath: "C:\\synthetic\\drafts.sqlite",
        backupPath: "C:\\synthetic\\backup",
      }
      await localData.import.preview(paths)
      await localData.import.backup(paths)
      await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })

      await expect(localData.import.import({ ...paths, confirmed: true }))
        .rejects.toMatchObject({ code: "store-conflict" })
      expect(host.processCalls.some((call) =>
        JSON.parse(call.stdin).operation === "import")).toBe(false)
      const storeValue = host.values.get(scenario.expectedStore).Get()
      if (scenario.expectedStore === "scheduled-tasks.v1") {
        expect(storeValue.futureTaskStoreField).toEqual({ preserve: true })
      } else if (scenario.expectedStore === "meeting-capture.settings.v1") {
        expect(storeValue.futureSettingsStoreField).toEqual({ preserve: true })
      } else {
        expect(storeValue.futureProviderField).toEqual({ preserve: true })
      }
      host.dispose()
    }
  })

  it("preserves unknown fields in the import journal wrapper", async () => {
    const host = createHost({
      importMarker: {
        imports: [],
        futureJournalField: { preserve: true },
      },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        const result = syntheticImportResult(request.operation)
        if (request.operation === "read-import-state" || request.operation === "import") {
          result.state = structuredClone(result.state)
          result.state["meeting-capture.settings.v1"].settings.futureMeetingSetting = { preserve: true }
        }
        return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }

    await expect(completeImport(localData, paths)).resolves.toMatchObject({ status: "imported" })
    expect(host.values.get("legacy-import.v1").Get().futureJournalField).toEqual({ preserve: true })
    expect(host.values.get("meeting-capture.settings.v1").Get().settings.futureMeetingSetting)
      .toEqual({ preserve: true })
    host.dispose()
  })

  it("rejects unknown legacy task fields before any Store writes", async () => {
    const mutations = [
      (record: any) => { record.futureTaskField = "must-not-be-dropped" },
      (record: any) => { record.schedule.futureScheduleField = true },
      (record: any) => { record.history[0].futureHistoryField = "unknown" },
    ]
    for (const mutate of mutations) {
      const host = createHost({
        process: async (spec) => {
          const request = JSON.parse(spec.stdin)
          const result = syntheticImportResult(request.operation)
          if (request.operation === "read-import-state") {
            result.state["scheduled-tasks.v1"].tasks[0] = structuredClone(
              result.state["scheduled-tasks.v1"].tasks[0],
            )
            mutate(result.state["scheduled-tasks.v1"].tasks[0])
          }
          return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
        },
      })
      const localData = host.contracts.get("opencode-toolkit.local-data")
      const paths = {
        sourcePath: "C:\\synthetic\\legacy",
        databasePath: "C:\\synthetic\\drafts.sqlite",
        backupPath: "C:\\synthetic\\backup",
      }
      await localData.import.preview(paths)
      await localData.import.backup(paths)
      await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })

      await expect(localData.import.import({ ...paths, confirmed: true }))
        .rejects.toMatchObject({ code: "invalid-import-state" })
      expectNoStoreWrites(host)
      expect(host.values.get("scheduled-tasks.v1").Get()).toEqual({ tasks: [] })
      expect(host.values.get("legacy-import.v1").Get()).toEqual({ imports: [] })
      expect(host.processCalls.some((call) => JSON.parse(call.stdin).operation === "import")).toBe(false)
      host.dispose()
    }
  })

  it("rejects unknown fields in legacy Store records instead of dropping them", async () => {
    const keys = [
      ["scheduled-tasks.v1", "futureTaskStoreField"],
      ["meeting-capture.settings.v1", "futureSettings"],
      ["plugin.opencode-toolkit.providerUsage", "futurePreference"],
    ]
    for (const [storeKey, unknownKey] of keys) {
      const host = createHost({
        process: async (spec) => {
          const request = JSON.parse(spec.stdin)
          const result = syntheticImportResult(request.operation)
          if (request.operation === "read-import-state") {
            result.state = structuredClone(result.state)
            result.state[storeKey][unknownKey] = "unknown"
          }
          return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
        },
      })
      const localData = host.contracts.get("opencode-toolkit.local-data")
      const paths = {
        sourcePath: "C:\\synthetic\\legacy",
        databasePath: "C:\\synthetic\\drafts.sqlite",
        backupPath: "C:\\synthetic\\backup",
      }
      await localData.import.preview(paths)
      await localData.import.backup(paths)
      await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })

      await expect(localData.import.import({ ...paths, confirmed: true }))
        .rejects.toMatchObject({ code: "invalid-import-state" })
      expectNoStoreWrites(host)
      expect(host.values.get("scheduled-tasks.v1").Get()).toEqual({ tasks: [] })
      expect(host.values.get("legacy-import.v1").Get()).toEqual({ imports: [] })
      expect(host.processCalls.some((call) => JSON.parse(call.stdin).operation === "import")).toBe(false)
      host.dispose()
    }
  })

  it("resumes from Store values persisted by a prior app host after helper interruption", async () => {
    let notifyImportStarted!: () => void
    const importStarted = new Promise<void>((resolve) => { notifyImportStarted = resolve })
    let releaseImport!: () => void
    const importGate = new Promise<void>((resolve) => { releaseImport = resolve })
    const firstHost = createHost({
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        if (request.operation === "import") {
          notifyImportStarted()
          await importGate
        }
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify(syntheticImportResult(request.operation)),
          stderr: "",
          timedOut: false,
        }
      },
    })
    const firstLocalData = firstHost.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }

    const firstAttempt = completeImport(firstLocalData, paths)
    await importStarted
    const persisted = {
      taskStore: structuredClone(firstHost.values.get("scheduled-tasks.v1").Get()),
      settings: structuredClone(firstHost.values.get("meeting-capture.settings.v1").Get()),
      providerPreferences: structuredClone(firstHost.values.get("provider-usage.excluded-providers.v1").Get()),
      importMarker: structuredClone(firstHost.values.get("legacy-import.v1").Get()),
    }
    expect(persisted.importMarker.imports[0].status).toBe("pending")
    expect(persisted.taskStore.legacyImportFingerprint).toBe(fingerprint)
    firstHost.dispose()
    releaseImport()
    await expect(firstAttempt).rejects.toMatchObject({ code: "import-recovery-required" })

    const resumedHost = createHost({
      ...persisted,
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify(syntheticImportResult(request.operation)),
          stderr: "",
          timedOut: false,
        }
      },
    })
    const resumedLocalData = resumedHost.contracts.get("opencode-toolkit.local-data")
    await expect(completeImport(resumedLocalData, paths)).resolves.toMatchObject({
      status: "imported",
      fingerprint,
    })
    expect(resumedHost.values.get("legacy-import.v1").Get().imports[0].status).toBe("complete")
    resumedHost.dispose()
  })

  it("retains the pending journal after a late Store failure so the import can be resumed", async () => {
    let failedMarkerWrite = false
    const host = createHost({
      onStoreWrite: (name, value) => {
        const completesImport = isRecordForTest(value)
          && Array.isArray(value.imports)
          && value.imports.some((item: any) => item?.status === "complete")
        if (name === "legacy-import.v1" && completesImport && !failedMarkerWrite) {
          failedMarkerWrite = true
          throw new Error("synthetic Store write failure")
        }
      },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        const result = syntheticImportResult(request.operation)
        return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
      },
    })
    const scheduled = host.contracts.get("opencode-toolkit.scheduled-prompts")
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }
    await localData.import.preview(paths)
    await localData.import.backup(paths)
    await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })

    await expect(localData.import.import({ ...paths, confirmed: true }))
      .rejects.toMatchObject({ code: "store-write-failed" })
    expect(await scheduled.list()).toHaveLength(0)
    expect(host.values.get("scheduled-tasks.v1").Get()).toEqual({ tasks: [] })
    expect(host.values.get("meeting-capture.settings.v1").Get().settings.audioHelperPath).toBe("")
    expect(host.values.get("provider-usage.excluded-providers.v1").Get())
      .toEqual({ excludedProviderIDs: [] })
    expect(host.values.get("legacy-import.v1").Get().imports[0].status).toBe("pending")

    await expect(localData.import.import({ ...paths, confirmed: true }))
      .resolves.toMatchObject({ status: "imported" })
    expect(await scheduled.list()).toHaveLength(1)
    expect(host.values.get("legacy-import.v1").Get().imports)
      .toEqual([expect.objectContaining({ fingerprint, status: "complete" })])
    host.dispose()
  })

  it("keeps the journal and resumes after one Store rollback fails", async () => {
    let failedProviderRollback = false
    let failHelperImport = true
    const host = createHost({
      onStoreWrite: (name, value) => {
        if (name === "provider-usage.excluded-providers.v1"
            && isRecordForTest(value)
            && Array.isArray(value.excludedProviderIDs)
            && value.excludedProviderIDs.length === 0
            && !failedProviderRollback) {
          failedProviderRollback = true
          throw new Error("synthetic rollback failure")
        }
      },
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        if (request.operation === "import" && failHelperImport) {
          failHelperImport = false
          return {
            ok: true,
            code: 0,
            stdout: JSON.stringify({ ok: false, code: "synthetic-import-interruption" }),
            stderr: "",
            timedOut: false,
          }
        }
        const result = syntheticImportResult(request.operation)
        return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }
    await localData.import.preview(paths)
    await localData.import.backup(paths)
    await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })
    await expect(localData.import.import({ ...paths, confirmed: true }))
      .rejects.toMatchObject({ code: "import-recovery-required" })
    expect(host.values.get("legacy-import.v1").Get().imports[0].status).toBe("pending")
    expect(host.values.get("provider-usage.excluded-providers.v1").Get())
      .toEqual({ excludedProviderIDs: ["provider-a", "provider-b"] })
    await expect(localData.import.import({ ...paths, confirmed: true }))
      .resolves.toMatchObject({ status: "imported", fingerprint })
    expect(host.values.get("legacy-import.v1").Get().imports[0].status).toBe("complete")
    host.dispose()
  })

  it("does not overwrite a concurrent provider preference edit during rollback", async () => {
    let notifyImportStarted!: () => void
    const importStarted = new Promise<void>((resolve) => { notifyImportStarted = resolve })
    let releaseImport!: () => void
    const importGate = new Promise<void>((resolve) => { releaseImport = resolve })
    const host = createHost({
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        if (request.operation === "import") {
          notifyImportStarted()
          await importGate
          return {
            ok: true,
            code: 0,
            stdout: JSON.stringify({ ok: false, code: "synthetic-import-interruption" }),
            stderr: "",
            timedOut: false,
          }
        }
        return {
          ok: true,
          code: 0,
          stdout: JSON.stringify(syntheticImportResult(request.operation)),
          stderr: "",
          timedOut: false,
        }
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }
    const firstAttempt = completeImport(localData, paths)
    await importStarted
    const providerStore = host.values.get("provider-usage.excluded-providers.v1")
    providerStore.Set({ excludedProviderIDs: ["user-concurrent-choice"] })
    releaseImport()

    await expect(firstAttempt).rejects.toMatchObject({ code: "import-recovery-required" })
    expect(providerStore.Get()).toEqual({ excludedProviderIDs: ["user-concurrent-choice"] })
    expect(host.values.get("legacy-import.v1").Get().imports[0].status).toBe("pending")
    host.dispose()
  })

  it("rejects malformed and duplicate imported tasks before writing native stores", async () => {
    const invalidRecordSets = [
      [{ ...task, title: "" }],
      [task, { ...task }],
    ]
    for (const records of invalidRecordSets) {
      const host = createHost({
        process: async (spec) => {
          const request = JSON.parse(spec.stdin)
          const result = syntheticImportResult(request.operation)
          if (request.operation === "preview") {
            result.sources.integratedState.scheduledTasks.count = records.length
          }
          if (request.operation === "read-import-state" || request.operation === "import") {
            result.state["scheduled-tasks.v1"].tasks = records
          }
          return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
        },
      })
      const localData = host.contracts.get("opencode-toolkit.local-data")
      const paths = {
        sourcePath: "C:\\synthetic\\legacy",
        databasePath: "C:\\synthetic\\drafts.sqlite",
        backupPath: "C:\\synthetic\\backup",
      }
      await localData.import.preview(paths)
      await localData.import.backup(paths)
      await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })

      await expect(localData.import.import({ ...paths, confirmed: true }))
        .rejects.toMatchObject({ code: "invalid-import-state" })
      expect(host.processCalls.some((call) =>
        JSON.parse(call.stdin).operation === "import")).toBe(false)
      expect(host.values.get("scheduled-tasks.v1").Get()).toEqual({ tasks: [] })
      expect(host.values.get("meeting-capture.settings.v1").Get().settings.audioHelperPath).toBe("")
      expect(host.values.get("provider-usage.excluded-providers.v1").Get())
        .toEqual({ excludedProviderIDs: [] })
      expect(host.values.get("legacy-import.v1").Get()).toEqual({ imports: [] })
      host.dispose()
    }
  })

  it("rejects an existing Toolkit Store conflict before invoking the import operation", async () => {
    const host = createHost({
      tasks: [{
        id: "already-present",
        title: "Existing",
        prompt: "existing",
        serverID: "server-1",
        targetSessionID: "session-1",
        destination: "target",
        busyPolicy: "queue",
        schedule: { type: "interval", minutes: 5 },
        status: "paused",
        nextDueAt: 9_000,
        history: [],
      }],
      process: async (spec) => {
        const request = JSON.parse(spec.stdin)
        const result = syntheticImportResult(request.operation)
        return { ok: true, code: 0, stdout: JSON.stringify(result), stderr: "", timedOut: false }
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")
    const paths = {
      sourcePath: "C:\\synthetic\\legacy",
      databasePath: "C:\\synthetic\\drafts.sqlite",
      backupPath: "C:\\synthetic\\backup",
    }
    await localData.import.preview(paths)
    await localData.import.backup(paths)
    await localData.import.verify({ backupPath: paths.backupPath, databasePath: paths.databasePath })

    await expect(localData.import.import({ ...paths, confirmed: true }))
      .rejects.toMatchObject({ code: "store-conflict" })
    expect(host.processCalls.some((call) => JSON.parse(call.stdin).operation === "import")).toBe(false)
    host.dispose()
  })

  it("fails closed with a sanitized local error while keeping the local contract available", async () => {
    const host = createHost({
      process: async () => {
        throw new Error("could not launch from C:\\private\\profile")
      },
    })
    const localData = host.contracts.get("opencode-toolkit.local-data")

    expect(localData.prompts.list).toEqual(expect.any(Function))
    let observedError: unknown
    try {
      await localData.prompts.list()
    } catch (error) {
      observedError = error
    }
    expect(observedError).toMatchObject({ code: "process-unavailable" })
    expect(String(observedError)).not.toContain("private")
    expect(host.serverRpcCalls).toEqual([])
    host.dispose()
  })

  it("recovers the immediately provided scheduled contract after a lazy client-load failure", async () => {
    let attempts = 0
    const loadClient = vi.fn(async () => {
      attempts += 1
      if (attempts === 1) throw new Error("private module path")
      return {
        OpenCode: {
          make: () => ({ session: { list: async () => ({ data: [], cursor: {} }) } }),
        },
      }
    })
    const host = createHost({ loadClient })
    const scheduled = host.contracts.get("opencode-toolkit.scheduled-prompts")

    await expect(scheduled.list()).rejects.toMatchObject({ code: "client-unavailable" })
    await expect(scheduled.list()).resolves.toEqual([])
    expect(loadClient).toHaveBeenCalledTimes(2)
    expect(host.timers.setInterval).toHaveBeenCalledTimes(1)
    host.dispose()
  })

  it("routes scheduled SDK requests through the explicitly selected server without credentials", async () => {
    const host = createHost()
    const scheduled = host.contracts.get("opencode-toolkit.scheduled-prompts")

    await expect(scheduled.sessions({ serverID: "server-1" })).resolves.toEqual([])
    expect(host.serverRequests).toHaveLength(1)
    expect(host.serverRequests[0][3]).toEqual({ server: "server-1" })
    expect(host.clientFactoryOptions[0]).toEqual(expect.objectContaining({
      baseUrl: "http://opencode.invalid/",
      fetch: expect.any(Function),
    }))
    expect(host.clientFactoryOptions[0]).not.toHaveProperty("headers")
    expect(host.serverRpcCalls).toEqual([])
    host.dispose()
  })
})
