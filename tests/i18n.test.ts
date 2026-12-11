import { describe, expect, it } from "vitest"
import { translate } from "../src/i18n"

describe("translate", () => {
  it("uses European Portuguese for the pt-PT locale", () => {
    expect(translate("pt-PT", "status.moving")).toBe("A mover a sessão…")
  })

  it("translates the session actions menu label", () => {
    expect(translate("pt-BR", "menu.moreSessionActions")).toBe("Mais opções da sessão")
  })

  it("resolves regional locales through their base language", () => {
    expect(translate("pt-AO", "menu.moveSession")).toBe("Mover sessão para outro projeto")
  })

  it("keeps Traditional Chinese for its regional locale", () => {
    expect(translate("zh-Hant-HK", "menu.moveSession")).toBe("將工作階段移至另一個專案")
  })

  it("falls back to English for unsupported locales", () => {
    expect(translate("nl-NL", "menu.moveSession")).toBe("Move session to another project")
  })
})
