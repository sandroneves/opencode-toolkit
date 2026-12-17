import { promptVariables, renderPrompt } from "../reusable-prompts/core"
import type {
  ActivitySnapshot,
  Destination,
  PromptLookup,
  PromptPauseReason,
  PromptReference,
  ResolvedSavedPrompt,
  RunRecord,
  SavedPromptSummary,
  ScheduledTask,
  TaskInput,
  TaskForExecution,
  TaskRunDependencies,
} from "./types"
import { PROMPT_PAUSE_REASONS } from "./types"

export { promptVariables }

export const MAX_INTERVAL_MINUTES = 43_200
export const MAX_HISTORY_PER_TASK = 100

type UnknownRecord = Record<string, unknown>

function sanitizeTaskTags(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const candidates: unknown[] = Array.from(value)
  if (!candidates.every((tag) => typeof tag === "string")) return []
  const tags: string[] = []
  const seen = new Set<string>()
  for (const candidate of candidates as string[]) {
    const tag = candidate.trim()
    const key = tag.toLowerCase()
    if (!key || seen.has(key)) continue
    seen.add(key)
    tags.push(tag)
  }
  return tags
}

const VARIABLE_NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/
const MAX_PROMPT_VARIABLES = 100

function sanitizePromptRef(value: unknown): PromptReference {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("prompt")
  const raw = value as UnknownRecord
  const promptId = typeof raw.promptId === "string" ? raw.promptId.trim() : ""
  if (!promptId || promptId.length > 256) throw new TypeError("prompt")
  if (raw.variables === undefined) return { promptId }
  if (!raw.variables || typeof raw.variables !== "object" || Array.isArray(raw.variables)) {
    throw new TypeError("prompt")
  }
  const entries = Object.entries(raw.variables as UnknownRecord)
  if (entries.length > MAX_PROMPT_VARIABLES) throw new TypeError("prompt")
  const variables: Record<string, string> = {}
  for (const [name, variableValue] of entries) {
    if (!VARIABLE_NAME_PATTERN.test(name) || typeof variableValue !== "string") {
      throw new TypeError("prompt")
    }
    if (variableValue.length > 20_000) throw new TypeError("prompt")
    const trimmed = variableValue.trim()
    if (trimmed) variables[name] = trimmed
  }
  return Object.keys(variables).length > 0 ? { promptId, variables } : { promptId }
}

export function isPromptPauseReason(value: unknown): value is PromptPauseReason {
  return typeof value === "string" && (PROMPT_PAUSE_REASONS as readonly string[]).includes(value)
}

function sanitizeRun(run: unknown): RunRecord | null {
  if (!run || typeof run !== "object") return null
  const value = run as UnknownRecord
  return {
    at: typeof value.at === "number" && Number.isFinite(value.at) ? value.at : Date.now(),
    status: typeof value.status === "string" ? value.status.slice(0, 40) : "unknown",
    reason: typeof value.reason === "string" ? value.reason.slice(0, 80) : "unknown",
    ...(typeof value.responseID === "string" ? { responseID: value.responseID.slice(0, 200) } : {}),
    ...(typeof value.sessionID === "string" ? { sessionID: value.sessionID.slice(0, 200) } : {}),
    ...(typeof value.promptId === "string" && value.promptId.trim() ? { promptId: value.promptId.trim().slice(0, 256) } : {}),
    ...(typeof value.revision === "string" && value.revision.trim() ? { revision: value.revision.trim().slice(0, 256) } : {}),
  }
}

