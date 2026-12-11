export type ProviderAuthStatus = "ok" | "required" | "expired" | "unknown"

export interface ProviderUsageWindow {
  label?: string
  usedPercent?: number
  remainingPercent?: number
  windowSeconds?: number
  resetAt?: number
  text?: string
}

export interface ProviderUsageAccount {
  id: string
  providerID?: string
  providerName?: string
  label: string
  email: string
  active: boolean
  ok: boolean
  planType: string
  limitReached: boolean
  authStatus: ProviderAuthStatus
  fetchedAt?: number
  primary?: ProviderUsageWindow
  secondary?: ProviderUsageWindow
  windows?: ProviderUsageWindow[]
  error?: string
}

export interface ProviderUsageResult {
  ok: boolean
  accounts: ProviderUsageAccount[]
  fetchedAt: number
  error?: string
}

const analyticsTokensSchema = {
  type: "object",
  properties: {
    input: { type: "number" },
    output: { type: "number" },
    reasoning: { type: "number" },
    cache: {
      type: "object",
      properties: { read: { type: "number" }, write: { type: "number" } },
      required: ["read", "write"],
      additionalProperties: false,
    },
  },
  required: ["input", "output", "reasoning", "cache"],
  additionalProperties: false,
} as const

const analyticsModelSchema = {
  type: "object",
  properties: {
    model: {
      type: "object",
      properties: { providerID: { type: "string" }, id: { type: "string" } },
      required: ["providerID", "id"],
      additionalProperties: false,
    },
    date: { type: "string" },
    steps: { type: "number" },
    cost: { type: "number" },
    unpricedTokens: { type: "number" },
    tokens: analyticsTokensSchema,
  },
  required: ["model", "steps", "cost", "tokens"],
  additionalProperties: false,
} as const

const analyticsOutputSchema = {
  type: "object",
  properties: {
    range: {
      type: "object",
      properties: { from: { type: "number" }, to: { type: "number" } },
      required: ["from", "to"],
      additionalProperties: false,
    },
    sessions: { type: "number" },
    tokens: analyticsTokensSchema,
    cost: { type: "number" },
    activity: {
      type: "array",
      items: {
        type: "object",
        properties: { date: { type: "string" }, steps: { type: "number" } },
        required: ["date", "steps"],
        additionalProperties: false,
      },
    },
    models: { type: "array", items: analyticsModelSchema },
    modelDays: { type: "array", items: analyticsModelSchema },
    sessionOptions: {
      type: "array",
      items: {
        type: "object",
        properties: { id: { type: "string" }, title: { type: "string" } },
        required: ["id", "title"],
        additionalProperties: false,
      },
    },
    providerSessions: { type: "object", additionalProperties: { type: "number" } },
  },
  required: ["range", "sessions", "tokens", "cost", "activity", "models"],
  additionalProperties: false,
} as const

const windowSchema = {
  type: "object",
  properties: {
    label: { type: "string" },
    usedPercent: { type: "number" },
    remainingPercent: { type: "number" },
    windowSeconds: { type: "number" },
    resetAt: { type: "number" },
    text: { type: "string" },
  },
  additionalProperties: false,
} as const

const accountSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    providerID: { type: "string" },
    providerName: { type: "string" },
    label: { type: "string" },
    email: { type: "string" },
    active: { type: "boolean" },
    ok: { type: "boolean" },
    planType: { type: "string" },
    limitReached: { type: "boolean" },
    authStatus: { type: "string", enum: ["ok", "required", "expired", "unknown"] },
    fetchedAt: { type: "number" },
    primary: windowSchema,
    secondary: windowSchema,
    windows: { type: "array", items: windowSchema },
    error: { type: "string" },
  },
  required: ["id", "label", "email", "active", "ok", "planType", "limitReached", "authStatus"],
  additionalProperties: false,
} as const

export const ProviderUsage = {
  id: "provider-usage.usage",
  methods: {
    read: {
      input: {
        type: "object",
        properties: { fresh: { type: "boolean" } },
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          accounts: { type: "array", items: accountSchema },
          fetchedAt: { type: "number" },
          error: { type: "string" },
        },
        required: ["ok", "accounts", "fetchedAt"],
        additionalProperties: false,
      },
    },
    activate: {
      input: {
        type: "object",
        properties: { credentialID: { type: "string" } },
        required: ["credentialID"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { ok: { type: "boolean" }, error: { type: "string" } },
        required: ["ok"],
        additionalProperties: false,
      },
    },
    analytics: {
      input: {
        type: "object",
        properties: {
          range: { type: "string", enum: ["today", "24h", "7d", "30d", "90d", "all"] },
          sessionID: { type: "string", minLength: 1, maxLength: 256, pattern: "^[^\\u0000-\\u001F\\u007F]+$" },
        },
        required: ["range"],
        additionalProperties: false,
      },
      output: analyticsOutputSchema,
    },
  },
  events: {},
} as const
