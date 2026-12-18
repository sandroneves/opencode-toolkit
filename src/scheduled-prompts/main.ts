import type { MainContext } from "@opencode/plugin/gui/main"
import {
  appendRun, applyPromptRefPause, applyQuotaPause, collectPages, collectSessionIDs, createTaskRunner, dispatchTask, intervalDueAt, isPromptPauseReason, normalizeTask, preservedTaskSession, recoverTasks, resumePromptRefPause, resumeQuotaPause, runTask, summarizeSavedPrompt,
} from "./core"
import { ProviderUsage } from "../provider-usage/rpc"
import type { PromptDraft, PromptRecord } from "../reusable-prompts/types"
import type { PromptLookup, ScheduledTask, TaskForExecution, TaskInput } from "./types"

export type { PromptLookup }

/** Saved-prompt library seam (read for dispatch/picker, create for legacy conversion). */
export interface ScheduledPromptLibrary {
  list(): Promise<{ prompts: readonly PromptRecord[] }>
  create(draft: PromptDraft): Promise<PromptRecord>
}

const STORAGE_KEY = "scheduled-tasks.v1"
const TICK_MS = 15_000
type Client = {
  permission: { list(input: { sessionID: string }): Promise<unknown[]> }
  session: {
    form: { list(input: { sessionID: string }): Promise<unknown[]> }
    get(input: { sessionID: string }): Promise<unknown>
    list(input?: Record<string, unknown>): Promise<unknown>
    active(): Promise<Record<string, unknown>>
    fork(input: { sessionID: string }): Promise<{ id: string }>
    prompt(input: { sessionID: string; text: string; delivery: "queue" | "steer" }): Promise<unknown>
    inbox: { list(input: { sessionID: string }): Promise<unknown[]> }
    message: { list(input: { sessionID: string }): Promise<unknown[]> }
  }
  experimental?: { session: { wait(input: { sessionID: string }, options?: { signal?: AbortSignal }): Promise<void> } }
  rpc?: unknown
}

export interface ScheduledQuotaGuardResult {
  pause?: boolean
  action?: string
  reason?: string
  providerID?: string
}

export type ScheduledQuotaGuard = (
  task: ScheduledTask,
) => Promise<ScheduledQuotaGuardResult | undefined>

export interface ScheduledQuotaGuardClient {
  session: { get(input: { sessionID: string }): Promise<unknown> }
  rpc?: unknown
}

export function createScheduledQuotaGuard(
  clientFor: (serverID: string) => ScheduledQuotaGuardClient,
): ScheduledQuotaGuard {
  return async (task: ScheduledTask): Promise<ScheduledQuotaGuardResult | undefined> => {
    try {
      const client = clientFor(task.serverID)
      const session = await client.session.get({ sessionID: task.taskSessionID ?? task.targetSessionID })
      if (!session || typeof session !== "object" || Array.isArray(session)) return undefined
      const record = session as Record<string, unknown>
      const data = record.data && typeof record.data === "object" && !Array.isArray(record.data)
        ? record.data as Record<string, unknown>
        : undefined
      const model = record.model ?? data?.model
      if (!model || typeof model !== "object" || Array.isArray(model)) return undefined
      const rawProviderID = (model as Record<string, unknown>).providerID
      if (typeof rawProviderID !== "string" || !rawProviderID.trim()) return undefined
      const providerID = rawProviderID.trim()
      if (typeof client.rpc !== "function") return undefined
      const rpcClient = (client.rpc as (contract: unknown) => { failoverPrepareScheduled?: unknown })(ProviderUsage)
      if (!rpcClient || typeof rpcClient !== "object" || typeof rpcClient.failoverPrepareScheduled !== "function") {
        return undefined
      }
      const prepare = rpcClient.failoverPrepareScheduled as (input: { providerID: string }) => Promise<unknown>
      const result = await prepare({ providerID })
      const resultRecord = result && typeof result === "object" && !Array.isArray(result)
        ? result as Record<string, unknown>
        : undefined
      return {
        pause: resultRecord?.pause === true,
        action: typeof resultRecord?.action === "string" ? resultRecord.action : undefined,
        reason: typeof resultRecord?.reason === "string" ? resultRecord.reason : undefined,
        providerID: typeof resultRecord?.providerID === "string" ? resultRecord.providerID : providerID,
      }
    } catch {
      return undefined
    }
  }
}

