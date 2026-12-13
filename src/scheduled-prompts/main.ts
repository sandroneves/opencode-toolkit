import type { MainContext } from "@opencode/plugin/gui/main"
import {
  appendRun, collectPages, collectSessionIDs, createTaskRunner, dispatchTask, intervalDueAt, normalizeTask, preservedTaskSession, recoverTasks, runTask,
} from "./core"
import type { ScheduledTask, TaskForExecution, TaskInput } from "./types"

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
  storage: { value: ScheduledTask[]; set(value: ScheduledTask[]): void }
  endpoints: Map<string, Client>
  timers?: { setInterval(callback: () => void, milliseconds: number): unknown; clearInterval(handle: unknown): void }
  now?: () => number
  onRun?: (event: ScheduledRunEvent) => void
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
  const tick = (time = now()) => disposed ? Promise.resolve() : runner.tick(time)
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
    }, now())
    if (existing && JSON.stringify(existing.schedule) === JSON.stringify(normalized.schedule) &&
        !Object.hasOwn(input as object, "nextDueAt")) {
      normalized.nextDueAt = existing.nextDueAt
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
    pause: ({ id, paused }: { id: string; paused: boolean }) => {
      assertAvailable(id)
      const task = tasks.find((item) => item.id === id)
      if (!task) throw new Error("task not found")
      if (task.status === "done") throw new Error("cannot change a completed task")
      const updated = { ...task, status: paused ? "paused" as const : "active" as const }
      const next = tasks.map((item) => item === task ? updated : item)
      deps.storage.set(next)
      tasks = next
    },
    runNow: async ({ id }: { id: string }) => {
      if (disposed) throw new Error("scheduler is disposed")
      const task = tasks.find((item) => item.id === id)
      if (!task) throw new Error("task not found")
      assertAvailable(task.id)
      if (task.status !== "active") throw new Error("only active tasks can run now")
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
  for (const raw of store.value.tasks) {
    try {
      value.push(normalizeTask(raw as TaskInput, Date.now(), "restore"))
    } catch {
      // Keep incompatible records on disk, but never schedule them.
      unrecognized.push(raw)
    }
  }
  return {
    value,
    set(tasks: ScheduledTask[]) { store.set({ tasks: [...tasks, ...unrecognized] }) },
  }
}

export async function scheduledPromptsMain(ctx: MainContext) {
  const [{ makeServerClient }, { ScheduledPrompts, ScheduledTasksStorageSchema }] = await Promise.all([
    import("./client"), import("./contract"),
  ])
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
  const service = createScheduledPromptsMain({ ...deps, endpoints: endpointResolver })
  const ipc = ctx.provide(ScheduledPrompts, {
    list: () => service.list(),
    sessions: (input: { serverID: string }) => service.sessions(input),
    add: (input) => service.add(input),
    update: (input) => service.update(input),
    remove: (input: { id: string }) => service.remove(input),
    pause: (input: { id: string; paused: boolean }) => service.pause(input),
    runNow: (input: { id: string }) => service.runNow(input),
  })
  const dispose = () => { service.dispose(); ipc.dispose() }
  ctx.onCleanup(dispose)
  return dispose
}
