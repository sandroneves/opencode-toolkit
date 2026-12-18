"use strict"

const NATIVE_BASE_URL = "http://opencode.invalid/"
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"])

function requireText(value, name) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError(`${name} must be a non-empty string`)
  }
}

function parseRequestBody(body) {
  if (body === undefined) return undefined
  if (typeof body !== "string") {
    if (ArrayBuffer.isView(body) || body instanceof ArrayBuffer) {
      throw new TypeError("The native server transport cannot send binary request bodies")
    }
    return body
  }

  try {
    return JSON.parse(body)
  } catch {
    throw new TypeError("The native server transport only accepts JSON request bodies")
  }
}

function responsePayload(response) {
  const status = response.status
  if (status === 0) {
    throw new Error(response.error || response.text || "The native server did not respond")
  }
  if (!Number.isInteger(status) || status < 100 || status > 599) {
    throw new TypeError(`The native server returned an invalid HTTP status: ${status}`)
  }

  let text = typeof response.text === "string" ? response.text : ""
  let contentType = null

  if (response.json !== undefined) {
    text = JSON.stringify(response.json)
    contentType = "application/json"
  } else if (text !== "") {
    try {
      JSON.parse(text)
      contentType = "application/json"
    } catch {
      if (status < 200 || status >= 300) {
        text = JSON.stringify({ message: response.error || text })
        contentType = "application/json"
      }
    }
  } else if ((status < 200 || status >= 300) && response.error) {
    text = JSON.stringify({ message: response.error })
    contentType = "application/json"
  }

  return { status, text, contentType }
}

function makeFetchResponse(nativeResponse) {
  if (!nativeResponse || typeof nativeResponse !== "object") {
    throw new TypeError("The native server returned an invalid response")
  }

  const { status, text, contentType } = responsePayload(nativeResponse)
  const bodyBytes = new TextEncoder().encode(text)
  const headers = {
    get(name) {
      return name.toLowerCase() === "content-type" ? contentType : null
    },
  }

  return {
    status,
    ok: status >= 200 && status < 300,
    headers,
    body: { cancel: async () => {} },
    text: async () => text,
    json: async () => JSON.parse(text),
    arrayBuffer: async () => bodyBytes.buffer.slice(
      bodyBytes.byteOffset,
      bodyBytes.byteOffset + bodyBytes.byteLength,
    ),
  }
}

/**
 * @param {{
 *   clientFactory?: (options: any) => any,
 *   server?: ServerService,
 *   serverID?: string
 * }} options
 */
function createNativeClient({ clientFactory, server, serverID } = {}) {
  if (typeof clientFactory !== "function") {
    throw new TypeError("clientFactory must be a function such as OpenCode.make")
  }
  if (!server || typeof server.RequestAsync !== "function") {
    throw new TypeError("server must provide RequestAsync")
  }
  if (typeof server.RpcAsync !== "function") {
    throw new TypeError("server must provide RpcAsync")
  }
  requireText(serverID, "serverID")

  const nativeFetch = async (input, init = {}) => {
    const requestUrl = input && typeof input === "object" && typeof input.url === "string"
      ? input.url
      : input
    const url = new URL(requestUrl)
    const method = init.method ?? (input && typeof input === "object" ? input.method : undefined) ?? "GET"

    if (!HTTP_METHODS.has(method)) {
      throw new TypeError(`Unsupported native server HTTP method: ${method}`)
    }

    const nativeResponse = await server.RequestAsync(
      method,
      `${url.pathname}${url.search}`,
      parseRequestBody(init.body),
      { server: serverID },
    )
    return makeFetchResponse(nativeResponse)
  }

  const client = clientFactory({
    baseUrl: NATIVE_BASE_URL,
    fetch: nativeFetch,
  })

  return Object.freeze({
    client,
    callPluginRpc(rpcId, method, input) {
      requireText(rpcId, "rpcId")
      requireText(method, "method")
      return server.RpcAsync(rpcId, method, input, { server: serverID })
    },
  })
}

module.exports = { createNativeClient }