async function inspectEndpointSession(client: Client, targetSessionID: string, idleOnly: boolean) {
  const ids = await collectSessionIDs(targetSessionID, async (parentID) => {
    const sessions = await collectPages(async (cursor) => {
      const response = await client.session.list({ parentID, ...(cursor ? { cursor } : {}) })
      if (!response || typeof response !== "object" || !Array.isArray((response as { data?: unknown }).data)) {
        throw new TypeError("invalid page")
      }
      const page = response as { data: unknown[]; cursor?: unknown }
      if (!page.cursor || typeof page.cursor !== "object" || Array.isArray(page.cursor)) {
        throw new TypeError("invalid page")
      }
      const next = (page.cursor as { next?: unknown }).next
      if (next !== undefined && next !== null && typeof next !== "string") throw new TypeError("invalid page")
      return {
        data: page.data.map((item) => {
          if (!item || typeof item !== "object" || Array.isArray(item)) throw new TypeError("invalid page")
          const id = (item as { id?: unknown }).id
          if (typeof id !== "string" || !id) throw new TypeError("invalid page")
          return { id }
        }),
        cursor: page.cursor as { next?: unknown },
      }
    })
    return sessions
  })
  const [activeMap, inboxes, requests] = await Promise.all([
    client.session.active(),
    Promise.all(ids.map((id) => client.session.inbox.list({ sessionID: id }))),
    idleOnly ? Promise.all(ids.flatMap((sessionID) => [
      client.session.form.list({ sessionID }),
      client.permission.list({ sessionID }),
    ])) : [],
  ])
  if (![...inboxes, ...requests].every(Array.isArray)) throw new TypeError("invalid pending activity")
  const running: string[] = []
  for (const id of ids) {
    if (!Object.hasOwn(activeMap, id)) continue
    const status = activeMap[id] as { type?: unknown } | null
    if (!status || typeof status !== "object" || status.type !== "running") {
      throw new TypeError("unrecognized session activity status")
    }
    running.push(id)
  }
  const queued = inboxes.flat().some((item) =>
    Boolean(item && typeof item === "object" && (item as { delivery?: unknown }).delivery === "queue"))
  return {
    active: running.length > 0,
    background: running,
    pending: idleOnly ? [...inboxes, ...requests].some((items) => items.length > 0) : queued,
    activityVerified: true,
  }
}

type MainDependencies = {
  storage: {
    value: ScheduledTask[]
    set(value: ScheduledTask[]): void
    import?(value: ScheduledTask[], preserved: unknown[]): void
    hasUnrecognizedID?(id: string): boolean
  }
  endpoints: Map<string, Client>
  timers?: { setInterval(callback: () => void, milliseconds: number): unknown; clearInterval(handle: unknown): void }
  now?: () => number
  onRun?: (event: ScheduledRunEvent) => void
  quotaGuard?: (task: ScheduledTask) => Promise<ScheduledQuotaGuardResult | undefined>
  promptLibrary?: ScheduledPromptLibrary
  promptLookup?: PromptLookup
}

type EndpointReference = { url: string; headers: Readonly<Record<string, string>> }
type ScheduledRunEvent = {
  taskID: string
  title: string
  status: string
  reason: string
  sessionID?: string
}

export function resolveServerClient<Client>(
  serverID: string,
  getEndpoint: (serverID: string) => EndpointReference | undefined,
  createClient: (endpoint: EndpointReference) => Client,
): Client {
  const endpoint = getEndpoint(serverID)
  if (!endpoint) throw Object.assign(new Error("server endpoint unavailable"), { code: "session-unavailable" })
  return createClient(endpoint)
}

