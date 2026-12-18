"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ProviderUsage = void 0;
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
};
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
};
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
};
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
};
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
};
const failoverDestinationSchema = {
    type: "object",
    properties: {
        providerID: { type: "string" },
        modelID: { type: "string" },
        variant: { type: "string" },
    },
    required: ["providerID", "modelID"],
    additionalProperties: false,
};
const failoverPolicySchema = {
    type: "object",
    properties: {
        version: { type: "number" },
        providerID: { type: "string" },
        accountSwitchEnabled: { type: "boolean" },
        accountOrder: { type: "array", items: { type: "string" } },
        pauseScheduledPrompts: { type: "boolean" },
        fallbackMode: { type: "string", enum: ["stop", "ask", "preset"] },
        destination: failoverDestinationSchema,
    },
    required: [
        "version",
        "providerID",
        "accountSwitchEnabled",
        "accountOrder",
        "pauseScheduledPrompts",
        "fallbackMode",
    ],
    additionalProperties: false,
};
const failoverCapabilitiesSchema = {
    type: "object",
    properties: {
        sameProviderAccountBinding: { type: "boolean" },
        automaticCrossProvider: { type: "boolean" },
        manualSessionModelRecovery: { type: "boolean" },
        scheduledPauseAttribution: { type: "boolean" },
    },
    required: [
        "sameProviderAccountBinding",
        "automaticCrossProvider",
        "manualSessionModelRecovery",
        "scheduledPauseAttribution",
    ],
    additionalProperties: false,
};
const failoverPrepareInputSchema = {
    type: "object",
    properties: {
        providerID: { type: "string" },
        accountID: { type: "string" },
    },
    required: ["providerID"],
    additionalProperties: false,
};
const failoverPrepareOutputSchema = {
    type: "object",
    properties: {
        pause: { type: "boolean" },
        action: { type: "string", enum: ["none", "activate", "pause"] },
        providerID: { type: "string" },
        accountID: { type: "string" },
        reason: { type: "string" },
        resetAt: { type: "number" },
    },
    required: ["pause", "action", "providerID", "reason"],
    additionalProperties: false,
};
const failoverOutputSchema = {
    type: "object",
    properties: {
        ok: { type: "boolean" },
        policies: { type: "array", items: failoverPolicySchema },
        capabilities: failoverCapabilitiesSchema,
        error: { type: "string" },
    },
    required: ["ok", "policies", "capabilities"],
    additionalProperties: false,
};
exports.ProviderUsage = {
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
                    sessionID: { type: "string", minLength: 1, maxLength: 256 },
                },
                required: ["range"],
                additionalProperties: false,
            },
            output: analyticsOutputSchema,
        },
        failoverRead: {
            input: {
                type: "object",
                properties: {},
                additionalProperties: false,
            },
            output: failoverOutputSchema,
        },
        failoverWrite: {
            input: {
                type: "object",
                properties: { policy: failoverPolicySchema },
                required: ["policy"],
                additionalProperties: false,
            },
            output: failoverOutputSchema,
        },
        failoverPrepareScheduled: {
            input: failoverPrepareInputSchema,
            output: failoverPrepareOutputSchema,
        },
    },
    events: {},
};
