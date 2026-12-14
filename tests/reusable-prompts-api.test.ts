import { Schema } from "effect"
import { describe, expect, it, vi } from "vitest"
import { createPromptLibraryApi } from "../src/reusable-prompts/api"
import { ReusablePrompts, type ReusablePromptsApi } from "../src/reusable-prompts/contract"

const legacy = { id: "a", title: "Synthetic", tags: ["test"], body: "\nText\n", revision: "r1" }
const record = { ...legacy, useHistory: ["2024-02-29T12:00:00.000Z"] }
const issue = { id: "b", code: "invalid-file" }
const snapshot = (prompt: unknown) => ({ prompts: [prompt], issues: [issue] })
const mutations = ["create", "update", "recordUse"] as const
const methods = ["list", ...mutations] as const
const invalidHistory = [
  ["explicit undefined", undefined],
  ["null", null],
  ["not an array", "2024-02-29T12:00:00.000Z"],
  ["not a string", [123]],
  ["sparse array", Array(1)],
  ["noncanonical UTC offset", ["2024-02-29T12:00:00.000+00:00"]],
  ["missing milliseconds", ["2024-02-29T12:00:00Z"]],
  ["impossible calendar date", ["2025-02-29T12:00:00.000Z"]],
] as const
const invalidRecords = [
  null,
  { ...record, id: undefined },
  { ...record, title: 0 },
  { ...record, revision: undefined },
  { ...record, tags: undefined },
  { ...record, tags: ["test", 42] },
  { ...record, body: undefined },
  ...invalidHistory.map(([, useHistory]) => ({ ...record, useHistory })),
]
const invalidSnapshots = [
  undefined,
  { prompts: [] },
  { issues: [] },
  { prompts: {}, issues: [] },
  { prompts: [], issues: {} },
  { prompts: [], issues: [{ id: "b", code: "unknown" }] },
  { prompts: [], issues: [{ code: "invalid-file" }] },
]

const output = (method: typeof methods[number]) =>
  ReusablePrompts.spec.methods[method].output as Schema.Codec<unknown>
const response = (method: typeof methods[number], value: unknown) => method === "list" ? snapshot(value) : value
const history = Array.from({ length: 23 }, (_, index) => new Date(Date.UTC(2025, 0, index + 1)).toISOString())

const rawApi = (prompt: unknown = record, library: unknown = snapshot(prompt)) => ({
  list: vi.fn(async () => library),
  create: vi.fn(async () => prompt),
  update: vi.fn(async () => prompt),
  recordUse: vi.fn(async () => prompt),
  delete: vi.fn(async () => {}),
})

// Fixtures deliberately violate the public return type to simulate a host that skips decoding.
const wrapRaw = (raw: ReturnType<typeof rawApi>) => createPromptLibraryApi(raw as unknown as ReusablePromptsApi)

const draft = { title: legacy.title, tags: legacy.tags, body: legacy.body }
const version = { id: legacy.id, revision: legacy.revision }
const call = (api: ReusablePromptsApi, method: typeof methods[number]) => {
  if (method === "list") return api.list()
  if (method === "create") return api.create(draft)
  if (method === "update") return api.update({ ...version, draft })
  return api.recordUse({ id: version.id })
}

describe("reusable prompt IPC output codec", () => {
  it.each(methods)("accepts absent legacy history and preserves complete %s output", (method) => {
    const decode = Schema.decodeUnknownSync(output(method))
    const encode = Schema.encodeUnknownSync(output(method))
    expect(decode(encode(response(method, legacy)))).toEqual(response(method, legacy))
    expect(decode(encode(response(method, record)))).toEqual(response(method, record))
  })

  it.each(methods)("rejects malformed %s records on both codec paths", (method) => {
    const decode = Schema.decodeUnknownSync(output(method))
    const encode = Schema.encodeUnknownSync(output(method))
    for (const invalid of invalidRecords) {
      expect(() => decode(response(method, invalid))).toThrow()
      expect(() => encode(response(method, invalid))).toThrow()
    }
  })

  it("requires both snapshot arrays and valid issues, but permits an empty library", () => {
    const decode = Schema.decodeUnknownSync(output("list"))
    expect(decode({ prompts: [], issues: [] })).toEqual({ prompts: [], issues: [] })
    for (const invalid of invalidSnapshots) expect(() => decode(invalid)).toThrow()
  })
})

describe("reusable prompt renderer API (host codec bypassed)", () => {
  it("normalizes absent history before the renderer can read its length", async () => {
    const api = wrapRaw(rawApi(legacy))
    const result = await api.list()
    expect(result.prompts.map((prompt) => prompt.useHistory.length)).toEqual([0])
    expect(result).toEqual(snapshot({ ...legacy, useHistory: [] }))
    expect(legacy).not.toHaveProperty("useHistory")
  })

  it.each(mutations)("normalizes an omitted history in %s output", async (method) => {
    const api = wrapRaw(rawApi(legacy))
    await expect(call(api, method)).resolves.toEqual({ ...legacy, useHistory: [] })
  })

  it.each(methods)("keeps only the last 20 entries of a valid legacy %s history", async (method) => {
    const overlong = { ...record, useHistory: [...history].reverse() }
    const decode = Schema.decodeUnknownSync(output(method))
    expect(decode(response(method, overlong))).toEqual(response(method, overlong))
    const api = wrapRaw(rawApi(overlong))
    await expect(call(api, method)).resolves.toEqual(response(method, { ...overlong, useHistory: overlong.useHistory.slice(-20) }))
    expect(overlong.useHistory).toHaveLength(23)
  })

  it.each(methods)("rejects malformed %s output, even in history that would be trimmed", async (method) => {
    for (const invalid of [...invalidRecords, { ...record, useHistory: ["invalid", ...history] }]) {
      const api = wrapRaw(rawApi(invalid))
      await expect(call(api, method)).rejects.toThrow("Invalid prompt library response.")
    }
  })

  it("rejects malformed snapshots without turning them into empty libraries and permits retry", async () => {
    const raw = rawApi()
    const api = wrapRaw(raw)
    for (const invalid of invalidSnapshots) {
      raw.list.mockResolvedValueOnce(invalid)
      await expect(api.list()).rejects.toThrow("Invalid prompt library response.")
    }
    const upstreamError = new Error("Synthetic IPC failure")
    raw.list.mockRejectedValueOnce(upstreamError)
    await expect(api.list()).rejects.toBe(upstreamError)
    raw.list.mockResolvedValueOnce({ prompts: [], issues: [] })
    await expect(api.list()).resolves.toEqual({ prompts: [], issues: [] })
    await expect(api.list()).resolves.toEqual(snapshot(record))
  })

  it("forwards mutation arguments and deletion without adding a fallback record", async () => {
    const raw = rawApi()
    const api = wrapRaw(raw)
    for (const method of mutations) await expect(call(api, method)).resolves.toEqual(record)
    await expect(api.delete(version)).resolves.toBeUndefined()
    expect(raw.create).toHaveBeenCalledExactlyOnceWith(draft)
    expect(raw.update).toHaveBeenCalledExactlyOnceWith({ ...version, draft })
    expect(raw.recordUse).toHaveBeenCalledExactlyOnceWith({ id: version.id })
    expect(raw.delete).toHaveBeenCalledExactlyOnceWith(version)
  })
})
