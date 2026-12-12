import { describe, expect, it } from "vitest"
import { decodeScheduledPromptSessionKey, encodeScheduledPromptSessionKey } from "../src/scheduled-prompts/ui/session-selection"

describe("scheduled prompt session keys", () => {
  it("round-trips server and session IDs without using a control-character delimiter", () => {
    const key = encodeScheduledPromptSessionKey("server:local", "session:α")

    expect(key).not.toContain("\u0000")
    expect(decodeScheduledPromptSessionKey(key)).toEqual({
      serverID: "server:local",
      targetSessionID: "session:α",
    })
  })

  it("rejects malformed values as an empty selection", () => {
    expect(decodeScheduledPromptSessionKey("not-json")).toEqual({
      serverID: "",
      targetSessionID: "",
    })
  })
})