export function normalizeTask(input: TaskInput | null | undefined, now = Date.now(), mode: "save" | "restore" = "save"): ScheduledTask {
  if (!input || typeof input !== "object") throw new TypeError("task")
  const raw = input as UnknownRecord
  const title = typeof raw.title === "string" ? raw.title.trim() : ""
  if (!title || title.length > 120) throw new TypeError("title")
  const prompt = typeof raw.prompt === "string" ? raw.prompt.trim() : ""
  if (prompt.length > 20_000) throw new TypeError("prompt")
  const promptRef = raw.promptRef === undefined ? undefined : sanitizePromptRef(raw.promptRef)
  if (!promptRef && !prompt) throw new TypeError("prompt")
  const serverID = typeof raw.serverID === "string" ? raw.serverID.trim() : ""
  if (!serverID || serverID.length > 256) throw new TypeError("server id")
  const scheduleInput = raw.schedule as UnknownRecord | undefined
  if (!scheduleInput || !["once", "interval"].includes(String(scheduleInput.type))) throw new TypeError("schedule")

  const schedule = scheduleInput.type === "once"
    ? { type: "once" as const, at: new Date(scheduleInput.at as string | number).getTime() }
    : { type: "interval" as const, minutes: scheduleInput.minutes as number }
  if (schedule.type === "once" && (!Number.isFinite(schedule.at) || (mode === "save" && schedule.at <= now))) throw new TypeError("schedule")
  if (schedule.type === "interval" &&
      (!Number.isInteger(schedule.minutes) || schedule.minutes < 1 || schedule.minutes > MAX_INTERVAL_MINUTES)) {
    throw new TypeError("interval")
  }
  if (!raw.targetSessionID || typeof raw.targetSessionID !== "string") throw new TypeError("target session")
  const destination = (raw.destination ?? "target") as Destination
  if (!["target", "task", "new"].includes(destination)) throw new TypeError("destination")
  const busyPolicy = raw.busyPolicy ?? "queue"
  if (!["queue", "idle-only"].includes(busyPolicy as string)) throw new TypeError("busy policy")
  if (raw.status !== undefined && !["active", "paused", "done"].includes(raw.status as string)) {
    throw new TypeError("status")
  }
  const status = (raw.status ?? "active") as ScheduledTask["status"]
  const isQuotaPaused = status === "paused" && raw.pauseReason === "quota-exhausted"
  const promptPauseReason = status === "paused" && isPromptPauseReason(raw.pauseReason)
    ? raw.pauseReason
    : undefined
  const pauseProviderID = isQuotaPaused && typeof raw.pauseProviderID === "string"
    ? raw.pauseProviderID.trim().toLowerCase()
    : ""
  const validPauseProviderID = pauseProviderID && pauseProviderID.length <= 128 ? pauseProviderID : undefined
  const validPausedAt = (isQuotaPaused || promptPauseReason) && typeof raw.pausedAt === "number" &&
      Number.isFinite(raw.pausedAt) && raw.pausedAt >= 0
    ? raw.pausedAt
    : undefined
  const createdAt = typeof raw.createdAt === "number" && Number.isFinite(raw.createdAt) ? raw.createdAt : now
  const id = typeof raw.id === "string" && raw.id ? raw.id : crypto.randomUUID()
  return {
    id, title, serverID, targetSessionID: raw.targetSessionID,
    ...(prompt ? { prompt } : {}),
    ...(promptRef ? { promptRef } : {}),
    destination, busyPolicy: busyPolicy as ScheduledTask["busyPolicy"], schedule, status,
    tags: sanitizeTaskTags(raw.tags),
    nextDueAt: typeof raw.nextDueAt === "number" && Number.isFinite(raw.nextDueAt)
      ? raw.nextDueAt
      : schedule.type === "once" ? schedule.at : createdAt + schedule.minutes * 60_000,
    ...(typeof raw.createdAt === "number" ? { createdAt: raw.createdAt } : {}),
    ...(typeof raw.taskSessionID === "string" ? { taskSessionID: raw.taskSessionID } : {}),
    ...(isQuotaPaused ? { pauseReason: "quota-exhausted" as const } : {}),
    ...(promptPauseReason ? { pauseReason: promptPauseReason } : {}),
    ...(validPauseProviderID ? { pauseProviderID: validPauseProviderID } : {}),
    ...(validPausedAt !== undefined ? { pausedAt: validPausedAt } : {}),
    history: Array.isArray(raw.history)
      ? raw.history.slice(-MAX_HISTORY_PER_TASK).map(sanitizeRun).filter((run): run is RunRecord => Boolean(run))
      : [],
  }
}

