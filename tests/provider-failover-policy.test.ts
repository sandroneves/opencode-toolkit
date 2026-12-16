import { describe, expect, it } from "vitest"
import {
  FAILOVER_CAPABILITIES,
  defaultProviderFailoverPolicy,
  normalizeProviderFailoverPolicy,
  normalizeProviderFailoverPolicies,
  upsertProviderFailoverPolicy,
  type ProviderFailoverPolicy,
} from "../src/provider-usage/failover-policy"

const validPreset: Record<string, unknown> = {
  version: 1,
  providerID: "openai",
  accountSwitchEnabled: true,
  accountOrder: ["acct-b", "acct-c"],
  pauseScheduledPrompts: true,
  fallbackMode: "preset",
  destination: { providerID: "anthropic", modelID: "claude-x", variant: "high" },
}

describe("provider failover policy defaults and capabilities", () => {
  it("is fail-closed and normalizes the provider id", () => {
    expect(defaultProviderFailoverPolicy(" OpenAI ")).toEqual({
      version: 1,
      providerID: "openai",
      accountSwitchEnabled: false,
      accountOrder: [],
      pauseScheduledPrompts: false,
      fallbackMode: "stop",
    })
  })

  it("returns independent objects and arrays", () => {
    const first = defaultProviderFailoverPolicy("openai")
    const second = defaultProviderFailoverPolicy("openai")
    ;(first.accountOrder as string[]).push("acct-b")
    expect(second.accountOrder).toEqual([])
    expect(first).not.toBe(second)
  })

  it("exposes the Phase B capabilities exactly", () => {
    expect(FAILOVER_CAPABILITIES).toEqual({
      sameProviderAccountBinding: false,
      automaticCrossProvider: true,
      manualSessionModelRecovery: true,
      scheduledPauseAttribution: true,
    })
  })

  it("rejects invalid default provider ids", () => {
    expect(() => defaultProviderFailoverPolicy("")).toThrow(TypeError)
    expect(() => defaultProviderFailoverPolicy("")).toThrow(/invalid/)
    expect(() => defaultProviderFailoverPolicy("x".repeat(129))).toThrow(/invalid/)
    expect(() => defaultProviderFailoverPolicy(undefined as never)).toThrow(/invalid/)
    expect(defaultProviderFailoverPolicy("x".repeat(128)).providerID).toHaveLength(128)
  })
})

describe("normalizeProviderFailoverPolicy", () => {
  it("trims, lowercases provider ids, trims entries and dedupes preserving order", () => {
    const normalized = normalizeProviderFailoverPolicy({
      ...validPreset,
      providerID: " OpenAI ",
      accountOrder: [" acct-b ", "acct-c", "acct-b", " acct-c "],
      destination: { providerID: " Anthropic ", modelID: " claude-x ", variant: " high " },
    })
    expect(normalized).toEqual({
      version: 1,
      providerID: "openai",
      accountSwitchEnabled: true,
      accountOrder: ["acct-b", "acct-c"],
      pauseScheduledPrompts: true,
      fallbackMode: "preset",
      destination: { providerID: "anthropic", modelID: "claude-x", variant: "high" },
    })
  })

  it("drops destination for non-preset modes", () => {
    for (const fallbackMode of ["stop", "ask"] as const) {
      const normalized = normalizeProviderFailoverPolicy({ ...validPreset, fallbackMode })
      expect(normalized.destination).toBeUndefined()
      expect("destination" in normalized).toBe(false)
    }
  })

  it("accepts a preset without variant and drops an empty variant", () => {
    const { destination: _ignored, ...withoutDestination } = validPreset
    const destination = { providerID: "anthropic", modelID: "claude-x" }
    expect(normalizeProviderFailoverPolicy({ ...withoutDestination, destination }).destination)
      .toEqual(destination)
    expect(normalizeProviderFailoverPolicy({
      ...withoutDestination,
      destination: { ...destination, variant: "  " },
    }).destination).toEqual(destination)
    expect(normalizeProviderFailoverPolicy({
      ...withoutDestination,
      destination: { ...destination, variant: "v".repeat(128) },
    }).destination?.variant).toHaveLength(128)
  })

  it("does not mutate or alias its input", () => {
    const input = structuredClone(validPreset)
    const normalized = normalizeProviderFailoverPolicy(input)
    normalized.destination!.modelID = "changed"
    ;(normalized.accountOrder as string[]).push("acct-z")
    expect(input).toEqual(validPreset)
  })

  it.each([
    ["non-object", null],
    ["array", []],
    ["wrong version", { ...validPreset, version: 2 }],
    ["empty provider", { ...validPreset, providerID: "  " }],
    ["long provider", { ...validPreset, providerID: "x".repeat(129) }],
    ["missing switch boolean", { ...validPreset, accountSwitchEnabled: undefined }],
    ["non-boolean switch", { ...validPreset, accountSwitchEnabled: "yes" }],
    ["missing pause boolean", { ...validPreset, pauseScheduledPrompts: undefined }],
    ["non-boolean pause", { ...validPreset, pauseScheduledPrompts: 1 }],
    ["accountOrder not array", { ...validPreset, accountOrder: "acct-b" }],
    ["accountOrder empty entry", { ...validPreset, accountOrder: ["  "] }],
    ["accountOrder non-string entry", { ...validPreset, accountOrder: [42] }],
    ["accountOrder long entry", { ...validPreset, accountOrder: ["a".repeat(257)] }],
    ["invalid fallbackMode", { ...validPreset, fallbackMode: "retry" }],
    ["missing fallbackMode", { ...validPreset, fallbackMode: undefined }],
    ["preset missing destination", { ...validPreset, destination: undefined }],
    ["preset destination missing model", { ...validPreset, destination: { providerID: "anthropic" } }],
    ["preset destination empty provider", { ...validPreset, destination: { providerID: "", modelID: "m" } }],
    ["preset destination long model", { ...validPreset, destination: { providerID: "anthropic", modelID: "m".repeat(257) } }],
    ["preset destination long variant", { ...validPreset, destination: { providerID: "anthropic", modelID: "m", variant: "v".repeat(129) } }],
    ["preset destination non-string variant", { ...validPreset, destination: { providerID: "anthropic", modelID: "m", variant: 3 } }],
  ])("rejects %s", (_label, input) => {
    expect(() => normalizeProviderFailoverPolicy(input)).toThrow(TypeError)
    expect(() => normalizeProviderFailoverPolicy(input)).toThrow(/invalid/)
  })

  it("accepts boundary lengths", () => {
    const normalized = normalizeProviderFailoverPolicy({
      ...validPreset,
      providerID: "x".repeat(128),
      accountOrder: ["a".repeat(256)],
      destination: { providerID: "y".repeat(256), modelID: "m".repeat(256), variant: "v".repeat(128) },
    })
    expect(normalized.providerID).toHaveLength(128)
    expect(normalized.accountOrder[0]).toHaveLength(256)
    expect(normalized.destination?.providerID).toHaveLength(256)
    expect(normalized.destination?.modelID).toHaveLength(256)
  })
})