export function createScheduledPromptsMain(deps: MainDependencies) {
  const now = deps.now ?? Date.now
  const timers = deps.timers ?? globalThis
  const inFlight = new Set<string>()
  const waiters = new Map<string, AbortController>()
  const startup = now()
  let tasks = deps.storage.value.map((task) => normalizeTask(task, startup, "restore"))
  const needsRecovery = tasks.some((task) => task.status === "active" && task.nextDueAt <= startup)
  recoverTasks(tasks, startup)
  const persist = () => deps.storage.set(tasks)
  if (needsRecovery) persist()
  let disposed = false
  const clientFor = (serverID: string) => {
    if (!serverID || serverID.length > 256) throw new TypeError("server id")
    const client = deps.endpoints.get(serverID)
    if (!client) throw Object.assign(new Error("server endpoint unavailable"), { code: "session-unavailable" })
    return client
  }
  const assertAvailable = (taskID: string) => {
    if (inFlight.has(taskID)) throw new Error("task is in flight")
  }
  const promptLookup: PromptLookup | undefined = deps.promptLookup ?? (deps.promptLibrary
    ? async (promptId) => (await deps.promptLibrary!.list()).prompts.find((prompt) => prompt.id === promptId) ?? null
    : undefined)
  const validate = async (task: Pick<ScheduledTask, "serverID" | "targetSessionID">) => {
    try {
      await clientFor(task.serverID).session.get({ sessionID: task.targetSessionID })
      return true
    } catch { return false }
  }
  const completeAfterWait = (taskID: string, serverID: string, sessionID: string, runAt: number) => {
    const key = `${taskID}:${runAt}:${sessionID}`
    const client = deps.endpoints.get(serverID)
    if (!client?.experimental?.session.wait || waiters.has(key)) return
    const controller = new AbortController()
    waiters.set(key, controller)
    void client.experimental.session.wait({ sessionID }, { signal: controller.signal }).then(() => {
      if (disposed || controller.signal.aborted) return
      const task = tasks.find((item) => item.id === taskID && item.serverID === serverID)
      const run = task?.history.find((item) => item.at === runAt && item.sessionID === sessionID && item.status === "queued")
      if (!task || !run) return
      run.status = "completed"
      run.reason = "session-completed"
      persist()
      deps.onRun?.({
        taskID: task.id, title: task.title, status: "completed",
        reason: "session-completed", sessionID,
      })
    }).catch(() => {
      // A failed or unavailable wait does not prove completion; retain the queued record.
    }).finally(() => {
      waiters.delete(key)
    })
  }
  const executeTask = async (task: ScheduledTask) => {
    if (disposed) return { status: "disposed" }
    if (inFlight.has(task.id)) throw new Error("task already running")
    inFlight.add(task.id)
    try {
      const runAt = Math.max(now(), (task.history.at(-1)?.at ?? Number.NEGATIVE_INFINITY) + 1)
      const result = await runTask(task, {
        inspect: (sessionID) => inspectEndpointSession(clientFor(task.serverID), sessionID, task.busyPolicy === "idle-only"),
        validateTarget: () => validate(task),
        lookupPrompt: promptLookup,
        send: async (forTask, message, options) => {
          if (disposed) throw new Error("scheduler is disposed")
          const client = clientFor(task.serverID)
          const dispatch = await dispatchTask(client as never, forTask as never, message, options, async (updated) => {
            task.taskSessionID = updated.taskSessionID
            persist()
          })
          return { sessionID: dispatch.sessionID }
        },
        persist: async () => persist(),
      }, { now: runAt })
      if (result.status === "queued" && result.sessionID) {
        const queued = task.history.find((entry) => entry.at === runAt && entry.sessionID === result.sessionID && entry.status === "queued")
        if (queued) {
          persist()
          deps.onRun?.({
            taskID: task.id, title: task.title, status: "queued",
            reason: queued.reason, sessionID: result.sessionID,
          })
          completeAfterWait(task.id, task.serverID, result.sessionID, runAt)
        }
      } else if (result.status === "failed") {
        const failed = task.history.find((entry) => entry.at === runAt && entry.status === "failed")
        deps.onRun?.({
          taskID: task.id, title: task.title, status: "failed",
          reason: failed?.reason ?? result.reason ?? "execution-error",
          sessionID: failed?.sessionID ?? task.targetSessionID,
        })
      } else if (result.status === "paused" && isPromptPauseReason(result.reason)) {
        // Dangling/unresolvable saved-prompt reference: pause visibly for
        // repair instead of dispatching nothing. Repointing the task in the
        // editor (or resuming after the prompt is restored) reactivates it.
        if (applyPromptRefPause(task, { now: runAt, reason: result.reason })) {
          deps.onRun?.({
            taskID: task.id, title: task.title, status: "paused",
            reason: result.reason, sessionID: task.targetSessionID,
          })
        }
      }
      persist()
      return result
    } finally {
      inFlight.delete(task.id)
    }
  }
  const runner = createTaskRunner<ScheduledTask>({
    read: () => tasks,
    write: persist,
    execute: executeTask,
    notify: () => {},
  })
  const evaluateQuotaGuard = async (task: ScheduledTask): Promise<ScheduledQuotaGuardResult | undefined> => {
    if (!deps.quotaGuard) return undefined
    try {
      return await deps.quotaGuard(structuredClone(task))
    } catch {
      return undefined
    }
  }
  const pauseTaskForQuota = (
    task: ScheduledTask,
    result: ScheduledQuotaGuardResult,
    at: number,
  ): boolean => {
    const providerID = result.providerID ?? task.pauseProviderID ?? "unknown"
    if (typeof providerID !== "string" || !providerID.trim() || providerID.trim().length > 128) return false
    const updated: ScheduledTask = { ...task }
    if (!applyQuotaPause(updated, { providerID, now: at, reason: "quota-exhausted" })) return false
    const next = tasks.map((item) => item === task ? updated : item)
    deps.storage.set(next)
    tasks = next
    deps.onRun?.({
      taskID: updated.id, title: updated.title, status: "paused",
      reason: "quota-exhausted", sessionID: updated.targetSessionID,
    })
    return true
  }
  let tickInFlight: Promise<void> | undefined
  const tick = (time = now()) => {
    if (disposed) return Promise.resolve()
    if (tickInFlight) return tickInFlight
    let currentTick!: Promise<void>
    currentTick = (async () => {
      try {
        if (deps.quotaGuard && !disposed) {
          const dueTasks = tasks.filter((task) =>
            task.status === "active" && task.nextDueAt <= time && !inFlight.has(task.id))
          for (const dueTask of dueTasks) {
            if (disposed) break
            const current = tasks.find((task) => task.id === dueTask.id)
            if (!current || current.status !== "active" || current.nextDueAt > time || inFlight.has(current.id)) {
              continue
            }
            const result = await evaluateQuotaGuard(current)
            if (result?.pause !== true || disposed) continue
            const fresh = tasks.find((task) => task.id === current.id)
            if (!fresh || fresh.status !== "active" || inFlight.has(fresh.id)) continue
            pauseTaskForQuota(fresh, result, time)
          }
        }
        if (!disposed) await runner.tick(time)
      } finally {
        if (tickInFlight === currentTick) tickInFlight = undefined
      }
    })()
    tickInFlight = currentTick
    return currentTick
  }
  const timer = timers.setInterval(() => { void tick() }, TICK_MS)

  async function saveTask(input: unknown, existing?: ScheduledTask): Promise<ScheduledTask> {
    const inputRecord = input as { id?: string; serverID?: string; targetSessionID?: string }
    const taskID = existing?.id ?? inputRecord.id
    if (taskID) assertAvailable(taskID)
    const normalized = normalizeTask({
      ...(input as object),
      ...(existing ? {
        id: existing.id, createdAt: existing.createdAt, history: existing.history,
        status: existing.status,
        taskSessionID: preservedTaskSession(existing, inputRecord.serverID ?? "", inputRecord.targetSessionID ?? ""),
      } : {}),
      ...(existing && !Object.hasOwn(input as object, "tags") ? { tags: existing.tags } : {}),
    }, now())
    if (existing && JSON.stringify(existing.schedule) === JSON.stringify(normalized.schedule) &&
        !Object.hasOwn(input as object, "nextDueAt")) {
      normalized.nextDueAt = existing.nextDueAt
    }
    // Repair path: repointing a prompt-paused task to a different saved
    // prompt reactivates it (the next tick resolves the new reference).
    if (existing?.status === "paused" && isPromptPauseReason(existing.pauseReason) &&
        normalized.promptRef && normalized.promptRef.promptId !== existing.promptRef?.promptId) {
      normalized.status = "active"
      delete normalized.pauseReason
      delete normalized.pauseProviderID
      delete normalized.pausedAt
    }
    assertAvailable(normalized.id)
    if (!await validate(normalized)) throw new Error("session unavailable")
    assertAvailable(normalized.id)
    const index = tasks.findIndex((task) => task.id === normalized.id)
    if (tasks[index] !== existing) throw new Error("task changed during save")
    const next = tasks.slice()
    if (index >= 0) next[index] = normalized
    else next.push(normalized)
    // A rejected write must never leave a runnable task in the scheduler.
    deps.storage.set(next)
    tasks = next
    return normalized
  }

  const provider = {
    list: () => tasks.map((task) => structuredClone(task)),
    sessions: async ({ serverID }: { serverID: string }) => {
      const response = await clientFor(serverID).session.list()
      const sessions = Array.isArray(response) ? response : (response as { data?: unknown[] })?.data ?? []
      return sessions.flatMap((item) => {
        const value = item as { id?: unknown; title?: unknown }
        return typeof value.id === "string" ? [{ id: value.id, title: typeof value.title === "string" ? value.title : value.id, serverID }] : []
      })
    },
    savedPrompts: async () => {
      if (!deps.promptLibrary) throw new Error("saved prompt library unavailable")
      const snapshot = await deps.promptLibrary.list()
      return snapshot.prompts.map((prompt) => summarizeSavedPrompt(prompt))
    },
    convertLegacy: async ({ id }: { id: string }) => {
      assertAvailable(id)
      const task = tasks.find((item) => item.id === id)
      if (!task) throw new Error("task not found")
      if (task.promptRef) throw new Error("task already references a saved prompt")
      if (!task.prompt) throw new Error("task has no embedded prompt to convert")
      if (!deps.promptLibrary) throw new Error("saved prompt library unavailable")
      const created = await deps.promptLibrary.create({
        title: task.title,
        tags: [...(task.tags ?? [])],
        body: task.prompt,
      })
      assertAvailable(id)
      const current = tasks.find((item) => item.id === id)
      if (!current || current !== task || current.promptRef || !current.prompt) {
        throw new Error("task changed during conversion")
      }
      const updated: ScheduledTask = { ...current, promptRef: { promptId: created.id } }
      delete updated.prompt
      const next = tasks.map((item) => item === current ? updated : item)
      deps.storage.set(next)
      tasks = next
      return updated
    },
    add: async (input: unknown) => {
      const id = (input as { id?: unknown } | null)?.id
      if (typeof id === "string") {
        assertAvailable(id)
        if (tasks.some((task) => task.id === id)) throw new Error("task ID already exists")
      }
      return saveTask(input)
    },
    update: (input: unknown) => {
      const id = (input as { id?: string }).id
      const existing = tasks.find((task) => task.id === id)
      if (!existing) throw new Error("task not found")
      return saveTask(input, existing)
    },
    remove: ({ id }: { id: string }) => {
      assertAvailable(id)
      const next = tasks.filter((task) => task.id !== id)
      deps.storage.set(next)
      tasks = next
    },
    validateImportTasks: (records: readonly unknown[]) => {
      if (disposed) throw new Error("scheduler is disposed")
      if (!Array.isArray(records)) throw new TypeError("imported tasks")
      if (inFlight.size > 0) throw new Error("tasks are in flight")

      const ids = new Set<string>()
      for (const record of records) {
        const raw = record && typeof record === "object" && !Array.isArray(record)
          ? record as Record<string, unknown>
          : undefined
        const id = typeof raw?.id === "string" && raw.id ? raw.id : undefined
        if (!id || ids.has(id) || tasks.some((task) => task.id === id) || deps.storage.hasUnrecognizedID?.(id)) {
          throw new TypeError("invalid imported task")
        }
        ids.add(id)
        const shouldPause = raw.status === "active" || raw.status === undefined
        const candidate = shouldPause ? { ...raw, status: "paused" } : raw
        normalizeTask(candidate as TaskInput, now(), "restore")
      }
    },
    pause: ({ id, paused }: { id: string; paused: boolean }) => {
      assertAvailable(id)
      const task = tasks.find((item) => item.id === id)
      if (!task) throw new Error("task not found")
      if (task.status === "done") throw new Error("cannot change a completed task")
      let updated: ScheduledTask
      if (paused) {
        updated = { ...task, status: "paused" }
        delete updated.pauseReason
        delete updated.pauseProviderID
        delete updated.pausedAt
      } else if (task.status === "paused" && task.pauseReason === "quota-exhausted") {
        updated = { ...task }
        if (!resumeQuotaPause(updated, now())) updated = { ...task, status: "active" }
      } else if (task.status === "paused" && isPromptPauseReason(task.pauseReason)) {
        updated = { ...task }
        if (!resumePromptRefPause(updated, now())) updated = { ...task, status: "active" }
      } else {
        updated = { ...task, status: "active" }
        delete updated.pauseReason
        delete updated.pauseProviderID
        delete updated.pausedAt
      }
      const next = tasks.map((item) => item === task ? updated : item)
      deps.storage.set(next)
      tasks = next
    },
    importTasks: (records: readonly unknown[]) => {
      if (disposed) throw new Error("scheduler is disposed")
      if (!Array.isArray(records)) throw new TypeError("imported tasks")
      if (inFlight.size > 0) throw new Error("tasks are in flight")

      const ids = new Set<string>()
      const imported: ScheduledTask[] = []
      const preserved: unknown[] = []
      let paused = 0
      for (const record of records) {
        const raw = record && typeof record === "object" && !Array.isArray(record)
          ? record as Record<string, unknown>
          : undefined
        const shouldPause = raw?.status === "active" || raw?.status === undefined
        const candidate = raw && shouldPause ? { ...raw, status: "paused" } : raw
        const id = typeof raw?.id === "string" && raw.id ? raw.id : undefined
        if (!id) {
          preserved.push(candidate ?? record)
          continue
        }
        if (tasks.some((task) => task.id === id) || deps.storage.hasUnrecognizedID?.(id)) {
          throw new Error("imported task ID conflicts with stored task")
        }
        if (ids.has(id)) {
          preserved.push(candidate)
          continue
        }
        ids.add(id)

        try {
          const normalized = normalizeTask(candidate as TaskInput, now(), "restore")
          imported.push(normalized)
          if (shouldPause && normalized.status === "paused") paused += 1
        } catch {
          // Preserve malformed source rows on disk, but never schedule them.
          preserved.push(candidate)
        }
      }

      const next = [...tasks, ...imported]
      if (deps.storage.import) deps.storage.import(next, preserved)
      else deps.storage.set(next)
      tasks = next
      return { imported: imported.length, preserved: preserved.length, paused }
    },
    runNow: async ({ id }: { id: string }) => {
      if (disposed) throw new Error("scheduler is disposed")
      let task = tasks.find((item) => item.id === id)
      if (!task) throw new Error("task not found")
      assertAvailable(task.id)
      if (task.status !== "active") throw new Error("only active tasks can run now")
      const guardResult = await evaluateQuotaGuard(task)
      if (guardResult?.pause === true) {
        const current = tasks.find((item) => item.id === task!.id)
        if (!current) throw new Error("task not found")
        assertAvailable(current.id)
        if (current.status !== "active") {
          if (current.pauseReason === "quota-exhausted") return { status: "paused", reason: "quota-exhausted" }
          throw new Error("only active tasks can run now")
        }
        if (pauseTaskForQuota(current, guardResult, now())) return { status: "paused", reason: "quota-exhausted" }
        task = current
      } else {
        const current = tasks.find((item) => item.id === task!.id)
        if (!current) throw new Error("task not found")
        assertAvailable(current.id)
        if (current.status !== "active") throw new Error("only active tasks can run now")
        task = current
      }
      const updated = { ...task }
      const startedAt = now()
      if (updated.schedule.type === "interval") {
        updated.nextDueAt = intervalDueAt(startedAt, updated.schedule.minutes * 60_000, startedAt)
      } else {
        updated.status = "done"
      }
      const next = tasks.map((item) => item === task ? updated : item)
      deps.storage.set(next)
      tasks = next
      return executeTask(updated)
    },
    tick,
    dispose: () => {
      if (disposed) return
      disposed = true
      timers.clearInterval(timer as ReturnType<typeof setInterval>)
      for (const controller of waiters.values()) controller.abort()
      waiters.clear()
    },
  }
  return provider
}

