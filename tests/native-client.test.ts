import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it } from "vitest"

const source = readFileSync(new URL("../gui/native-client.js", import.meta.url), "utf8")

function loadNativeClient() {
  const module = { exports: {} as Record<string, any> }
  runInNewContext(source, {
    module,
    exports: module.exports,
    URL,
    TextEncoder,
    ArrayBuffer,
    Uint8Array,
  })
  return module.exports
}

function normalize(value: unknown) {
  return JSON.parse(JSON.stringify(value))
}

function makeHarness(options: {
  response?: Record<string, any>
} = {}) {
  const requests: any[][] = []
  const rpcCalls: any[][] = []
  let clientOptions: Record<string, any> | undefined
  const server = {
    async RequestAsync(...args: any[]) {
      requests.push(args)
      return options.response ?? {
        ok: true,
        status: 200,
        json: { ready: true },
        text: "{\"ready\":true}",
      }
    },
    async RpcAsync(...args: any[]) {
      rpcCalls.push(args)
      return { ok: true, status: 200, json: { saved: true }, text: "{\"saved\":true}" }
    },
  }
  const clientFactory = (value: Record<string, any>) => {
    clientOptions = value
    return { fetch: value.fetch }
  }
  const { createNativeClient } = loadNativeClient()
  const adapter = createNativeClient({ clientFactory, server, serverID: "server-42" })

  return { adapter, clientOptions: () => clientOptions, requests, rpcCalls }
}

describe("native OpenCode client transport", () => {
  it("maps SDK method, path, query, and JSON body through an explicitly routed host request", async () => {
    const { adapter, clientOptions, requests } = makeHarness()
    const response = await adapter.client.fetch(
      "http://opencode.invalid/api/session?directory=C%3A%5Cwork&limit=2",
      {
        method: "PATCH",
        headers: {
          authorization: "must-stay-inside-host",
          "content-type": "application/json",
        },
        body: JSON.stringify({ title: "Updated", archived: false }),
      },
    )

    expect(requests).toHaveLength(1)
    expect(requests[0][0]).toBe("PATCH")
    expect(requests[0][1]).toBe("/api/session?directory=C%3A%5Cwork&limit=2")
    expect(normalize(requests[0][2])).toEqual({ title: "Updated", archived: false })
    expect(requests[0][3]).toEqual({ server: "server-42" })
    expect(requests[0][3].headers).toBeUndefined()
    expect(clientOptions()?.baseUrl).toBe("http://opencode.invalid/")
    expect(clientOptions()?.headers).toBeUndefined()
    expect(response.status).toBe(200)
    expect(response.ok).toBe(true)
  })

  it("exposes JSON, text, and HTTP status from the native response to the SDK", async () => {
    const { adapter } = makeHarness({
      response: {
        ok: true,
        status: 201,
        json: { id: "session-1" },
        text: "{\"id\":\"session-1\"}",
      },
    })

    const response = await adapter.client.fetch("http://opencode.invalid/session", { method: "GET" })
    expect(response.status).toBe(201)
    expect(response.ok).toBe(true)
    expect(response.headers.get("content-type")).toBe("application/json")
    expect(await response.text()).toBe("{\"id\":\"session-1\"}")
    expect(normalize(await response.json())).toEqual({ id: "session-1" })
  })

  it("preserves failing HTTP status and JSON error body without converting it into a transport failure", async () => {
    const { adapter } = makeHarness({
      response: {
        ok: false,
        status: 403,
        json: { message: "Permission denied", _tag: "Forbidden" },
        text: "{\"message\":\"Permission denied\",\"_tag\":\"Forbidden\"}",
        error: "server-write capability denied",
      },
    })

    const response = await adapter.client.fetch("http://opencode.invalid/api/rpc/toolkit/write", {
      method: "POST",
      body: JSON.stringify({ key: "value" }),
    })
    expect(response.status).toBe(403)
    expect(response.ok).toBe(false)
    expect(normalize(await response.json())).toEqual({
      message: "Permission denied",
      _tag: "Forbidden",
    })
  })

  it("turns a native no-response status into a rejected fetch and keeps the host reason", async () => {
    const { adapter } = makeHarness({
      response: { ok: false, status: 0, text: "", error: "Server is offline" },
    })

    await expect(
      adapter.client.fetch("http://opencode.invalid/session", { method: "GET" }),
    ).rejects.toThrow("Server is offline")
  })

  it("rejects binary bodies that the native JSON request service cannot preserve", async () => {
    const { adapter, requests } = makeHarness()

    await expect(
      adapter.client.fetch("http://opencode.invalid/file", {
        method: "PUT",
        body: new Uint8Array([1, 2, 3]),
      }),
    ).rejects.toThrow("cannot send binary request bodies")
    expect(requests).toHaveLength(0)
  })

  it("routes plugin RPC directly through Server.RpcAsync with the same validated server key", async () => {
    const { adapter, rpcCalls, requests } = makeHarness()
    const result = await adapter.callPluginRpc("provider-usage", "usage", { includeHidden: false })

    expect(rpcCalls).toHaveLength(1)
    expect(rpcCalls[0][0]).toBe("provider-usage")
    expect(rpcCalls[0][1]).toBe("usage")
    expect(normalize(rpcCalls[0][2])).toEqual({ includeHidden: false })
    expect(rpcCalls[0][3]).toEqual({ server: "server-42" })
    expect(requests).toHaveLength(0)
    expect(result.status).toBe(200)
    expect(normalize(result.json)).toEqual({ saved: true })
  })
})
