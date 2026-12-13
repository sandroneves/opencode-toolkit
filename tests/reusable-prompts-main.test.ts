import path from "node:path"
import { describe, expect, it } from "vitest"
import { reusablePromptsDirectory } from "../src/reusable-prompts/main"

describe("reusable prompt directory", () => {
  it("stores Markdown prompts beneath the app userData in a Toolkit-owned folder", () => {
    const userData = path.join("C:", "Users", "test", "OpenCode")
    expect(reusablePromptsDirectory(userData)).toBe(path.join(userData, "opencode-toolkit", "prompts"))
  })

  it("rejects an empty or relative userData path", () => {
    expect(() => reusablePromptsDirectory("")).toThrow()
    expect(() => reusablePromptsDirectory("relative/user-data")).toThrow()
  })
})
