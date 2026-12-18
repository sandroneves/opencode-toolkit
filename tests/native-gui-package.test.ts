import { existsSync, readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const root = new URL("../", import.meta.url)
const packageJson = JSON.parse(readFileSync(new URL("package.json", root), "utf8"))
const packageLock = JSON.parse(readFileSync(new URL("package-lock.json", root), "utf8"))
const manifestPath = new URL("gui/plugin.toml", root)

describe("native GUI package", () => {
  it("removes the legacy GUI source and generated bundle from the repository", () => {
    expect(existsSync(new URL("src/gui.tsx", root))).toBe(false)
    expect(existsSync(new URL("dist/gui-experimental.cjs", root))).toBe(false)
  })

  it("exports the Desktop GUI manifest instead of a prebuilt legacy bundle", () => {
    expect(packageJson.exports["./gui-experimental"]).toBe("./gui/plugin.toml")
    expect(packageJson.files).toEqual(expect.arrayContaining([
      "gui",
      "src/index.ts",
      "src/setup.ts",
      "src/i18n.ts",
      "src/provider-usage",
      "src/storage-usage",
    ]))
    expect(packageJson.files).not.toContain("src")
    expect(packageJson.files).not.toContain("dist")
    expect(packageJson.scripts["build:gui"]).toBeUndefined()
    expect(packageJson.scripts["check:gui"]).toBeTruthy()
    for (const dependency of ["@opencode/plugin", "@opencode/client"]) {
      expect(packageJson.dependencies[dependency]).toBe("2.6.2")
      expect(packageLock.packages[`node_modules/${dependency}`].version).toBe("2.6.2")
    }
    expect(existsSync(manifestPath)).toBe(true)

    const manifest = readFileSync(manifestPath, "utf8")
    expect(manifest).toMatch(/^id = "opencode-toolkit"$/m)
    expect(manifest).toMatch(/^version = "0\.1\.0"$/m)
    expect(manifest).toMatch(/^contract = "1\.21"$/m)
    expect(manifest).toMatch(/^entry = "init\.js"$/m)
    expect(manifest).toMatch(/^app = "app\.js"$/m)
    expect(manifest).toMatch(/^capabilities = \["process", "server-write"\]$/m)
    expect(manifest.match(/^name = "(?:provider-usage\.excluded-providers\.v1|provider-usage\.reset-snapshot\.v1|scheduled-tasks\.v1|meeting-capture\.settings\.v1|legacy-import\.v1)"$/gm)).toEqual([
      'name = "provider-usage.excluded-providers.v1"',
      'name = "provider-usage.reset-snapshot.v1"',
      'name = "scheduled-tasks.v1"',
      'name = "meeting-capture.settings.v1"',
      'name = "legacy-import.v1"',
    ])
    expect(existsSync(new URL("gui/init.js", root))).toBe(true)
    expect(existsSync(new URL("gui/app.js", root))).toBe(true)
  })
})
