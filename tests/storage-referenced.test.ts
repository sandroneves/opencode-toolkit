import { describe, expect, it } from "vitest"
import { cacheKeyForSpec, collectReferencedPlugins, parseJsonc, pluginKeyState } from "../src/storage-usage/referenced"

describe("cacheKeyForSpec", () => {
  it("derives registry keys like the host", () => {
    expect(cacheKeyForSpec("opencode-voice-dictation")).toBe("opencode-voice-dictation@latest")
    expect(cacheKeyForSpec("@tavily/opencode-plugin")).toBe("@tavily/opencode-plugin@latest")
    expect(cacheKeyForSpec("some-pkg@1.2.3")).toBe("some-pkg@1.2.3")
    expect(cacheKeyForSpec("-disabled-pkg")).toBe("disabled-pkg@latest")
  })

  it("derives git keys with the host slug+hash scheme", () => {
    expect(cacheKeyForSpec("github:sandroneves/opencode-toolkit#main")).toBe("git-opencode-toolkit-4c7bb2497297")
  })

  it("returns null for local paths", () => {
    expect(cacheKeyForSpec("./plugins/local")).toBeNull()
    expect(cacheKeyForSpec("file:///tmp/plugin")).toBeNull()
  })
})

describe("parseJsonc + collectReferencedPlugins", () => {
  it("parses comments and trailing commas", () => {
    const value = parseJsonc('{ // note\n "plugins": ["a",], /* x */ "b": 1 }') as { plugins: string[] }
    expect(value.plugins).toEqual(["a"])
  })

  it("collects keys, prefixes, and wildcard, and flags incomplete reads", async () => {
    const files = new Map<string, string>([
      ["/cfg/opencode.jsonc", '{ "plugins": ["pkg-a", { "package": "pkg-b@2" }, "github:sandroneves/opencode-toolkit#main", "opencode.provider.*"] }'],
      ["/cfg/cli.json", '{ "plugins": ["tui-pkg"] }'],
    ])
    const readFile = async (p: string) => {
      const found = files.get(p)
      if (!found) throw Object.assign(new Error("nope"), { code: "ENOENT" })
      return found
    }
    const refs = await collectReferencedPlugins(["/cfg/opencode.jsonc", "/cfg/cli.json", "/cfg/missing.json"], readFile)
    expect(refs.complete).toBe(true)
    expect(refs.keys.has("pkg-a@latest")).toBe(true)
    expect(refs.keys.has("pkg-b@2")).toBe(true)
    expect(refs.keys.has("git-opencode-toolkit-4c7bb2497297")).toBe(true)
    expect(refs.keys.has("tui-pkg@latest")).toBe(true)
    expect(pluginKeyState("opencode.provider.openai@latest", false, refs)).toBe("referenced")
    expect(pluginKeyState("other@latest", false, refs)).toBe("unreferenced")
    expect(pluginKeyState("pkg-a@latest", true, refs)).toBe("loaded")

    const broken = await collectReferencedPlugins(["/cfg/bad.json"], async () => "{ not json")
    expect(broken.complete).toBe(false)
    expect(pluginKeyState("other@latest", false, broken)).toBe("unknown")
  })
})
