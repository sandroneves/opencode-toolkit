export type AnalyticsRange = "today" | "24h" | "7d" | "30d" | "90d" | "all"

export interface AnalyticsModel {
  model: { providerID: string; id: string }
  date?: string
  steps: number
  cost: number
  unpricedTokens?: number
  tokens: {
    input: number
    output: number
    reasoning: number
    cache: { read: number; write: number }
  }
}

export interface AnalyticsStats {
  range: { from: number; to: number }
  sessions: number
  tokens: AnalyticsModel["tokens"]
  cost: number
  activity: Array<{ date: string; steps: number }>
  models: AnalyticsModel[]
  modelDays?: AnalyticsModel[]
  sessionOptions?: Array<{ id: string; title: string }>
  providerSessions?: Record<string, number>
}

export function parseStoredMessage(data: string, type: string): unknown {
  const parsed: unknown = JSON.parse(data)
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return parsed
  return { ...parsed, type }
}

export function sessionContextIDs(
  sessions: readonly { id: string; parentID?: string | null }[],
  rootID: string,
): string[] {
  const children = new Map<string, string[]>()
  for (const session of sessions) {
    if (!session.parentID) continue
    const siblings = children.get(session.parentID) ?? []
    siblings.push(session.id)
    children.set(session.parentID, siblings)
  }

  const result: string[] = []
  const visited = new Set<string>()
  const pending = [rootID]
  while (pending.length > 0) {
    const id = pending.shift()!
    if (visited.has(id)) continue
    visited.add(id)
    result.push(id)
    pending.push(...(children.get(id) ?? []))
  }
  return result
}

type MutableTokens = AnalyticsModel["tokens"]

function numberOrZero(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0
}

function messageTokens(value: unknown): MutableTokens {
  const tokens = value && typeof value === "object" ? value as Record<string, unknown> : {}
  const cache = tokens.cache && typeof tokens.cache === "object"
    ? tokens.cache as Record<string, unknown>
    : {}
  return {
    input: numberOrZero(tokens.input),
    output: numberOrZero(tokens.output),
    reasoning: numberOrZero(tokens.reasoning),
    cache: {
      read: numberOrZero(cache.read),
      write: numberOrZero(cache.write),
    },
  }
}