describe("normalizeProviderFailoverPolicies", () => {
  const other: ProviderFailoverPolicy = {
    version: 1,
    providerID: "anthropic",
    accountSwitchEnabled: false,
    accountOrder: [],
    pauseScheduledPrompts: false,
    fallbackMode: "ask",
  }

  it("accepts an array, drops invalid entries and dedupes by provider keeping first", () => {
    const duplicate = { ...validPreset, accountSwitchEnabled: false }
    const result = normalizeProviderFailoverPolicies([validPreset, { nope: true }, duplicate, other, null])
    expect(result.map((policy) => policy.providerID)).toEqual(["openai", "anthropic"])
    expect(result[0].accountSwitchEnabled).toBe(true)
  })

  it("accepts the stored { policies } envelope", () => {
    expect(normalizeProviderFailoverPolicies({ version: 1, policies: [other] })).toEqual([other])
    expect(normalizeProviderFailoverPolicies({ policies: [validPreset] })[0].providerID).toBe("openai")
  })

  it("returns an empty list for unrecognized shapes", () => {
    for (const value of [undefined, null, 42, "x", {}, { policies: "nope" }, { version: 1 }]) {
      expect(normalizeProviderFailoverPolicies(value)).toEqual([])
    }
  })
})

describe("upsertProviderFailoverPolicy", () => {
  it("inserts, replaces by provider and sorts by provider without mutating inputs", () => {
    const anthropic = defaultProviderFailoverPolicy("anthropic")
    const existing = [anthropic, normalizeProviderFailoverPolicy(validPreset)]
    const existingSnapshot = structuredClone(existing)
    const input = { ...validPreset, accountSwitchEnabled: false, fallbackMode: "stop" as const }
    const inputSnapshot = structuredClone(input)

    const result = upsertProviderFailoverPolicy(existing, input)
    expect(result.map((policy) => policy.providerID)).toEqual(["anthropic", "openai"])
    expect(result.find((policy) => policy.providerID === "openai")?.accountSwitchEnabled).toBe(false)
    expect(result.find((policy) => policy.providerID === "openai")?.destination).toBeUndefined()
    expect(existing).toEqual(existingSnapshot)
    expect(input).toEqual(structuredClone(inputSnapshot))

    const inserted = upsertProviderFailoverPolicy(result, defaultProviderFailoverPolicy("google"))
    expect(inserted.map((policy) => policy.providerID)).toEqual(["anthropic", "google", "openai"])
  })

  it("throws on an invalid upsert input", () => {
    expect(() => upsertProviderFailoverPolicy([], { providerID: "" })).toThrow(/invalid/)
  })
})
