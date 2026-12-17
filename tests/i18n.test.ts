import { describe, expect, it } from "vitest"
import { catalogs, connectedAccountCountLabel, promptCountLabel, providerUsageKeys, reusablePromptKeys, scheduledPromptKeys, storageText, translate, translateText } from "../src/i18n"

const canonicalScheduledPromptKeys = [
  "panel.title", "panel.description", "panel.refresh", "panel.create", "panel.empty", "panel.aria",
  "panel.count", "panel.loading", "panel.openChat", "panel.search", "panel.tagFilter", "panel.allTags", "panel.noMatches", "panel.filteredCount",
  "error.refresh", "error.sessions", "error.save", "error.saveFailed",
  "error.status", "error.run", "error.delete", "form.edit", "form.new", "form.description",
  "form.retrySavedPrompts",
  "form.saving", "form.save", "form.cancel", "form.title", "form.chat", "form.chooseChat",
  "form.searchChats", "form.noChats", "form.noMatchingChats", "form.loadingChats",
  "form.prompt", "form.tags", "form.tagHint", "form.schedule", "form.scheduleType", "form.interval", "form.once",
  "form.intervalMinutes", "form.localDateTime", "form.invalidInterval", "form.invalidDate",
  "form.destination", "form.destinationTarget", "form.destinationTask", "form.destinationNew",
  "form.busyPolicy", "form.queue", "form.skip", "session.server", "destination.selected",
  "destination.persistent", "destination.persistentNew", "destination.new", "destination.last",
  "schedule.interval", "schedule.once", "busy.queue", "busy.skip", "message.label",
  "task.active", "task.paused", "task.done", "task.next", "task.pause", "task.resume",
  "task.edit", "task.runNow", "task.delete", "task.deleteConfirm", "task.actions",
  "history.title", "history.queued", "history.completed", "history.destination",
  "reason.already-running", "reason.accepted-by-session", "reason.session-became-idle",
  "reason.activity-unverifiable", "reason.session-not-idle", "reason.session-unavailable",
  "reason.execution-error", "reason.missed-while-offline", "reason.quota-exhausted", "reason.unknown",
  "toast.failed", "toast.completed", "toast.queued", "toast.genericFailure",
  "settings.description", "settings.body", "command.description", "command.slash",
  "error.savedPrompts", "error.convertFailed",
  "form.savedPrompt", "form.chooseSavedPrompt", "form.searchSavedPrompts", "form.noSavedPrompts",
  "form.noMatchingSavedPrompts", "form.loadingSavedPrompts", "form.promptVariables", "form.variablesInvalid",
  "form.savedPromptMissing", "form.convertLegacy", "form.convertLegacyHint",
  "task.savedPrompt", "task.promptRefMissing", "task.repair",
  "history.prompt", "history.revision",
  "reason.prompt-ref-missing", "reason.prompt-variable-missing",
] as const
const scheduledPromptPlaceholders: Partial<Record<typeof canonicalScheduledPromptKeys[number], readonly string[]>> = {
  "panel.count": ["count"],
  "panel.filteredCount": ["count"],
  "session.server": ["server"],
  "destination.selected": ["chat"],
  "destination.persistent": ["chat", "child"],
  "destination.persistentNew": ["chat"],
  "destination.new": ["chat"],
  "destination.last": ["chat"],
  "schedule.interval": ["minutes"],
  "task.deleteConfirm": ["title"],
  "task.actions": ["title"],
  "task.savedPrompt": ["title"],
  "history.title": ["count"],
  "history.prompt": ["prompt"],
  "history.revision": ["revision"],
  "toast.failed": ["title"],
  "toast.completed": ["title"],
  "toast.queued": ["title"],
}