export function filterScheduledTasks<T extends Pick<ScheduledTask, "title" | "prompt" | "promptRef" | "tags">>(
  tasks: readonly T[],
  query: string,
  activeTag?: string,
): T[] {
  const needle = query.trim().toLowerCase()
  const tag = activeTag?.trim().toLowerCase() ?? ""
  return tasks.filter((task) =>
    (!needle || task.title.toLowerCase().includes(needle) ||
      (task.prompt ?? "").toLowerCase().includes(needle) ||
      (task.promptRef?.promptId ?? "").toLowerCase().includes(needle)) &&
    (!tag || (task.tags ?? []).some((value) => value.trim().toLowerCase() === tag)))
}

export function filterSavedPromptSummaries<T extends Pick<SavedPromptSummary, "title" | "tags" | "id">>(
  prompts: readonly T[],
  query: string,
  activeTag?: string,
): T[] {
  const needle = query.trim().toLowerCase()
  const tag = activeTag?.trim().toLowerCase() ?? ""
  return prompts.filter((prompt) =>
    (!needle || prompt.title.toLowerCase().includes(needle) ||
      prompt.id.toLowerCase().includes(needle) ||
      prompt.tags.some((value) => value.trim().toLowerCase().includes(needle))) &&
    (!tag || prompt.tags.some((value) => value.trim().toLowerCase() === tag)))
}

export function summarizeSavedPrompt(record: {
  id: string
  title: string
  tags: readonly string[]
  body: string
  revision: string
}): SavedPromptSummary {
  return {
    id: record.id,
    title: record.title,
    tags: [...record.tags],
    variables: promptVariables(record.body),
    revision: record.revision,
  }
}

export function listScheduledTaskTags(tasks: readonly Pick<ScheduledTask, "tags">[]): string[] {
  const tags = new Map<string, string>()
  for (const task of tasks) {
    for (const value of task.tags ?? []) {
      const tag = value.trim()
      const key = tag.toLowerCase()
      if (key && !tags.has(key)) tags.set(key, tag)
    }
  }
  return [...tags.values()].sort((left, right) =>
    left.localeCompare(right, undefined, { sensitivity: "base" }) || left.localeCompare(right))
}

export function intervalDueAt(previousDueAt: number, intervalMs: number, now: number): number {
  if (![previousDueAt, intervalMs, now].every(Number.isFinite) || intervalMs <= 0) {
    throw new TypeError("interval")
  }
  if (previousDueAt > now) return previousDueAt
  return previousDueAt + (Math.floor((now - previousDueAt) / intervalMs) + 1) * intervalMs
}

export function applyQuotaPause(
  task: ScheduledTask,
  options: { providerID: string; now: number; reason?: string },
): boolean {
  if (!task || task.status !== "active") return false
  const providerID = typeof options?.providerID === "string"
    ? options.providerID.trim().toLowerCase()
    : ""
  if (!providerID || providerID.length > 128) return false
  if (typeof options?.now !== "number" || !Number.isFinite(options.now) || options.now < 0) return false
  const reason = typeof options.reason === "string" && options.reason.trim()
    ? options.reason.trim()
    : "quota-exhausted"
  task.status = "paused"
  task.pauseReason = reason
  task.pauseProviderID = providerID
  task.pausedAt = options.now
  return true
}

function resumePausedTask(task: ScheduledTask, now: number): boolean {
  task.status = "active"
  delete task.pauseReason
  delete task.pauseProviderID
  delete task.pausedAt
  if (task.schedule?.type === "interval" &&
      Number.isInteger(task.schedule.minutes) && task.schedule.minutes > 0 &&
      typeof now === "number" && Number.isFinite(now) && Number.isFinite(task.nextDueAt)) {
    task.nextDueAt = intervalDueAt(task.nextDueAt, task.schedule.minutes * 60_000, now)
  } else if (task.schedule?.type === "once" && typeof now === "number" && Number.isFinite(now)) {
    task.nextDueAt = now
  }
  return true
}

export function resumeQuotaPause(task: ScheduledTask, now: number): boolean {
  if (!task || task.status !== "paused" || task.pauseReason !== "quota-exhausted") return false
  return resumePausedTask(task, now)
}

