import { describe, expect, it } from "vitest"
import { normalizeMeetingCaptureSettings } from "../src/meeting-capture/contract"

describe("normalizeMeetingCaptureSettings", () => {
  it("returns defaults for garbage input without throwing", () => {
    expect(normalizeMeetingCaptureSettings(null).retentionDays).toBe(7)
    expect(normalizeMeetingCaptureSettings("nope").armed).toBe(false)
    expect(normalizeMeetingCaptureSettings(undefined).promptRefs).toEqual({})
  })

  it("normalizes partial settings and drops unknown fields", () => {
    const normalized = normalizeMeetingCaptureSettings({
      audioHelperPath: "  C:\\tools\\rec.exe  ",
      retentionDays: 30,
      armed: true,
      promptRefs: { daily: "prompt-1", bogus: "x" },
      extra: 1,
    })
    expect(normalized.audioHelperPath).toBe("C:\\tools\\rec.exe")
    expect(normalized.retentionDays).toBe(30)
    expect(normalized.armed).toBe(true)
    expect(normalized.promptRefs).toEqual({ daily: "prompt-1" })
    expect(Object.keys(normalized).sort()).toEqual(
      ["armed", "audioHelperPath", "promptRefs", "retentionDays", "sttHelperPath", "sttModel"].sort(),
    )
  })

  it("clamps retention days into range", () => {
    expect(normalizeMeetingCaptureSettings({ retentionDays: -5 }).retentionDays).toBe(0)
    expect(normalizeMeetingCaptureSettings({ retentionDays: 99999 }).retentionDays).toBe(3650)
    expect(normalizeMeetingCaptureSettings({ retentionDays: "abc" }).retentionDays).toBe(7)
  })
})
