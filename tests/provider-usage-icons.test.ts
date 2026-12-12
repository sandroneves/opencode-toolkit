import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

const source = readFileSync(new URL("../src/gui.tsx", import.meta.url), "utf8")

describe("provider usage icons", () => {
  it("uses the registered OpenAI mark for its account row", () => {
    expect(source).toContain("providerIcon={ctx.icons.chatgpt}")
    expect(source).not.toContain('"chatgpt" as IconName')
  })

  it("uses the quota-purpose icon for the modal and quota pill", () => {
    expect(source).toContain("icon: ctx.icons.quota")
    expect(source).toContain('icon={ctx.icons.quota}')
    expect(source).not.toContain('"quota" as IconName')
  })
})