export function applyPromptRefPause(
  task: ScheduledTask,
  options: { now: number; reason?: PromptPauseReason },
): boolean {
  if (!task || typeof options?.now !== "number" || !Number.isFinite(options.now) || options.now < 0) return false
  const reason = isPromptPauseReason(options.reason) ? options.reason : "prompt-ref-missing"
  // A one-time task run through runNow is pre-marked done before dispatch; a
  // dangling reference must override that so the task stays repairable.
  if (task.status === "paused" && isPromptPauseReason(task.pauseReason)) return false
  task.status = "paused"
  task.pauseReason = reason
  delete task.pauseProviderID
  task.pausedAt = options.now
  return true
}

export function resumePromptRefPause(task: ScheduledTask, now: number): boolean {
  if (!task || task.status !== "paused" || !isPromptPauseReason(task.pauseReason)) return false
  return resumePausedTask(task, now)
}

export type ResolveTaskPromptResult =
  | { ok: true; message: string; promptId?: string; revision?: string }
  | { ok: false; reason: PromptPauseReason; promptId?: string }

/**
 * Resolve the text to dispatch for a task (015-21/015-22, D11). Legacy
 * embedded prompts pass through unchanged; referenced prompts are read from
 * the saved-prompt library through `lookup` (current text + revision),
 * `{{variables}}` are substituted from the per-task reference, and the
 * resolved identity is returned for the run-record snapshot. A missing
 * library record (or unavailable lookup) is a dangling reference; a prompt
 * whose required variables have no nonblank per-task value cannot render.
 */
export async function resolveTaskPrompt(
  task: Pick<ScheduledTask, "prompt" | "promptRef">,
  lookup?: PromptLookup,
): Promise<ResolveTaskPromptResult> {
  const promptRef = task?.promptRef
  if (!promptRef?.promptId) {
    return task?.prompt
      ? { ok: true, message: task.prompt }
      : { ok: false, reason: "prompt-ref-missing" }
  }
  const promptId = promptRef.promptId
  if (!lookup) return { ok: false, reason: "prompt-ref-missing", promptId }
  let record: ResolvedSavedPrompt | null | undefined
  try {
    record = await lookup(promptId)
  } catch {
    return { ok: false, reason: "prompt-ref-missing", promptId }
  }
  if (!record || record.id !== promptId || typeof record.body !== "string" || !record.body.trim() ||
      typeof record.revision !== "string" || !record.revision.trim()) {
    return { ok: false, reason: "prompt-ref-missing", promptId }
  }
  try {
    const message = renderPrompt(record.body, promptRef.variables ?? {})
    return { ok: true, message, promptId: record.id, revision: record.revision }
  } catch {
    return { ok: false, reason: "prompt-variable-missing", promptId }
  }
}

export async function collectSessionIDs(
  targetID: string,
  listChildren: (parentID: string) => Promise<Array<{ id?: unknown }>>,
  limit = 10_000,
): Promise<string[]> {
  if (typeof targetID !== "string" || !targetID) throw new TypeError("target session")
  const result = [targetID]
  const seen = new Set(result)
  const pending = [targetID]
  while (pending.length) {
    const parentID = pending.shift()!
    const children = await listChildren(parentID)
    for (const child of children) {
      if (!child || typeof child.id !== "string" || !child.id || seen.has(child.id)) continue
      seen.add(child.id)
      result.push(child.id)
      pending.push(child.id)
      if (result.length > limit) throw new RangeError("too many descendant sessions")
    }
  }
  return result
}

export async function collectPages<T>(
  fetchPage: (cursor?: string) => Promise<{ data: T[]; cursor?: { next?: unknown } | null }>,
  maxPages = 100,
): Promise<T[]> {
  const items: T[] = []
  let cursor: string | undefined
  for (let pageNumber = 0; pageNumber < maxPages; pageNumber++) {
    const page = await fetchPage(cursor)
    if (!page || !Array.isArray(page.data)) throw new TypeError("invalid page")
    items.push(...page.data)
    const pageCursor = page.cursor
    if (pageCursor !== undefined && pageCursor !== null &&
        (typeof pageCursor !== "object" || Array.isArray(pageCursor))) {
      throw new TypeError("invalid cursor")
    }
    const nextCursor = pageCursor?.next
    if (nextCursor !== undefined && nextCursor !== null &&
        (typeof nextCursor !== "string" || !nextCursor)) {
      throw new TypeError("invalid cursor")
    }
    cursor = typeof nextCursor === "string" ? nextCursor : undefined
    if (!cursor) return items
  }
  throw new RangeError("page limit exceeded")
}