export function scheduledTaskStorage(store: {
  readonly value: { readonly tasks: readonly unknown[] }
  set(value: { tasks: unknown[] }): void
}) {
  const value: ScheduledTask[] = []
  const unrecognized: unknown[] = []
  const ids = new Set<string>()
  for (const raw of store.value.tasks) {
    try {
      const rawID = raw && typeof raw === "object" && !Array.isArray(raw)
        ? (raw as { id?: unknown }).id
        : undefined
      if (typeof rawID === "string" && rawID) {
        if (ids.has(rawID)) throw new TypeError("duplicate task ID")
        ids.add(rawID)
      }
      const task = normalizeTask(raw as TaskInput, Date.now(), "restore")
      if (typeof rawID !== "string" || !rawID) {
        if (ids.has(task.id)) throw new TypeError("duplicate task ID")
        ids.add(task.id)
      }
      value.push(task)
    } catch {
      // Keep incompatible records on disk, but never schedule them.
      unrecognized.push(raw)
    }
  }
  return {
    value,
    set(tasks: ScheduledTask[]) { store.set({ tasks: [...tasks, ...unrecognized] }) },
    import(tasks: ScheduledTask[], preserved: unknown[]) {
      store.set({ tasks: [...tasks, ...unrecognized, ...preserved] })
      unrecognized.push(...preserved)
    },
    hasUnrecognizedID(id: string) {
      return unrecognized.some((record) =>
        record && typeof record === "object" && !Array.isArray(record) &&
        (record as { id?: unknown }).id === id)
    },
  }
}

