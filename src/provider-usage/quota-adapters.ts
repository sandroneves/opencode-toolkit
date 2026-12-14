import { execFile } from "node:child_process"
import { randomUUID } from "node:crypto"
import { delimiter, isAbsolute, relative, resolve, sep } from "node:path"
import { realpath, stat } from "node:fs/promises"
import { readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"

export interface BuiltInQuotaProvider {
  id: string
  name: string
  integrationID?: string
  source: "oauth" | "api-key" | "local" | "console"
}

export interface ProviderQuotaWindow {
  label: string
  remainingPercent?: number
  resetAt?: number
  text?: string
}

export interface ResolvedProviderCredential {
  type: "oauth" | "key" | "external"
  access?: string
  key?: string
  metadata?: Record<string, unknown>
}

export interface ProviderConnection {
  type: "credential" | "env"
  id?: string
  label?: string
  method?: string
}

export interface QuotaIntegrationApi {
  get(input: { integrationID: string }): Promise<{ data: { connections: ProviderConnection[] } }>
  connection: {
    active(integrationID: string): Promise<ProviderConnection | undefined>
    resolve(connection: ProviderConnection): Promise<ResolvedProviderCredential | undefined>
  }
}

export interface ProviderQuotaAccount {
  id: string
  providerID: string
  providerName: string
  label: string
  email: string
  active: boolean
  ok: boolean
  authStatus: "ok" | "required" | "expired" | "unknown"
  planType: string
  limitReached: boolean
  fetchedAt: number
  primary?: ProviderQuotaWindow
  secondary?: ProviderQuotaWindow
  windows: ProviderQuotaWindow[]
  error?: string
}

export const BUILT_IN_QUOTA_PROVIDERS: readonly BuiltInQuotaProvider[] = [
  { id: "anthropic", name: "Anthropic (Claude)", integrationID: "anthropic", source: "oauth" },
  { id: "anthropic-api", name: "Claude API", source: "console" },
  { id: "commandcode", name: "Command Code", integrationID: "commandcode", source: "api-key" },
  { id: "cursor", name: "Cursor", source: "local" },
  { id: "google-gemini-cli", name: "Gemini CLI", integrationID: "google", source: "oauth" },
  { id: "copilot", name: "GitHub Copilot", integrationID: "github-copilot", source: "oauth" },
  { id: "google-agy", name: "Google AGY", integrationID: "google", source: "oauth" },
  { id: "ollama-cloud", name: "Ollama Cloud", integrationID: "ollama-cloud", source: "api-key" },
  { id: "openai", name: "OpenAI", integrationID: "openai", source: "oauth" },
  { id: "opencode-go", name: "OpenCode Go", integrationID: "opencode", source: "console" },
  { id: "opencode", name: "OpenCode Zen", integrationID: "opencode", source: "console" },
  { id: "openrouter", name: "OpenRouter", integrationID: "openrouter", source: "api-key" },
  { id: "xai", name: "xAI", integrationID: "xai", source: "oauth" },
  { id: "alibaba-coding-plan", name: "Alibaba Coding Plan", integrationID: "alibaba-coding-plan", source: "api-key" },
  { id: "alibaba-token-plan", name: "Alibaba Token Plan", integrationID: "alibaba-token-plan", source: "api-key" },
  { id: "deepseek", name: "DeepSeek", integrationID: "deepseek", source: "api-key" },
  { id: "kimi-code-plan-global", name: "Kimi Code", integrationID: "kimi-code-plan-global", source: "api-key" },
  { id: "kimi-code-plan-cn", name: "Kimi Code (CN)", integrationID: "kimi-code-plan-cn", source: "api-key" },
  { id: "minimax-coding-plan", name: "MiniMax Token Plan", integrationID: "minimax-coding-plan", source: "api-key" },
  { id: "minimax-china-coding-plan", name: "MiniMax Token Plan (CN)", integrationID: "minimax-china-coding-plan", source: "api-key" },
  { id: "xiaomi", name: "Xiaomi MiMo", integrationID: "xiaomi", source: "api-key" },
  { id: "zai", name: "Z.ai Coding Plan", integrationID: "zai", source: "api-key" },
  { id: "zhipu", name: "Zhipu Coding Plan", integrationID: "zhipu", source: "api-key" },
]

type JsonRecord = Record<string, unknown>

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function finite(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return undefined
}

function firstFinite(record: JsonRecord, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = finite(record[key])
    if (value !== undefined) return value
  }
  return undefined
}

function timestamp(value: unknown): number | undefined {
  const numeric = finite(value)
  if (numeric !== undefined) return numeric > 10_000_000_000 ? Math.floor(numeric / 1000) : numeric
  if (typeof value !== "string") return undefined
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : undefined
}

function quotaWindowFromRecord(
  record: JsonRecord,
  label: string,
  usedKeys: string[] = ["used_percent", "utilization", "percentage"],
  remainingKeys: string[] = ["remaining_percent", "percent_remaining"],
  resetKeys: string[] = ["reset_at", "resets_at", "resetAt", "resetsAt"],
): ProviderQuotaWindow {
  return quotaWindow({
    label,
    percentRemaining: firstFinite(record, ...remainingKeys),
    usedPercent: firstFinite(record, ...usedKeys),
    resetAt: resetKeys.map((key) => record[key]).find((value) => value !== undefined),
  })
}