export async function dispatchTask<T>(
  api: {
    session: {
      fork: (input: { sessionID: string }) => Promise<{ id: string }>
      prompt: (input: { sessionID: string; text: string; delivery: string }) => Promise<T>
    }
  },
  task: Pick<ScheduledTask, "targetSessionID"> & { taskSessionID?: string },
  message: string,
  options: { destination: Destination; delivery: string },
  persist: (task: Pick<ScheduledTask, "targetSessionID"> & { taskSessionID?: string }) => Promise<void> = async () => {},
): Promise<{ result: T; sessionID: string }> {
  let destinationID = task.targetSessionID
  if (options.destination === "task") {
    if (task.taskSessionID) destinationID = task.taskSessionID
    else {
      const child = await api.session.fork({ sessionID: task.targetSessionID })
      task.taskSessionID = child.id
      await persist(task)
      destinationID = child.id
    }
  } else if (options.destination === "new") {
    const child = await api.session.fork({ sessionID: task.targetSessionID })
    destinationID = child.id
  }
  const result = await api.session.prompt({ sessionID: destinationID, text: message, delivery: options.delivery })
  return { result, sessionID: destinationID }
}

export function preservedTaskSession(
  existing: { serverID?: string; targetSessionID?: string; taskSessionID?: string } | null | undefined,
  serverID: string,
  targetSessionID: string,
): string | undefined {
  return existing?.serverID === serverID && existing.targetSessionID === targetSessionID &&
    typeof existing.taskSessionID === "string"
    ? existing.taskSessionID
    : undefined
}

export function canEvaluate(snapshot: ActivitySnapshot | null | undefined): boolean {
  const { active, background, pending } = snapshot ?? {}
  return active === false && Array.isArray(background) && background.length === 0 &&
    pending === false && snapshot?.activityVerified === true
}

export function appendRun(task: { history?: RunRecord[] }, run: unknown): void {
  const safeRun = sanitizeRun(run)
  if (!safeRun) return
  task.history = [...(Array.isArray(task.history) ? task.history : []), safeRun].slice(-MAX_HISTORY_PER_TASK)
}

export async function runTask(
  task: TaskForExecution,
  deps: TaskRunDependencies,
  options: { busyPolicy?: ScheduledTask["busyPolicy"]; now?: number; message?: string } = {},
): Promise<{ status: string; reason?: string; result?: unknown; sessionID?: string; error?: unknown; promptId?: string; revision?: string }> {
  const busyPolicy = options.busyPolicy ?? task.busyPolicy ?? "queue"
  const now = Number.isFinite(options.now) ? options.now! : Date.now()
  let snapshotFields: { promptId?: string; revision?: string } = {}
  try {
    const snapshot = await deps.inspect(task.targetSessionID)
    if (!snapshot || snapshot.activityVerified !== true || !Array.isArray(snapshot.background) ||
        typeof snapshot.active !== "boolean" || typeof snapshot.pending !== "boolean") {
      appendRun(task, { at: now, status: "failed", reason: "activity-unverifiable", sessionID: task.targetSessionID })
      await deps.persist(task)
      return { status: "failed", reason: "activity-unverifiable" }
    }
    const idle = canEvaluate(snapshot)
    if (!idle && busyPolicy === "idle-only") {
      appendRun(task, { at: now, status: "skipped", reason: "session-not-idle", sessionID: task.targetSessionID })
      await deps.persist(task)
      return { status: "skipped-busy" }
    }
    // Resolve the prompt text after the idle-only gate and before sending,
    // so a skipped busy run neither dispatches nor pauses a dangling task.
    // An explicit message override (existing callers/tests) bypasses lookup.
    let message = options.message
    if (message === undefined) {
      const resolved = await resolveTaskPrompt(task, deps.lookupPrompt)
      if (!resolved.ok) {
        appendRun(task, {
          at: now, status: "paused", reason: resolved.reason,
          sessionID: task.targetSessionID, promptId: resolved.promptId ?? task.promptRef?.promptId,
        })
        await deps.persist(task)
        return { status: "paused", reason: resolved.reason, promptId: resolved.promptId ?? task.promptRef?.promptId }
      }
      message = resolved.message
      snapshotFields = { promptId: resolved.promptId, revision: resolved.revision }
    }
    if (deps.validateTarget) {
      const valid = await deps.validateTarget(task.targetSessionID)
      if (!valid) throw Object.assign(new Error("target session unavailable"), { code: "session-unavailable" })
    }
    const result = await deps.send(task, message ?? "", {
      delivery: !idle && busyPolicy === "queue" ? "queue" : "steer",
      destination: task.destination ?? "target",
    })
    appendRun(task, {
      at: now, status: "queued", reason: "accepted-by-session",
      sessionID: result?.sessionID ?? task.targetSessionID, ...snapshotFields,
    })
    await deps.persist(task)
    return { status: "queued", result, sessionID: result?.sessionID ?? task.targetSessionID, ...snapshotFields }
  } catch (error) {
    const unavailable = (error as { code?: unknown } | null)?.code === "session-unavailable"
    appendRun(task, {
      at: now, status: "failed", reason: unavailable ? "session-unavailable" : "execution-error",
      sessionID: task.targetSessionID, ...snapshotFields,
    })
    await Promise.resolve(deps.persist(task)).catch(() => {})
    return { status: "failed", reason: unavailable ? "session-unavailable" : "execution-error", error, ...snapshotFields }
  }
}