type ScheduledPromptLibraryRuntime = {
  app: { getPath(name: "userData"): string }
  createPromptStore: (options: { root: string; boundary: string }) => ScheduledPromptLibrary
  reusablePromptsDirectory: (userData: string) => string
}

type ScheduledPromptLibraryLog = Pick<MainContext["log"], "write">

function safePromptLibraryError(error: unknown): Readonly<Record<string, string>> {
  const code = typeof error === "object" && error !== null && "code" in error ? error.code : undefined
  if (typeof code === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(code)) return { code }
  return { kind: error instanceof Error ? "Error" : typeof error }
}

export function createLazyScheduledPromptLibrary(
  load: () => Promise<ScheduledPromptLibrary>,
): ScheduledPromptLibrary {
  let library: ScheduledPromptLibrary | undefined
  let pending: Promise<ScheduledPromptLibrary> | undefined
  const getLibrary = () => {
    if (library) return Promise.resolve(library)
    if (!pending) {
      pending = load().then((loaded) => {
        library = loaded
        return loaded
      }).finally(() => {
        pending = undefined
      })
    }
    return pending
  }
  return {
    list: async () => (await getLibrary()).list(),
    create: async (draft) => (await getLibrary()).create(draft),
  }
}

export async function loadScheduledPromptLibrary(
  log?: ScheduledPromptLibraryLog,
  loadRuntime: () => Promise<ScheduledPromptLibraryRuntime> = async () => {
    const [{ app }, { createPromptStore }, { reusablePromptsDirectory }] = await Promise.all([
      import("electron"),
      import("../reusable-prompts/store"),
      import("../reusable-prompts/main"),
    ])
    return { app, createPromptStore, reusablePromptsDirectory }
  },
): Promise<ScheduledPromptLibrary> {
  try {
    const { app, createPromptStore, reusablePromptsDirectory } = await loadRuntime()
    const userData = app.getPath("userData")
    const store = createPromptStore({
      root: reusablePromptsDirectory(userData),
      boundary: userData,
    })
    return {
      list: async () => {
        try {
          return await store.list()
        } catch (error) {
          log?.write("warn", "scheduled prompt library listing failed", safePromptLibraryError(error))
          throw error
        }
      },
      create: (draft) => store.create(draft),
    }
  } catch (error) {
    log?.write("warn", "scheduled prompt library initialization failed", safePromptLibraryError(error))
    throw error
  }
}