async function requestJson(url: string, apiKey: string, init: RequestInit = {}): Promise<unknown> {
  const headers = new Headers(init.headers)
  if (apiKey && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${apiKey}`)
  if (!headers.has("Accept")) headers.set("Accept", "application/json")
  const response = await fetch(url, { ...init, headers })
  if (!response.ok) throw new Error(`Consulta de cotas falhou (HTTP ${response.status})`)
  return response.json()
}

export function normalizeMimoCookieHeader(raw: string): string | undefined {
  if (/[\r\n]/.test(raw)) return undefined
  const accepted = new Set(["api-platform_serviceToken", "userId", "api-platform_ph", "api-platform_slh"])
  const required = ["api-platform_serviceToken", "userId"]
  const values = new Map<string, string>()
  for (const part of raw.trim().replace(/^cookie\s*:\s*/i, "").split(";")) {
    const item = part.trim()
    if (!item) continue
    const separator = item.indexOf("=")
    if (separator < 1) return undefined
    const key = item.slice(0, separator).trim()
    const value = item.slice(separator + 1).trim()
    if (!key || (accepted.has(key) && (!value || values.has(key)))) return undefined
    if (accepted.has(key)) values.set(key, value)
  }
  if (required.some((key) => !values.has(key))) return undefined
  return [...accepted].flatMap((key) => {
    const value = values.get(key)
    return value === undefined ? [] : [`${key}=${value}`]
  }).join("; ")
}

export function parseAlibabaCodingPlanUsage(value: unknown): ProviderQuotaWindow[] {
  if (!isRecord(value)) throw new Error("Resposta inválida do Alibaba Coding Plan")
  const windows: ProviderQuotaWindow[] = []
  for (const [key, label] of [["per5Hour", "5 horas"], ["perWeek", "Semanal"], ["perBillMonth", "Mensal"]] as const) {
    if (value[key] === undefined) continue
    const entry = value[key]
    if (!isRecord(entry)) throw new Error("Resposta inválida do Alibaba Coding Plan")
    const used = finite(entry.usedQuota)
    const limit = finite(entry.totalQuota)
    if (used === undefined || limit === undefined || limit <= 0) continue
    windows.push(quotaWindow({ label, usedPercent: (used / limit) * 100, resetAt: entry.resetTime }))
  }
  return windows
}

export function parseAlibabaTokenPlanUsage(value: unknown): ProviderQuotaWindow[] {
  if (!isRecord(value)) throw new Error("Resposta inválida do Alibaba Token Plan")
  const windows = new Map<string, { label: string; used?: number; reset?: unknown }>()
  for (const [field, fieldValue] of Object.entries(value)) {
    const match = /^per(\d+)(Hour|Day|Week|Month)(Percentage|ResetTime)$/.exec(field)
    if (!match) continue
    const [, count, unit, kind] = match
    const key = `${count}:${unit}`
    const entry = windows.get(key) ?? {
      label: count === "5" && unit === "Hour"
        ? "5 horas"
        : count === "1" && unit === "Week"
          ? "Semanal"
          : `${count} ${unit.toLowerCase()}${count === "1" ? "" : "s"}`,
    }
    if (kind === "Percentage") {
      const fraction = finite(fieldValue)
      if (fraction === undefined || fraction < 0 || fraction > 1) {
        throw new Error("Percentual inválido do Alibaba Token Plan")
      }
      entry.used = fraction * 100
    } else {
      entry.reset = fieldValue
    }
    windows.set(key, entry)
  }
  return [...windows.values()].flatMap((entry) =>
    entry.used === undefined
      ? []
      : [quotaWindow({ label: entry.label, usedPercent: entry.used, resetAt: entry.reset })],
  )
}

export function parseCursorUsageStats(value: unknown): ProviderQuotaWindow[] {
  if (!isRecord(value) || !Array.isArray(value.models)) return []
  const cursorModels = value.models.filter((entry) =>
    isRecord(entry) &&
    isRecord(entry.model) &&
    typeof entry.model.providerID === "string" &&
    entry.model.providerID.toLowerCase().includes("cursor"),
  )
  if (cursorModels.length === 0) return []
  const cost = cursorModels.reduce(
    (sum, entry) => sum + (isRecord(entry) ? finite(entry.cost) ?? 0 : 0),
    0,
  )
  const steps = cursorModels.reduce(
    (sum, entry) => sum + (isRecord(entry) ? finite(entry.steps) ?? 0 : 0),
    0,
  )
  return [{ label: "Uso estimado no ciclo", text: `$${cost.toFixed(2)} · ${steps} etapas` }]
}

async function readCursorUsageFromDatabase(): Promise<unknown> {
  const home = homedir()
  const dataDir = join(process.env.XDG_DATA_HOME?.trim() || join(home, ".local", "share"), "opencode")
  const override = process.env.OPENCODE_DB?.trim()
  const databasePath = override === ":memory:"
    ? override
    : isAbsolute(override || "")
      ? override!
      : resolve(dataDir, override || "opencode.db")
  if (databasePath === ":memory:") return { models: [] }

  const moduleName = "Bun" in globalThis ? "bun:sqlite" : "node:sqlite"
  const sqlite = await import(moduleName) as {
    Database?: new (path: string, options: { readonly: boolean }) => {
      query(sql: string): { all(...params: unknown[]): unknown[] }
      exec(sql: string): void
      close(): void
    }
    DatabaseSync?: new (path: string, options: { readOnly: boolean; open: boolean }) => {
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
  if (!database) return { models: [] }

  try {
    database.exec("PRAGMA query_only = ON; PRAGMA busy_timeout = 5000;")
    const now = Date.now()
    const start = new Date()
    start.setDate(1)
    start.setHours(0, 0, 0, 0)
    const sql = `
      SELECT session_id, time_created, data
      FROM session_message
      WHERE type = 'assistant' AND time_created >= ? AND time_created <= ?
      ORDER BY time_created ASC, id ASC
    `
    const rows = "query" in database
      ? database.query(sql).all(start.getTime(), now)
      : database.prepare(sql).all(start.getTime(), now)
    const totals = new Map<string, { steps: number; cost: number; fingerprints: Set<string> }>()
    for (const row of rows) {
      if (!isRecord(row) || typeof row.data !== "string") continue
      let message: unknown
      try {
        message = JSON.parse(row.data)
      } catch {
        continue
      }
      if (!isRecord(message) || !isRecord(message.model) || typeof message.model.providerID !== "string") continue
      const providerID = message.model.providerID
      if (!providerID.toLowerCase().includes("cursor")) continue
      const modelID = typeof message.model.id === "string" ? message.model.id : "unknown"
      const key = `${providerID}/${modelID}`
      const bucket = totals.get(key) ?? { steps: 0, cost: 0, fingerprints: new Set<string>() }
      const messageTime = isRecord(message.time) ? message.time : {}
      const fingerprint = JSON.stringify([
        row.time_created,
        messageTime.completed,
        providerID,
        modelID,
        message.cost,
        message.tokens,
      ])
      if (bucket.fingerprints.has(fingerprint)) continue
      bucket.fingerprints.add(fingerprint)
      bucket.steps += 1
      bucket.cost += finite(message.cost) ?? 0
      totals.set(key, bucket)
    }
    return {
      models: [...totals.entries()].map(([identity, value]) => {
        const separator = identity.indexOf("/")
        return {
          model: { providerID: identity.slice(0, separator), id: identity.slice(separator + 1) },
          steps: value.steps,
          cost: value.cost,
        }
      }),
    }
  } finally {
    database.close()
  }
}

async function resolveAlibabaCLI(): Promise<string | undefined> {
  const names = process.platform === "win32" ? ["bl.exe"] : ["bl"]
  const cwd = resolve(process.cwd())
  for (const directory of (process.env.PATH ?? "").split(delimiter)) {
    if (!directory || !isAbsolute(directory)) continue
    for (const name of names) {
      const candidate = resolve(directory, name)
      try {
        const file = await realpath(candidate)
        const details = await stat(file)
        const fromCwd = relative(cwd, file)
        if (
          !details.isFile() ||
          fromCwd === "" ||
          (fromCwd !== ".." && !fromCwd.startsWith(`..${sep}`) && !isAbsolute(fromCwd))
        ) continue
        return file
      } catch {
        // Ignore PATH entries without a usable executable.
      }
    }
  }
  return undefined
}

async function queryAlibabaCLI(providerID: string, executable: string): Promise<ProviderQuotaWindow[]> {
  const args = providerID === "alibaba-coding-plan"
    ? ["usage", "coding-plan", "--output", "json"]
    : ["usage", "token-plan", "--output", "json"]
  const stdout = await new Promise<string>((resolveOutput, reject) => {
    execFile(executable, args, {
      timeout: 10_000,
      maxBuffer: 256 * 1024,
      windowsHide: true,
      encoding: "utf8",
    }, (error, output) => {
      if (error) reject(new Error("Alibaba CLI não conseguiu consultar o plano"))
      else resolveOutput(output)
    })
  })
  let payload: unknown
  try {
    payload = JSON.parse(stdout)
  } catch {
    throw new Error("Resposta JSON inválida do Alibaba CLI")
  }
  if (isRecord(payload) && (payload.success === false || (typeof payload.code === "number" && payload.code >= 400))) {
    throw new Error("Alibaba CLI informou falha de autenticação ou consulta")
  }
  return providerID === "alibaba-coding-plan"
    ? parseAlibabaCodingPlanUsage(payload)
    : parseAlibabaTokenPlanUsage(payload)
}

async function localCredential(providerID: string): Promise<ResolvedProviderCredential | undefined> {
  if (providerID === "anthropic-api") {
    const raw = process.env.ANTHROPIC_CONSOLE_COOKIE
    if (raw === undefined) return undefined
    if ([...raw].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)) {
      throw new Error("Cookie do Claude API inválido")
    }
    const pairs = raw.trim().replace(/^cookie\s*:\s*/i, "").split(";")
    const values = pairs.flatMap((part) => {
      const separator = part.indexOf("=")
      return separator < 1 ? [] : [[part.slice(0, separator).trim(), part.slice(separator + 1).trim()] as const]
    })
    const sessionKeys = values.filter(([key]) => key === "sessionKey")
    const sessionKey = sessionKeys.length === 1 ? sessionKeys[0][1] : ""
    if (!sessionKey || /[\s",\\]/.test(sessionKey)) throw new Error("Cookie do Claude API inválido")
    return {
      type: "external",
      metadata: {
        cookie: `sessionKey=${sessionKey}`,
        ...(process.env.ANTHROPIC_CONSOLE_ORGANIZATION?.trim()
          ? { organization: process.env.ANTHROPIC_CONSOLE_ORGANIZATION.trim() }
          : {}),
      },
    }
  }

  if (providerID === "xiaomi") {
    let raw = process.env.MIMO_USAGE_COOKIE
    if (raw === undefined) {
      const configDir = process.env.OPENCODE_CONFIG_DIR?.trim()
        ? resolve(process.env.OPENCODE_CONFIG_DIR.trim())
        : join(process.env.XDG_CONFIG_HOME?.trim() || join(homedir(), ".config"), "opencode")
      try {
        const text = await readFile(join(configDir, "opencode-quota", "mimo.json"), "utf8")
        const config: unknown = JSON.parse(text)
        if (!isRecord(config) || Object.keys(config).length !== 1 || typeof config.cookie !== "string") {
          throw new Error("Arquivo de configuração do Xiaomi MiMo inválido")
        }
        raw = config.cookie
      } catch (error) {
        if (isRecord(error) && error.code === "ENOENT") return undefined
        throw error instanceof Error ? error : new Error("Não foi possível ler a configuração do Xiaomi MiMo")
      }
    }
    const cookie = normalizeMimoCookieHeader(raw)
    if (!cookie) throw new Error("Cookie do Xiaomi MiMo inválido")
    return { type: "external", metadata: { cookie } }
  }
}

export function safeGoogleQuotaError(providerID: string, error: unknown): string {
  const route = providerID === "google-agy" ? "Google AGY" : "Gemini CLI"
  const message = error instanceof Error ? error.message : ""
  if (
    message === "Autenticação OAuth do Google indisponível" ||
    message === "ID do projeto Google indisponível" ||
    message === `Resposta inválida do ${route}` ||
    message === `Nenhuma cota disponível em ${route}` ||
    /^Consulta de cotas falhou \(HTTP \d{3}\)$/.test(message)
  ) return message
  if (error instanceof SyntaxError) return `Resposta inválida do ${route}`
  return `Falha ao consultar ${route}`
}

async function queryProvider(
  providerID: string,
  credential: ResolvedProviderCredential,
): Promise<ProviderQuotaWindow[]> {
  if (providerID === "google-gemini-cli" || providerID === "google-agy") {
    if (credential.type !== "oauth" || !credential.access) {
      throw new Error("Autenticação OAuth do Google indisponível")
    }
    const metadata = credential.metadata ?? {}
    const projectID =
      [metadata.managedProjectId, metadata.quotaProjectId, metadata.projectId, metadata.projectID]
        .find((value): value is string => typeof value === "string" && value.trim() !== "")?.trim() ??
      process.env[providerID === "google-agy" ? "OPENCODE_AGY_PROJECT_ID" : "OPENCODE_GEMINI_PROJECT_ID"]?.trim() ??
      process.env.GOOGLE_CLOUD_PROJECT?.trim() ??
      process.env.GOOGLE_CLOUD_PROJECT_ID?.trim()
    if (!projectID) throw new Error("ID do projeto Google indisponível")
    const antigravity = providerID === "google-agy"
    const endpoint = antigravity
      ? "https://daily-cloudcode-pa.googleapis.com/v1internal:retrieveUserQuotaSummary"
      : "https://cloudcode-pa.googleapis.com/v1internal:retrieveUserQuota"
    const body = await requestJson(endpoint, credential.access, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": antigravity
          ? "antigravity/cli/1.5.8"
          : `GeminiCLI/codex-usage (${process.platform}; ${process.arch})`,
        ...(antigravity ? { "x-activity-request-id": randomUUID() } : {}),
      },
      body: JSON.stringify({ project: projectID }),
    })
    if (!isRecord(body)) throw new Error(`Resposta inválida do ${antigravity ? "Google AGY" : "Gemini CLI"}`)
    const buckets: Array<{ label: string; remaining: number; reset?: unknown }> = []
    if (antigravity) {
      for (const group of Array.isArray(body.groups) ? body.groups : []) {
        if (!isRecord(group) || !Array.isArray(group.buckets)) continue
        const family = typeof group.displayName === "string" ? group.displayName : "Cota"
        for (const item of group.buckets) {
          if (!isRecord(item) || typeof item.remainingFraction !== "number" ||
              !Number.isFinite(item.remainingFraction) || item.disabled === true) continue
          const window = typeof item.window === "string" ? item.window.replace(/_/g, " ") : "Limite"
          buckets.push({
            label: `${family} ${window}`,
            remaining: Math.min(100, Math.max(0, Math.round(item.remainingFraction * 100))),
            reset: item.resetTime,
          })
        }
      }
      if (buckets.length === 0 && Array.isArray(body.buckets)) {
        for (const item of body.buckets) {
          if (!isRecord(item) || typeof item.remainingFraction !== "number" ||
              !Number.isFinite(item.remainingFraction) || item.disabled === true) continue
          buckets.push({
            label: typeof item.displayName === "string" ? item.displayName : "Cota",
            remaining: Math.min(100, Math.max(0, Math.round(item.remainingFraction * 100))),
            reset: item.resetTime,
          })
        }
      }
    } else if (Array.isArray(body.buckets)) {
      for (const item of body.buckets) {
        if (!isRecord(item) || typeof item.modelId !== "string" ||
            typeof item.remainingFraction !== "number" || !Number.isFinite(item.remainingFraction)) continue
        const model = item.modelId.replace(/^gemini-/i, "").replace(/[-_]+/g, " ")
        buckets.push({
          label: `Gemini ${model}`,
          remaining: Math.min(100, Math.max(0, Math.round(item.remainingFraction * 100))),
          reset: item.resetTime,
        })
      }
    }
    if (buckets.length === 0) throw new Error(`Nenhuma cota disponível em ${antigravity ? "Google AGY" : "Gemini CLI"}`)
    return buckets.map((bucket) => quotaWindow({
      label: bucket.label,
      percentRemaining: bucket.remaining,
      resetAt: bucket.reset,
    }))
  }

  if (providerID === "anthropic-api") {
    const cookie = credential.metadata?.cookie
    if (typeof cookie !== "string") throw new Error("Cookie do Claude API indisponível")
    const headers = { Accept: "application/json", Cookie: cookie, Origin: "https://platform.claude.com", Referer: "https://platform.claude.com/settings/billing" }
    const organizations = await requestJson("https://platform.claude.com/api/organizations", "", { headers, redirect: "manual" })
    if (!Array.isArray(organizations)) throw new Error("Resposta de organizações inválida do Claude API")
    const candidates = organizations.filter((item): item is JsonRecord =>
      isRecord(item) && Array.isArray(item.capabilities) && item.capabilities.includes("api") &&
      typeof item.uuid === "string" && /^[A-Za-z0-9-]{1,64}$/.test(item.uuid),
    )
    const selectedOrganization = typeof credential.metadata?.organization === "string"
      ? candidates.filter((item) => item.uuid === credential.metadata?.organization || item.name === credential.metadata?.organization)
      : candidates
    if (selectedOrganization.length !== 1) {
      throw new Error("Configure uma organização Claude API única em ANTHROPIC_CONSOLE_ORGANIZATION")
    }
    const body = await requestJson(
      `https://platform.claude.com/api/organizations/${selectedOrganization[0].uuid}/prepaid/credits`,
      "",
      { headers, redirect: "manual" },
    )
    if (!isRecord(body) || typeof body.currency !== "string") throw new Error("Resposta de saldo inválida do Claude API")
    const amount = finite(body.amount)
    const exponent = isRecord(body.balance) && isRecord(body.balance.credits)
      ? finite(body.balance.credits.exponent) ?? 2
      : 2
    if (amount === undefined || !Number.isInteger(exponent) || exponent < 0 || exponent > 4) {
      throw new Error("Saldo do Claude API fora do formato esperado")
    }
    return [{ label: "Saldo", text: `${(amount / 10 ** exponent).toFixed(exponent)} ${body.currency.toUpperCase()}` }]
  }

  if (providerID === "xiaomi") {
    const cookie = credential.metadata?.cookie
    if (typeof cookie !== "string") throw new Error("Cookie do Xiaomi MiMo indisponível")
    const origin = "https://platform.xiaomimimo.com"
    const headers = {
      Accept: "application/json, text/plain, */*",
      Cookie: cookie,
      Origin: origin,
      Referer: `${origin}/#/console/balance`,
      "x-timeZone": `UTC${-new Date().getTimezoneOffset() >= 0 ? "+" : "-"}${String(Math.floor(Math.abs(new Date().getTimezoneOffset()) / 60)).padStart(2, "0")}:${String(Math.abs(new Date().getTimezoneOffset()) % 60).padStart(2, "0")}`,
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36",
    }
    const endpoints = await Promise.allSettled([
      requestJson(`${origin}/api/v1/tokenPlan/usage`, "", { headers, redirect: "manual" }),
      requestJson(`${origin}/api/v1/tokenPlan/detail`, "", { headers, redirect: "manual" }),
      requestJson(`${origin}/api/v1/balance`, "", { headers, redirect: "manual" }),
    ])
    const rows: ProviderQuotaWindow[] = []
    const usage = endpoints[0]
    if (usage.status === "fulfilled" && isRecord(usage.value) && usage.value.code === 0 && isRecord(usage.value.data)) {
      const monthUsage = usage.value.data.monthUsage
      const item = isRecord(monthUsage) && Array.isArray(monthUsage.items)
        ? monthUsage.items.find((entry) => isRecord(entry) && entry.name === "month_total_token")
        : undefined
      if (isRecord(item)) {
        const used = finite(item.used)
        const limit = finite(item.limit)
        if (used !== undefined && limit !== undefined && limit > 0) {
          rows.push(quotaWindow({ label: "Mensal (tokens)", usedPercent: (used / limit) * 100 }))
        }
      }
    }
    const balance = endpoints[2]
    if (balance.status === "fulfilled" && isRecord(balance.value) && balance.value.code === 0 && isRecord(balance.value.data)) {
      const total = finite(balance.value.data.balance)
      const currency = typeof balance.value.data.currency === "string" ? balance.value.data.currency : "créditos"
      if (total !== undefined) rows.push({ label: "Saldo", text: `${total} ${currency}` })
    }
    if (rows.length === 0) throw new Error("Xiaomi MiMo não retornou cotas ou saldo utilizáveis")
    return rows
  }

  const secret = credential.type === "oauth" ? credential.access : credential.type === "key" ? credential.key : undefined
  if (!secret) throw new Error("Credencial incompatível com o adaptador de cotas")

  if (providerID === "anthropic" && credential.type === "oauth") {
    const body = await requestJson("https://api.anthropic.com/api/oauth/usage", secret, {
      headers: { "anthropic-beta": "oauth-2025-04-20" },
    })
    if (!isRecord(body)) throw new Error("Resposta inválida da Anthropic")
    return [
      ...(["five_hour", "seven_day", "seven_day_sonnet", "seven_day_opus"] as const).flatMap((key) => {
        const item = body[key]
        if (!isRecord(item)) return []
        return [quotaWindowFromRecord(item, key.replaceAll("_", " "))]
      }),
    ]
  }

  if (providerID === "copilot" && credential.type === "oauth") {
    const headers = {
      Authorization: `token ${secret}`,
      "Editor-Version": "vscode/1.96.2",
      "Editor-Plugin-Version": "copilot-chat/0.26.7",
      "User-Agent": "GitHubCopilotChat/0.26.7",
      "X-GitHub-Api-Version": "2025-04-01",
    }
    const body = await requestJson("https://api.github.com/copilot_internal/user", secret, { headers })
    if (!isRecord(body)) throw new Error("Resposta inválida do GitHub Copilot")
    const quota = isRecord(body.quota_snapshots) ? body.quota_snapshots : {}
    const premium = isRecord(quota.premium_interactions) ? quota.premium_interactions : {}
    const remaining = firstFinite(premium, "quota_remaining", "remaining")
    const entitlement = finite(premium.entitlement)
    const reported = finite(premium.percent_remaining)
    const percent =
      reported !== undefined && reported >= 0 && reported <= 100
        ? reported
        : remaining !== undefined && entitlement !== undefined && entitlement > 0
          ? (remaining / entitlement) * 100
          : undefined
    if (premium.unlimited === true) return [{ label: "Interações premium", text: "Ilimitado" }]
    if (percent === undefined) throw new Error("GitHub Copilot não retornou uma cota utilizável")
    return [
      quotaWindow({
        label: typeof body.copilot_plan === "string" ? `Interações (${body.copilot_plan})` : "Interações premium",
        percentRemaining: percent,
        resetAt: body.quota_reset_date_utc ?? body.quota_reset_date,
      }),
    ]
  }

  if (providerID === "commandcode") {
    const identity = await requestJson("https://api.commandcode.ai/alpha/whoami?limits=1", secret)
    if (!isRecord(identity) || identity.success !== true) throw new Error("Resposta inválida do Command Code")
    const org = isRecord(identity.org) && typeof identity.org.id === "string" ? identity.org.id : undefined
    const url = new URL("https://api.commandcode.ai/alpha/billing/credits")
    if (org) url.searchParams.set("orgId", org)
    const body = await requestJson(url.toString(), secret)
    const limits = isRecord(body) && isRecord(body.windowLimits) ? body.windowLimits : undefined
    if (!limits) throw new Error("Resposta de cotas inválida do Command Code")
    return (["fiveHour", "weekly"] as const).flatMap((key) => {
      const item = limits[key]
      if (!isRecord(item)) return []
      const cap = finite(item.cap)
      const used = finite(item.used)
      if (cap === undefined || used === undefined || cap <= 0) return []
      return [quotaWindow({ label: key === "fiveHour" ? "5h" : "Semanal", usedPercent: (used / cap) * 100, resetAt: item.resetAt })]
    })
  }

  if (providerID === "openrouter") {
    const body = await requestJson("https://openrouter.ai/api/v1/key", secret)
    const data = isRecord(body) && isRecord(body.data) ? body.data : undefined
    if (!data) throw new Error("Resposta de cotas inválida do OpenRouter")
    const limit = finite(data.limit)
    const usage = finite(data.usage)
    const remaining = finite(data.limit_remaining)
    if (remaining !== undefined && limit !== undefined && limit > 0) {
      return [quotaWindow({ label: "Crédito", percentRemaining: (remaining / limit) * 100 })]
    }
    if (limit !== undefined && usage !== undefined && limit > 0) {
      return [quotaWindow({ label: "Crédito", usedPercent: (usage / limit) * 100 })]
    }
    return []
  }

  if (providerID === "deepseek") {
    const body = await requestJson("https://api.deepseek.com/user/balance", secret)
    const balances = isRecord(body) && Array.isArray(body.balance_infos) ? body.balance_infos : []
    return balances.flatMap((entry) => {
      if (!isRecord(entry)) return []
      const currency = typeof entry.currency === "string" ? entry.currency.toUpperCase() : ""
      if (currency !== "USD" && currency !== "CNY") return []
      const balance = finite(entry.total_balance)
      return balance === undefined ? [] : [{ label: `Saldo ${currency}`, text: `${balance} ${currency}` }]
    })
  }

  if (providerID === "ollama-cloud") {
    const body = await requestJson("https://ollama.com/api/balance", secret)
    if (!isRecord(body)) throw new Error("Resposta inválida do Ollama Cloud")
    const included = isRecord(body.included) ? body.included : {}
    return (["session", "weekly"] as const).flatMap((key) => {
      const item = included[key]
      if (!isRecord(item)) return []
      const percent = finite(item.remaining_percent)
      return percent === undefined ? [] : [quotaWindow({ label: key === "session" ? "Sessão" : "Semanal", percentRemaining: percent, resetAt: item.resets_at })]
    })
  }

  if (providerID === "kimi-code-plan-global" || providerID === "kimi-code-plan-cn") {
    const base = providerID.endsWith("-cn") ? "https://api.kimi.com/coding/v1" : "https://api.kimi.ai/coding/v1"
    const body = await requestJson(`${base}/usages`, secret)
    if (!isRecord(body)) throw new Error("Resposta inválida do Kimi Code")
    const data = isRecord(body.data) ? body.data : body
    const rows: ProviderQuotaWindow[] = []
    if (isRecord(data.usage)) {
      const item = data.usage
      const label = typeof item.name === "string" ? item.name : "Semanal"
      rows.push(quotaWindowFromRecord(item, label, ["used_percent", "utilization", "percentage"], ["percent_remaining"], ["reset_at", "resetAt", "reset_in", "ttl"]))
    }
    if (Array.isArray(data.limits)) {
      for (const [index, entry] of data.limits.entries()) {
        if (!isRecord(entry)) continue
        const item = isRecord(entry.detail) ? entry.detail : entry
        const label = typeof entry.name === "string" ? entry.name : typeof item.name === "string" ? item.name : `Limite ${index + 1}`
        const limit = finite(item.limit)
        const used = finite(item.used)
        if (limit !== undefined && used !== undefined && limit > 0) rows.push(quotaWindow({ label, usedPercent: (used / limit) * 100, resetAt: item.reset_at ?? item.resetAt }))
      }
    }
    return rows
  }

  if (providerID === "minimax-coding-plan" || providerID === "minimax-china-coding-plan") {
    const china = providerID === "minimax-china-coding-plan"
    const url = china ? "https://api.minimaxi.com/v1/token_plan/remains" : "https://api.minimax.io/v1/api/openplatform/coding_plan/remains"
    const body = await requestJson(url, secret)
    const models = isRecord(body) && Array.isArray(body.model_remains) ? body.model_remains : []
    const model = models.find((item) => isRecord(item) && typeof item.model_name === "string")
    if (!isRecord(model)) return []
    return [
      ...(["current_interval_remaining_percent", "current_weekly_remaining_percent"] as const).flatMap((key, index) => {
        const percent = finite(model[key])
        return percent === undefined ? [] : [quotaWindow({ label: index === 0 ? "5 horas" : "Semanal", percentRemaining: percent })]
      }),
    ]
  }

  if (providerID === "zai" || providerID === "zhipu") {
    const china = providerID === "zhipu"
    const url = china
      ? "https://bigmodel.cn/api/monitor/usage/quota/limit"
      : "https://api.z.ai/api/monitor/usage/quota/limit"
    const body = await requestJson(url, secret, {
      headers: { Authorization: secret, "Content-Type": "application/json" },
    })
    const data = isRecord(body) && isRecord(body.data) ? body.data : body
    const limits = isRecord(data) && Array.isArray(data.limits) ? data.limits : undefined
    if (!limits) throw new Error("Resposta de cotas inválida do provedor GLM")
    return limits.flatMap((entry) => {
      if (!isRecord(entry)) return []
      const percentage = finite(entry.percentage)
      if (percentage === undefined) return []
      const reset = finite(entry.nextResetTime)
      return [
        quotaWindow({
          label: typeof entry.type === "string" ? entry.type : "Limite",
          usedPercent: percentage,
          resetAt: reset,
        }),
      ]
    })
  }

  if (providerID === "xai" && credential.type === "oauth") {
    const body = await requestJson("https://cli-chat-proxy.grok.com/v1/billing?format=credits", secret)
    const config = isRecord(body) && isRecord(body.config) ? body.config : undefined
    if (!config) throw new Error("Resposta de cotas inválida do xAI")
    const period = isRecord(config.currentPeriod) ? config.currentPeriod : {}
    const used = finite(config.creditUsagePercent)
    if (used === undefined && !Object.keys(period).length) return []
    return [
      quotaWindow({
        label: typeof period.type === "string" ? period.type : "Créditos",
        usedPercent: used ?? 0,
        resetAt: period.end,
      }),
    ]
  }

  if (providerID === "opencode-go" && credential.type === "oauth") {
    const body = await requestJson("https://opencode.ai/zen/go/v1/usage", secret)
    const usage = isRecord(body) && isRecord(body.usage) ? body.usage : undefined
    if (!usage) throw new Error("Resposta de cotas inválida do OpenCode Go")
    return ([
      ["rolling", "5 horas"],
      ["weekly", "Semanal"],
      ["monthly", "Mensal"],
    ] as const).flatMap(([key, label]) => {
      const item = usage[key]
      if (!isRecord(item)) return []
      const used = finite(item.percent)
      return used === undefined ? [] : [quotaWindow({ label, usedPercent: used, resetAt: item.resetsAt })]
    })
  }

  if (providerID === "opencode" && credential.type === "oauth") {
    const server =
      typeof credential.metadata?.server === "string"
        ? credential.metadata.server.replace(/\/+$/, "")
        : "https://opencode.ai/console"
    const headers: Record<string, string> = { Authorization: `Bearer ${secret}`, Accept: "application/json" }
    if (typeof credential.metadata?.orgID === "string") headers["x-org-id"] = credential.metadata.orgID
    const fetchConsole = async (route: string) =>
      requestJson(`${server}/api/${route}`, secret, { headers, redirect: "manual" })
    const [balanceBody, limitBody, dailyBody] = await Promise.all([
      fetchConsole("billing/status"),
      fetchConsole("billing/account"),
      fetchConsole("usage/cost-by-day"),
    ])
    if (!isRecord(balanceBody) || !isRecord(limitBody) || !Array.isArray(dailyBody)) {
      throw new Error("Resposta inválida do OpenCode Zen")
    }
    const balance = finite(balanceBody.balanceMicroCents)
    const limitRaw = limitBody.creditLimitMicroCents
    const limit = limitRaw === null ? undefined : finite(limitRaw)
    const now = new Date()
    const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`
    const spent = dailyBody.reduce((sum, entry) => {
      if (!isRecord(entry) || typeof entry.date !== "string" || !entry.date.startsWith(month)) return sum
      return sum + (finite(entry.totalCostMicroCents) ?? 0)
    }, 0)
    const windows: ProviderQuotaWindow[] = []
    if (limit !== undefined && limit > 0) {
      windows.push(
        quotaWindow({
          label: "Mensal",
          usedPercent: (spent / limit) * 100,
          resetAt: Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1) / 1000,
        }),
      )
    }
    if (balance !== undefined) {
      windows.push({
        label: "Saldo",
        text: `${(balance / 100_000_000).toFixed(2)} USD`,
      })
    }
    return windows
  }

  return []
}

export async function readProviderQuotaAccounts(
  api: QuotaIntegrationApi,
  options: { cursorStats?: () => Promise<unknown> } = {},
): Promise<ProviderQuotaAccount[]> {
  const accounts: ProviderQuotaAccount[] = []
  for (const provider of BUILT_IN_QUOTA_PROVIDERS) {
    if (provider.id === "cursor") {
      try {
        const windows = parseCursorUsageStats(
          await (options.cursorStats ?? readCursorUsageFromDatabase)(),
        )
        if (windows.length > 0) {
          accounts.push({
            id: "cursor-local-history",
            providerID: provider.id,
            providerName: provider.name,
            label: provider.name,
            email: "",
            active: false,
            ok: true,
            authStatus: "ok",
            planType: "",
            limitReached: false,
            fetchedAt: Math.floor(Date.now() / 1000),
            ...(windows[0] ? { primary: windows[0] } : {}),
            windows,
          })
        }
      } catch {
        // Session statistics are also displayed in the Usage tab; don't fail quota data because of them.
      }
      continue
    }

    if (provider.id === "alibaba-coding-plan" || provider.id === "alibaba-token-plan") {
      const executable = await resolveAlibabaCLI()
      if (!executable) continue
      try {
        const windows = await queryAlibabaCLI(provider.id, executable)
        if (windows.length > 0) {
          accounts.push({
            id: `${provider.id}-cli`,
            providerID: provider.id,
            providerName: provider.name,
            label: provider.name,
            email: "",
            active: false,
            ok: true,
            authStatus: "ok",
            planType: "",
            limitReached: windows.some((window) => window.remainingPercent === 0),
            fetchedAt: Math.floor(Date.now() / 1000),
            ...(windows[0] ? { primary: windows[0] } : {}),
            ...(windows[1] ? { secondary: windows[1] } : {}),
            windows,
          })
        }
      } catch (error) {
        accounts.push({
          id: `${provider.id}-cli`,
          providerID: provider.id,
          providerName: provider.name,
          label: provider.name,
          email: "",
          active: false,
          ok: false,
          authStatus: "unknown",
          planType: "",
          limitReached: false,
          fetchedAt: Math.floor(Date.now() / 1000),
          windows: [],
          error: error instanceof Error ? error.message : "Falha ao consultar Alibaba CLI",
        })
      }
      continue
    }

    if (provider.id === "anthropic-api" || provider.id === "xiaomi") {
      try {
        const credential = await localCredential(provider.id)
        if (!credential) continue
        const windows = await queryProvider(provider.id, credential)
        accounts.push({
          id: `${provider.id}-local`,
          providerID: provider.id,
          providerName: provider.name,
          label: provider.name,
          email: "",
          active: false,
          ok: true,
          authStatus: "ok",
          planType: "",
          limitReached: windows.some((window) => window.remainingPercent === 0),
          fetchedAt: Math.floor(Date.now() / 1000),
          ...(windows[0] ? { primary: windows[0] } : {}),
          ...(windows[1] ? { secondary: windows[1] } : {}),
          windows,
        })
      } catch (error) {
        accounts.push({
          id: `${provider.id}-local`,
          providerID: provider.id,
          providerName: provider.name,
          label: provider.name,
          email: "",
          active: false,
          ok: false,
          authStatus: "unknown",
          planType: "",
          limitReached: false,
          fetchedAt: Math.floor(Date.now() / 1000),
          windows: [],
          error: error instanceof Error ? error.message : "Falha ao consultar configuração local",
        })
      }
      continue
    }

    if (!provider.integrationID || provider.id === "openai") continue
    if (!["anthropic", "copilot", "commandcode", "google-gemini-cli", "google-agy", "openrouter", "deepseek", "ollama-cloud", "kimi-code-plan-global", "kimi-code-plan-cn", "minimax-coding-plan", "minimax-china-coding-plan", "zai", "zhipu", "xai", "opencode-go", "opencode"].includes(provider.id)) continue
    let integration: Awaited<ReturnType<QuotaIntegrationApi["get"]>>
    try {
      integration = await api.get({ integrationID: provider.integrationID })
    } catch {
      continue
    }
    const connections = integration.data.connections.filter((connection) => connection.type === "credential")
    let active: ProviderConnection | undefined
    try {
      active = await api.connection.active(provider.integrationID)
    } catch {
      active = undefined
    }
    for (const connection of connections) {
      if (!connection.id) continue
      const label = connection.label || provider.name
      const base = {
        id: connection.id,
        providerID: provider.id,
        providerName: provider.name,
        label,
        email: label.includes("@") ? label : "",
        active: connection.id === active?.id,
        planType: "",
        limitReached: false,
        fetchedAt: Math.floor(Date.now() / 1000),
      }
      try {
        const credential = await api.connection.resolve(connection)
        if (!credential) throw new Error("Credencial indisponível")
        const windows = await queryProvider(provider.id, credential)
        accounts.push({
          ...base,
          ok: true,
          authStatus: "ok",
          limitReached: windows.some((window) => window.remainingPercent === 0),
          ...(windows[0] ? { primary: windows[0] } : {}),
          ...(windows[1] ? { secondary: windows[1] } : {}),
          windows,
        })
      } catch (error) {
        const isGoogleRoute = provider.id === "google-gemini-cli" || provider.id === "google-agy"
        const message = isGoogleRoute
          ? safeGoogleQuotaError(provider.id, error)
          : error instanceof Error ? error.message : "Falha ao consultar o provedor"
        accounts.push({
          ...base,
          ok: false,
          authStatus: /HTTP (401|403)/.test(message) ? "expired" : "unknown",
          windows: [],
          error: message,
        })
      }
    }
  }
  return accounts
}

export function quotaWindow(input: {
  label: string
  percentRemaining?: unknown
  usedPercent?: unknown
  resetAt?: unknown
}): ProviderQuotaWindow {
  const remaining = finite(input.percentRemaining)
  const used = finite(input.usedPercent)
  const percent = remaining ?? (used === undefined ? undefined : 100 - used)
  const resetAt = timestamp(input.resetAt)
  return {
    label: input.label,
    ...(percent === undefined ? {} : { remainingPercent: Math.min(100, Math.max(0, percent)) }),
    ...(resetAt === undefined ? {} : { resetAt }),
  }
}
