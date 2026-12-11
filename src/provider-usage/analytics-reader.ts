import { existsSync } from "node:fs"
import { homedir } from "node:os"
import { isAbsolute, join, resolve } from "node:path"
import {
  aggregateSessionUsage,
  parseStoredMessage,
  periodBounds,
  sessionContextIDs,
  type AnalyticsRange,
  type AnalyticsStats,
} from "./analytics"

export async function readAnalyticsFromDatabase(
  range: AnalyticsRange,
  sessionID?: string,
  now = Date.now(),
): Promise<AnalyticsStats> {
  const dataDir = join(process.env.XDG_DATA_HOME?.trim() || join(homedir(), ".local", "share"), "opencode")
  const override = process.env.OPENCODE_DB?.trim()
  const databasePath = override === ":memory:"
    ? override
    : isAbsolute(override || "")
      ? override!
      : resolve(dataDir, override || "opencode.db")
  const empty = () => aggregateSessionUsage([], range, now)
  if (databasePath === ":memory:" || !existsSync(databasePath)) return empty()

  const moduleName = "Bun" in globalThis ? "bun:sqlite" : "node:sqlite"
  const sqlite = await import(moduleName) as {
    Database?: new (path: string, options: { readonly: true }) => {
      query(sql: string): { all(...params: unknown[]): unknown[] }
      exec(sql: string): void
      close(): void
    }
    DatabaseSync?: new (path: string, options: { readOnly: true; open: true }) => {
      prepare(sql: string): { all(...params: unknown[]): unknown[] }
      exec(sql: string): void
      close(): void
    }
  }
  const database = sqlite.Database
    ? new sqlite.Database(databasePath, { readonly: true })
    : sqlite.DatabaseSync
      ? new sqlite.DatabaseSync(databasePath, { readOnly: true, open: true })
      : undefined
  if (!database) return empty()

  try {
    database.exec("PRAGMA query_only = ON; PRAGMA busy_timeout = 5000;")
    const sessionRows = "query" in database
      ? database.query("SELECT id, title, parent_id FROM session_v2 ORDER BY time_updated DESC").all()
      : database.prepare("SELECT id, title, parent_id FROM session_v2 ORDER BY time_updated DESC").all()
    const sessions = sessionRows.flatMap((row) => {
      if (!row || typeof row !== "object") return []
      const session = row as Record<string, unknown>
      if (typeof session.id !== "string") return []
      return [{
        id: session.id,
        parentID: typeof session.parent_id === "string" ? session.parent_id : null,
      }]
    })
    const bounds = periodBounds(range, now)
    const predicates = ["type = 'assistant'"]
    const parameters: unknown[] = []
    if (bounds.from !== undefined) {
      predicates.push("time_created >= ?")
      parameters.push(bounds.from)
    }
    if (bounds.to !== undefined) {
      predicates.push("time_created <= ?")
      parameters.push(bounds.to)
    }
    if (sessionID) {
      const contextIDs = sessionContextIDs(sessions, sessionID)
      predicates.push(`session_id IN (${contextIDs.map(() => "?").join(", ")})`)
      parameters.push(...contextIDs)
    }
    const sql = `SELECT session_id, type, data FROM session_message WHERE ${predicates.join(" AND ")} ORDER BY time_created ASC, id ASC`
    const rows = "query" in database
      ? database.query(sql).all(...parameters)
      : database.prepare(sql).all(...parameters)
    const exports = new Map<string, { info: { id: string; title?: string }; messages: unknown[] }>()
    for (const row of sessionRows) {
      if (!row || typeof row !== "object") continue
      const session = row as Record<string, unknown>
      if (typeof session.id !== "string") continue
      exports.set(session.id, {
        info: {
          id: session.id,
          ...(typeof session.title === "string" && session.title.trim()
            ? { title: session.title.trim() }
            : {}),
        },
        messages: [],
      })
    }
    for (const row of rows) {
      if (!row || typeof row !== "object") continue
      const record = row as Record<string, unknown>
      if (typeof record.session_id !== "string" || typeof record.type !== "string" ||
          typeof record.data !== "string") continue
      let message: unknown
      try {
        message = parseStoredMessage(record.data, record.type)
      } catch {
        continue
      }
      const session = exports.get(record.session_id) ?? {
        info: { id: record.session_id },
        messages: [],
      }
      session.messages.push(message)
      exports.set(record.session_id, session)
    }
    return aggregateSessionUsage([...exports.values()], range, now)
  } finally {
    database.close()
  }
}
