import path from "node:path"
import { describe, expect, it } from "vitest"
import { formatStorageBytes } from "../src/storage-usage/format"
import { resolveHostRoots } from "../src/storage-usage/paths"
import { DEFAULT_STORAGE_SETTINGS, normalizeStorageSettings } from "../src/storage-usage/settings"

describe("resolveHostRoots", () => {
  it("uses XDG env values when set", () => {
    const roots = resolveHostRoots(
      {
        XDG_CONFIG_HOME: "/xdg/config",
        XDG_CACHE_HOME: "/xdg/cache",
        XDG_DATA_HOME: "/xdg/data",
        XDG_STATE_HOME: "/xdg/state",
      },
      "/home/test",
    )
    expect(roots).toEqual({
      config: path.join("/xdg/config", "opencode"),
      cache: path.join("/xdg/cache", "opencode"),
      data: path.join("/xdg/data", "opencode"),
      state: path.join("/xdg/state", "opencode"),
    })
  })

  it("falls back under home when env is unset or blank", () => {
    const roots = resolveHostRoots({ XDG_CACHE_HOME: "  ", XDG_DATA_HOME: undefined }, "/home/test")
    expect(roots.config).toBe(path.join("/home/test", ".config", "opencode"))
    expect(roots.cache).toBe(path.join("/home/test", ".cache", "opencode"))
    expect(roots.data).toBe(path.join("/home/test", ".local", "share", "opencode"))
    expect(roots.state).toBe(path.join("/home/test", ".local", "state", "opencode"))
  })
})

describe("normalizeStorageSettings", () => {
  it("returns the documented defaults for empty or invalid input", () => {
    expect(normalizeStorageSettings(undefined)).toEqual(DEFAULT_STORAGE_SETTINGS)
    expect(normalizeStorageSettings({ keepGenerations: Number.NaN, logDays: "x" })).toEqual(DEFAULT_STORAGE_SETTINGS)
  })

  it("clamps values into the documented ranges", () => {
    expect(normalizeStorageSettings({ keepGenerations: 0, toolOutputDays: 99999, logCapMB: 0 })).toEqual({
      version: 1,
      keepGenerations: 1,
      toolOutputDays: 3650,
      logDays: 30,
      logCapMB: 1,
    })
    expect(normalizeStorageSettings({ keepGenerations: 99 }).keepGenerations).toBe(5)
  })
})

describe("formatStorageBytes", () => {
  it("formats bytes with binary units", () => {
    expect(formatStorageBytes(0)).toBe("0 B")
    expect(formatStorageBytes(512)).toBe("512 B")
    expect(formatStorageBytes(1024)).toBe("1 KiB")
    expect(formatStorageBytes(1536)).toBe("1.5 KiB")
    expect(formatStorageBytes(118 * 1024 * 1024)).toBe("118 MiB")
  })
})