export function recoverTasks<T extends {
  status: string
  nextDueAt: number
  schedule?: { type?: string; minutes?: number }
  history?: RunRecord[]
}>(tasks: T[], now = Date.now()): T[] {
  for (const task of tasks) {
    if (task.status !== "active" || !Number.isFinite(task.nextDueAt) || task.nextDueAt > now) continue
    if (task.schedule?.type === "once") {
      task.status = "done"
      appendRun(task, { at: now, status: "skipped", reason: "missed-while-offline" })
    } else if (task.schedule?.type === "interval" && Number.isInteger(task.schedule.minutes)) {
      task.nextDueAt = intervalDueAt(task.nextDueAt, task.schedule.minutes! * 60_000, now)
    }
  }
  return tasks
}

export function createTaskRunner<T extends {
  id: string
  status: string
  nextDueAt: number
  schedule?: { type?: string; minutes?: number }
}>({
  read,
  write,
  execute,
  notify,
}: {
  read: () => T[]
  write: (tasks: T[]) => void
  execute: (task: T) => Promise<{ status?: string } | null | undefined>
  notify: (task: T, result: { status?: string } | null | undefined) => void
}): { tick(now?: number): Promise<void>; isBusy(): boolean } {
  const inflight = new Set<string>()
  let tickRunning = false
  async function tick(now = Date.now()): Promise<void> {
    if (tickRunning) return
    tickRunning = true
    try {
      const tasks = read()
      let changed = false
      const dueTasks: T[] = []
      const previousDueAt = new Map<T, number>()
      for (const task of tasks) {
        if (task.status !== "active" || !Number.isFinite(task.nextDueAt) || task.nextDueAt > now || inflight.has(task.id)) continue
        inflight.add(task.id)
        dueTasks.push(task)
        changed = true
        if (task.schedule?.type === "interval") {
          previousDueAt.set(task, task.nextDueAt)
          task.nextDueAt = intervalDueAt(task.nextDueAt, task.schedule.minutes! * 60_000, now)
        }
      }
      if (changed) {
        try {
          write(tasks)
        } catch (error) {
          for (const task of dueTasks) {
            const dueAt = previousDueAt.get(task)
            if (dueAt !== undefined) task.nextDueAt = dueAt
            inflight.delete(task.id)
          }
          throw error
        }
      }
      for (const task of tasks) {
        if (!inflight.has(task.id)) continue
        try {
          const result = await execute(task)
          // An execution may pause the task (e.g. dangling prompt reference);
          // a paused one-time task stays paused for repair, not done.
          if (task.schedule?.type === "once" && task.status === "active") task.status = "done"
          if (result?.status === "queued" || result?.status === "failed") notify(task, result)
          write(tasks)
        } finally {
          inflight.delete(task.id)
        }
      }
    } finally {
      tickRunning = false
    }
  }
  return { tick, isBusy: () => tickRunning || inflight.size > 0 }
}
