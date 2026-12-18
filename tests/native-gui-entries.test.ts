import { readFileSync } from "node:fs"
import { runInNewContext } from "node:vm"
import { describe, expect, it } from "vitest"

function loadEntry(
  path: string,
  dependencies: Record<string, unknown>,
): unknown {
  const module = { exports: {} as unknown }
  const source = readFileSync(new URL(path, import.meta.url), "utf8")
  runInNewContext(source, {
    module,
    exports: module.exports,
    require: (id: string) => {
      if (!(id in dependencies)) throw new Error(`Unexpected dependency: ${id}`)
      return dependencies[id]
    },
  })
  return module.exports
}

describe("native GUI entry points", () => {
  it("loads the native window UI module from the manifest entry", () => {
    const windowEntry = { setup: () => undefined }

    expect(loadEntry("../gui/init.js", { "./window-ui": windowEntry })).toBe(windowEntry)
  })

  it("registers the app setup module through the native plugin API", () => {
    const appSetup = () => undefined
    const defineApp = (setup: unknown) => setup

    expect(loadEntry("../gui/app.js", {
      "@opencode/plugin": { defineApp },
      "./app-setup": appSetup,
    })).toBe(appSetup)
  })
})