export async function scheduledPromptsMain(ctx: MainContext) {
  const [{ makeServerClient }, { ScheduledPrompts, ScheduledTasksStorageSchema }] = await Promise.all([
    import("./client"), import("./contract"),
  ])
  const promptLibrary = createLazyScheduledPromptLibrary(() => loadScheduledPromptLibrary(ctx.log))
  const store = ctx.storage.store(STORAGE_KEY, { schema: ScheduledTasksStorageSchema, initial: { tasks: [] } })
  const clientFor = (id: string) => resolveServerClient(
    id,
    (serverID) => ctx.serverEndpoints.get(serverID),
    (endpoint) => makeServerClient(endpoint.url, endpoint.headers),
  )
  const deps = {
    storage: scheduledTaskStorage(store),
    endpoints: new Map<string, Client>(),
    onRun: (event: ScheduledRunEvent) => {
      ctx.log.write("info", "scheduled prompt run", { status: event.status, reason: event.reason })
      ipc.emit("run", event as never)
    },
  }
  const endpointResolver = new Proxy(deps.endpoints, {
    get(target, property) {
      if (property === "get") return (id: string) => clientFor(id)
      const value = Reflect.get(target, property, target)
      return typeof value === "function" ? value.bind(target) : value
    },
  })
  const service = createScheduledPromptsMain({
    ...deps,
    endpoints: endpointResolver,
    quotaGuard: createScheduledQuotaGuard(clientFor),
    promptLibrary,
  })
  const ipc = ctx.provide(ScheduledPrompts, {
    list: () => service.list(),
    sessions: (input: { serverID: string }) => service.sessions(input),
    savedPrompts: () => service.savedPrompts(),
    add: (input) => service.add(input),
    update: (input) => service.update(input),
    convertLegacy: (input: { id: string }) => service.convertLegacy(input),
    remove: (input: { id: string }) => service.remove(input),
    pause: (input: { id: string; paused: boolean }) => service.pause(input),
    runNow: (input: { id: string }) => service.runNow(input),
  })
  const dispose = () => { service.dispose(); ipc.dispose() }
  ctx.onCleanup(dispose)
  return dispose
}