const canonicalReusablePromptKeys = [
  "command.title", "command.description",
  "toast.noSession", "toast.navigationChanged", "toast.unavailable", "toast.useHistoryFailed",
  "panel.title", "panel.description", "panel.create", "panel.empty", "panel.loading",
  "panel.failure", "panel.retry", "panel.search", "panel.tagFilter", "panel.allTags",
  "panel.noMatches", "panel.count", "panel.countOne", "panel.filteredCount", "panel.use", "panel.useUnavailable", "panel.edit", "panel.delete", "panel.issues",
  "card.actions", "card.showPrompt", "card.hidePrompt",
  "form.new", "form.edit", "form.title", "form.tags", "form.tagHint", "form.body",
  "form.variables", "form.saving", "form.save", "form.cancel", "error.saveFailed",
  "error.deleteFailed", "error.loadFailed", "error.invalidFile", "error.unreadableFile", "error.unsafeFile",
  "confirm.delete", "picker.title", "picker.description", "picker.search", "picker.tagFilter",
  "picker.showFullPrompt", "picker.useHistory", "picker.notUsedYet", "picker.allTags", "picker.empty", "picker.noMatches", "picker.loadFailed",
  "variables.title", "variables.description", "variables.required", "variables.insert",
  "variables.cancel", "variables.invalid",
] as const
const reusablePromptPlaceholders: Partial<Record<typeof canonicalReusablePromptKeys[number], readonly string[]>> = {
  "panel.count": ["count"],
  "panel.countOne": ["count"],
  "panel.filteredCount": ["count"],
  "card.actions": ["title"],
  "confirm.delete": ["title"],
  "picker.useHistory": ["count"],
}