export function aggregateSessionUsage(
  exports: readonly unknown[],
  range: AnalyticsRange,
  now = Date.now(),
): AnalyticsStats {
  const bounds = periodBounds(range, now)
  const modelTotals = new Map<string, AnalyticsModel>()
  const modelDays = new Map<string, AnalyticsModel>()
  const activity = new Map<string, number>()
  const sessions = new Set<string>()
  const sessionOptions = new Map<string, string>()
  const providerSessions = new Map<string, Set<string>>()
  const totalTokens: MutableTokens = {
    input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 },
  }
  let totalCost = 0

  const addTokens = (target: MutableTokens, tokens: MutableTokens) => {
    target.input += tokens.input
    target.output += tokens.output
    target.reasoning += tokens.reasoning
    target.cache.read += tokens.cache.read
    target.cache.write += tokens.cache.write
  }

  for (const exported of exports) {
    if (!exported || typeof exported !== "object") continue
    const session = exported as { info?: unknown; messages?: unknown }
    const info = session.info && typeof session.info === "object"
      ? session.info as Record<string, unknown>
      : {}
    const sessionID = typeof info.id === "string" ? info.id : ""
    if (!sessionID) continue
    sessionOptions.set(
      sessionID,
      typeof info.title === "string" && info.title.trim() ? info.title.trim() : `Sessão ${sessionID.slice(-8)}`,
    )
    if (!Array.isArray(session.messages)) continue
    for (const raw of session.messages) {
      if (!raw || typeof raw !== "object") continue
      const message = raw as Record<string, unknown>
      if (message.type !== "assistant") continue
      const time = message.time && typeof message.time === "object"
        ? message.time as Record<string, unknown>
        : {}
      const created = numberOrZero(time.created)
      if (!created || (bounds.from !== undefined && created < bounds.from) ||
          (bounds.to !== undefined && created > bounds.to)) continue
      const model = message.model && typeof message.model === "object"
        ? message.model as Record<string, unknown>
        : {}
      if (typeof model.providerID !== "string" || typeof model.id !== "string") continue

      const date = new Date(created).toISOString().slice(0, 10)
      const tokens = messageTokens(message.tokens)
      const costKnown = typeof message.cost === "number" && Number.isFinite(message.cost)
      const cost = costKnown ? message.cost as number : 0
      const unpricedTokens = costKnown ? 0 : processedTokens(tokens)
      const key = `${model.providerID}\0${model.id}`
      const dayKey = `${key}\0${date}`
      const total = modelTotals.get(key) ?? {
        model: { providerID: model.providerID, id: model.id },
        steps: 0, cost: 0, unpricedTokens: 0,
        tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      }
      const day = modelDays.get(dayKey) ?? {
        model: { providerID: model.providerID, id: model.id },
        date,
        steps: 0, cost: 0, unpricedTokens: 0,
        tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
      }
      for (const row of [total, day]) {
        row.steps += 1
        row.cost += cost
        row.unpricedTokens = (row.unpricedTokens ?? 0) + unpricedTokens
        addTokens(row.tokens, tokens)
      }
      modelTotals.set(key, total)
      modelDays.set(dayKey, day)
      activity.set(date, (activity.get(date) ?? 0) + 1)
      sessions.add(sessionID)
      const providerUsage = providerSessions.get(model.providerID) ?? new Set<string>()
      providerUsage.add(sessionID)
      providerSessions.set(model.providerID, providerUsage)
      totalCost += cost
      addTokens(totalTokens, tokens)
    }
  }

  return {
    range: { from: bounds.from ?? 0, to: bounds.to ?? now },
    sessions: sessions.size,
    tokens: totalTokens,
    cost: totalCost,
    activity: [...activity].map(([date, steps]) => ({ date, steps })).sort((a, b) => a.date.localeCompare(b.date)),
    models: [...modelTotals.values()],
    sessionOptions: [...sessionOptions]
      .map(([id, title]) => ({ id, title }))
      .sort((a, b) => a.title.localeCompare(b.title)),
    providerSessions: Object.fromEntries(
      [...providerSessions].map(([providerID, ids]) => [providerID, ids.size]),
    ),
    modelDays: [...modelDays.values()].sort((a, b) =>
      (a.date ?? "").localeCompare(b.date ?? "") ||
      a.model.providerID.localeCompare(b.model.providerID) ||
      a.model.id.localeCompare(b.model.id),
    ),
  }
}

export function periodBounds(
  range: AnalyticsRange,
  now = Date.now(),
): { from?: number; to?: number } {
  if (range === "all") return {}
  if (range === "24h") return { from: now - 24 * 60 * 60 * 1000, to: now }
  if (range === "today") {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    return { from: date.getTime(), to: now }
  }

  const days = Number.parseInt(range, 10)
  const date = new Date(now)
  date.setDate(date.getDate() - days + 1)
  date.setHours(0, 0, 0, 0)
  return { from: date.getTime(), to: now }
}

export function filterModelUsage(
  models: readonly AnalyticsModel[],
  providerID: string,
): AnalyticsModel[] {
  return providerID === "all"
    ? [...models]
    : models.filter((model) => model.model.providerID === providerID)
}

export function processedTokens(tokens: AnalyticsModel["tokens"]): number {
  return tokens.input + tokens.output + tokens.reasoning + tokens.cache.read + tokens.cache.write
}

export function hasModelConsumption(model: AnalyticsModel): boolean {
  return processedTokens(model.tokens) > 0 || model.cost > 0 || (model.unpricedTokens ?? 0) > 0
}