describe("translate", () => {
  it("uses European Portuguese for the pt-PT locale", () => {
    expect(translate("pt-PT", "status.moving")).toBe("A mover a sessão…")
  })

  it("uses the Toolkit label in every supported session-header locale", () => {
    for (const locale of ["en", "pt-BR", "pt-PT", "es", "it", "fr", "de", "zh-Hans", "zh-Hant"]) {
      expect(translate(locale, "menu.sessionActions")).toBe("Toolkit")
    }
  })

  it("translates the scheduled-prompts Actions-menu entry", () => {
    expect(translate("en", "menu.scheduledPrompts")).toBe("Scheduled prompts")
    expect(translate("pt-BR", "menu.scheduledPrompts")).toBe("Prompts agendados")
  })

  it("translates the saved-prompts Actions-menu entry", () => {
    expect(translate("en", "menu.reusablePrompts")).toBe("Saved prompts")
    expect(translate("pt-BR", "menu.reusablePrompts")).toBe("Prompts salvos")
  })

  it("localizes count-only prompt launcher descriptions", () => {
    expect(translateText("en", "menu.promptCountOne", { count: 1 })).toBe("1 prompt")
    expect(translateText("en", "menu.promptCount", { count: 2 })).toBe("2 prompts")
    expect(translateText("en", "menu.promptCount", { count: 0 })).toBe("0 prompts")
    expect(translateText("pt-BR", "menu.promptCountOne", { count: 1 })).toBe("1 prompt")
    expect(translateText("pt-BR", "menu.promptCount", { count: 2 })).toBe("2 prompts")
    expect(translateText("pt-PT", "menu.promptCount", { count: 2 })).toBe("2 prompts")
  })

  it("formats launcher counts with the localized singular/plural branch", () => {
    expect(promptCountLabel("en", 0)).toBe("0 prompts")
    expect(promptCountLabel("en", 1)).toBe("1 prompt")
    expect(promptCountLabel("en", 2)).toBe("2 prompts")
    expect(promptCountLabel("pt-BR", 0)).toBe("0 prompts")
    expect(promptCountLabel("pt-BR", 1)).toBe("1 prompt")
    expect(promptCountLabel("pt-BR", 2)).toBe("2 prompts")
  })

  it("formats connected-account launcher counts with account units", () => {
    expect(connectedAccountCountLabel("en", 1)).toBe("1 account")
    expect(connectedAccountCountLabel("en", 2)).toBe("2 accounts")
    expect(connectedAccountCountLabel("pt-BR", 1)).toBe("1 conta")
    expect(connectedAccountCountLabel("pt-BR", 2)).toBe("2 contas")
  })

  it("uses identical tag-filter labels for scheduled and reusable prompts in every locale", () => {
    for (const locale of ["en", "pt-BR", "pt-PT", "es", "it", "fr", "de", "zh-Hans", "zh-Hant"] as const) {
      expect(catalogs[locale]["panel.tagFilter"]).toBe(catalogs[locale]["reusable.panel.tagFilter"])
      expect(catalogs[locale]["panel.allTags"]).toBe(catalogs[locale]["reusable.panel.allTags"])
    }
  })

  it.each([
    ["staging", "Instalações abandonadas em preparação"],
    ["generations", "Gerações excedentes de plugins"],
    ["orphan-keys", "Caches de plugins não referenciados"],
    ["tool-output", "Saída de ferramentas antiga"],
    ["logs", "Logs antigos ou grandes demais"],
  ])("translates the scheduled-cleanup category %s", (category, expected) => {
    const key = `storage.cleanup.${category}` as Parameters<typeof storageText>[1]
    expect(storageText("pt-BR", key)).toBe(expected)
  })

  it("uses provider-neutral copy after activating an account", () => {
    expect(translateText("en", "Conta do provedor alterada")).toBe("Provider account changed")
    expect(translateText("pt-BR", "Conta do provedor alterada")).toBe("Conta do provedor alterada")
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

  it("keeps the provider-usage message keys in every distinct catalog", () => {
    const requiredKeys = [
      "usage.quotasAndUsage",
      "usage.providerQuotas",
      "usage.refreshing",
      "usage.authenticationExpired",
      "usage.windowFiveHours",
      "usage.windowWeekly",
      "usage.resetPending",
    ]
    const distinctCatalogs = [...new Set(Object.values(catalogs))]
    for (const catalog of distinctCatalogs) {
      for (const key of requiredKeys) {
        expect(catalog).toHaveProperty(key)
        expect(catalog[key as keyof typeof catalog]).not.toBe("")
      }
    }
  })

  it("preserves localized window names and regional locale fallbacks", () => {
    expect(translate("pt-BR", "usage.windowFiveHours")).toBe("janela de 5 horas")
    expect(translate("pt-PT", "usage.windowWeekly")).toBe("janela semanal")
    expect(translate("pt-AO", "usage.windowFiveHours")).toBe("janela de 5 horas")
    expect(translate("zh-Hant-HK", "usage.windowFiveHours")).toBe("5 小時視窗")
    expect(translateText("pt-AO", "janela de 5 horas")).toBe("janela de 5 horas")
    expect(translateText("zh-Hant-HK", "janela semanal")).toBe("每週視窗")
  })

  it("passes unknown dynamic strings through unchanged", () => {
    expect(translateText("fr", "Custom provider model")).toBe("Custom provider model")
    expect(translateText("fr", "Provider error: {detail}", { detail: "custom" })).toBe("Provider error: {detail}")
  })

  it("interpolates known messages while preserving missing placeholders", () => {
    expect(translateText("en", "Limite {count}", { count: 3 })).toBe("Limit 3")
    expect(translateText("en", "Limite {count}")).toBe("Limit {count}")
  })

  it("includes every provider-usage phrase in every distinct catalog", () => {
    const distinctCatalogs = [...new Set(Object.values(catalogs))]
    expect(providerUsageKeys.length).toBeGreaterThan(100)
    for (const catalog of distinctCatalogs) {
      for (const key of providerUsageKeys) {
        expect(Object.hasOwn(catalog, key), key).toBe(true)
        expect(catalog[key as keyof typeof catalog], key).toEqual(expect.any(String))
        expect(catalog[key as keyof typeof catalog], key).not.toBe("")
        const placeholders = (key.match(/\{[^{}]+\}/g) ?? []).sort()
        expect((String(catalog[key as keyof typeof catalog]).match(/\{[^{}]+\}/g) ?? []).sort(), key).toEqual(placeholders)
      }
    }
  })

  it("includes every scheduled-prompts UI key in every distinct catalog", () => {
    expect(scheduledPromptKeys).toEqual(canonicalScheduledPromptKeys)
    const distinctCatalogs = [...new Set(Object.values(catalogs))]
    for (const catalog of distinctCatalogs) {
      for (const key of canonicalScheduledPromptKeys) {
        expect(Object.hasOwn(catalog, key), key).toBe(true)
        expect(catalog[key as keyof typeof catalog], key).toEqual(expect.any(String))
        expect(catalog[key as keyof typeof catalog], key).not.toBe("")
        const placeholders = (scheduledPromptPlaceholders[key] ?? []).map((name) => `{${name}}`).sort()
        expect((String(catalog[key as keyof typeof catalog]).match(/\{[^{}]+\}/g) ?? []).sort(), key).toEqual(placeholders)
      }
    }
  })

  it("translates scheduled-prompts messages with variables", () => {
    expect(translateText("en", "schedule.interval", { minutes: 15 })).toBe("Every 15 minutes")
    expect(translateText("pt-BR", "toast.completed", { title: "Review" })).toBe("Agendamento concluído: Review")
    expect(translateText("fr", "panel.count", { count: 2 })).toBe("2 tâches planifiées")
  })

  it("uses the requested scheduled-prompt headings, Etiquetas label, and retry action in Portuguese", () => {
    for (const locale of ["pt-BR", "pt-PT"] as const) {
      expect(translate(locale, "panel.create")).toBe("Agendar prompt")
      expect(translate(locale, "form.new")).toBe("Agendar prompt")
      expect(translate(locale, "form.edit")).toBe("Editar agendamento do prompt")
      expect(translate(locale, "form.tags")).toBe("Etiquetas")
      expect(translate(locale, "reusable.form.tags")).toBe("Etiquetas")
      expect(translate(locale, "form.retrySavedPrompts")).toBe("Tentar novamente")
    }
  })

  it("translates the fixed scheduled-prompt disclosure label in every supported locale", () => {
    expect(translate("en", "message.label")).toBe("Show prompt")
    expect(translate("pt-BR", "message.label")).toBe("Exibir prompt")
    expect(translate("pt-PT", "message.label")).toBe("Mostrar prompt")
    expect(translate("es", "message.label")).toBe("Mostrar prompt")
    expect(translate("it", "message.label")).toBe("Mostra prompt")
    expect(translate("fr", "message.label")).toBe("Afficher le prompt")
    expect(translate("de", "message.label")).toBe("Prompt anzeigen")
    expect(translate("zh-Hans", "message.label")).toBe("显示提示")
    expect(translate("zh-Hant", "message.label")).toBe("顯示提示")
  })

  it("includes every reusable-prompt UI key in every distinct catalog", () => {
    const namespacedKeys = canonicalReusablePromptKeys.map((key) => `reusable.${key}`)
    expect(reusablePromptKeys).toEqual(namespacedKeys)
    const distinctCatalogs = [...new Set(Object.values(catalogs))]
    for (const catalog of distinctCatalogs) {
      for (const key of namespacedKeys) {
        expect(Object.hasOwn(catalog, key), key).toBe(true)
        expect(catalog[key as keyof typeof catalog], key).toEqual(expect.any(String))
        expect(catalog[key as keyof typeof catalog], key).not.toBe("")
        const baseKey = key.slice("reusable.".length) as typeof canonicalReusablePromptKeys[number]
        const placeholders = (reusablePromptPlaceholders[baseKey] ?? []).map((name) => `{${name}}`).sort()
        expect((String(catalog[key as keyof typeof catalog]).match(/\{[^{}]+\}/g) ?? []).sort(), key).toEqual(placeholders)
      }
    }
  })

  it("translates the saved-prompt command in English and Brazilian Portuguese", () => {
    expect(translate("en", "reusable.command.title")).toBe("Open saved prompts")
    expect(translate("pt-BR", "reusable.command.title")).toBe("Abrir prompts salvos")
    expect(translateText("pt-BR", "reusable.confirm.delete", { title: "Revisão" })).toBe("Excluir “Revisão”?")
  })

  it("localizes the prompt disclosure, usage history, and content-free history warning", () => {
    expect(translate("en", "reusable.picker.showFullPrompt")).toBe("Show full prompt")
    expect(translate("pt-BR", "reusable.picker.showFullPrompt")).toBe("Exibir prompt completo")
    expect(translateText("en", "reusable.picker.useHistory", { count: 2 })).toBe("Usage history (2)")
    expect(translateText("pt-BR", "reusable.picker.useHistory", { count: 2 })).toBe("Histórico de uso (2)")
    expect(translate("pt-BR", "reusable.picker.notUsedYet")).toBe("Ainda não usado")
    expect(translate("en", "reusable.toast.useHistoryFailed")).toMatch(/use could not be recorded/i)
    expect(translate("pt-BR", "reusable.toast.useHistoryFailed")).toMatch(/não foi possível registrar o uso/i)
  })

  it("unifies reusable-prompt surfaces under Saved prompts / Prompts salvos in every locale (015-24)", () => {
    for (const locale of ["en", "pt-BR", "pt-PT", "es", "it", "fr", "de", "zh-Hans", "zh-Hant"]) {
      expect(translate(locale, "reusable.panel.title"), locale).toBe(translate(locale, "menu.reusablePrompts"))
      for (const key of ["reusable.panel.title", "reusable.command.description", "reusable.panel.empty"] as const) {
        expect(translate(locale, key), `${locale} ${key}`).not.toMatch(
          /reutiliz|reusable|riutilizz|réutilis|wiederverwend|可重复|可重複/i,
        )
      }
    }
    expect(translate("en", "reusable.panel.title")).toBe("Saved prompts")
    expect(translate("pt-BR", "reusable.panel.title")).toBe("Prompts salvos")
    expect(translate("en", "reusable.command.description")).toBe("Choose a saved prompt for this chat.")
    expect(translate("pt-BR", "reusable.command.description")).toBe("Escolha um prompt salvo para esta conversa.")
    expect(translate("en", "reusable.panel.empty")).toBe("No saved prompts yet.")
    expect(translate("pt-BR", "reusable.panel.empty")).toBe("Ainda não há prompts salvos.")
  })

  it("translates the saved-prompt scheduled-task states (015-21–015-23)", () => {
    expect(translate("en", "form.savedPrompt")).toBe("Saved prompt")
    expect(translate("pt-BR", "form.savedPrompt")).toBe("Prompt salvo")
    expect(translate("en", "reason.prompt-ref-missing")).toMatch(/saved prompt no longer exists/)
    expect(translate("pt-BR", "reason.prompt-ref-missing")).toMatch(/prompt salvo não existe/)
    expect(translateText("en", "history.prompt", { prompt: "Greeting" })).toBe("Saved prompt: Greeting")
    expect(translateText("pt-BR", "task.savedPrompt", { title: "Saudação" })).toBe("Prompt salvo: Saudação")
  })

  it("distinguishes the library total from the filtered count, including a single prompt", () => {
    expect(translateText("pt-BR", "reusable.panel.countOne", { count: 1 })).toBe("1 prompt salvo")
    expect(translateText("pt-BR", "reusable.panel.count", { count: 3 })).toBe("3 prompts salvos")
    expect(translateText("pt-BR", "reusable.panel.filteredCount", { count: 0 })).toBe("0 nos resultados")
    expect(translate("pt-BR", "reusable.card.showPrompt")).toBe("Exibir prompt")
    expect(translate("pt-BR", "reusable.card.hidePrompt")).toBe("Ocultar prompt")
    expect(translate("pt-BR", "reusable.panel.useUnavailable")).toMatch(/conversa/i)
  })
})
