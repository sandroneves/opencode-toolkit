"use strict"

const PICKER_DIALOG_ID = "saved-prompt-picker"
const VARIABLES_DIALOG_ID = "saved-prompt-variables"

const COPY = Object.freeze({
  "prompt.picker.commandTitle": "Insert a saved prompt",
  "prompt.picker.use": "Insert prompt",
  "prompt.picker.cancel": "Cancel",
  "prompt.picker.loading": "Loading saved prompts…",
  "prompt.picker.loadFailed": "Could not load saved prompts. Try again.",
  "prompt.picker.stale": "Could not refresh saved prompts. Showing the last loaded list.",
  "prompt.picker.empty": "No saved prompts yet. Add one in the Saved Prompts panel.",
  "prompt.picker.noMatches": "No saved prompts match these filters.",
  "prompt.picker.unavailable": "Saved prompt storage is unavailable. Check that the Toolkit app integration is active, then retry.",
  "prompt.picker.variables.title": "Fill in prompt variables",
  "prompt.picker.variables.description": "Complete each required value before inserting the prompt.",
  "prompt.picker.variables.required": "Required",
  "prompt.picker.variables.insert": "Insert into chat",
  "prompt.picker.variables.invalid": "Enter a nonblank value for each required field.",
  "prompt.picker.routeChanged": "The chat changed. The prompt was not inserted.",
  "prompt.picker.composerUnavailable": "The chat composer is unavailable. The prompt was not inserted.",
  "prompt.picker.insertFailed": "Could not insert the prompt. Nothing was added to the chat.",
  "prompt.picker.noSession": "Open a chat before using a saved prompt.",
  "prompt.picker.historyFailed": "Prompt inserted, but its usage history could not be updated.",
})

// Keep the behavior aligned with src/reusable-prompts/core.ts. The native GUI
// package loads plain CommonJS files and cannot import the TypeScript module.
const VARIABLE_PATTERN = /\\?\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}/g

function interpolate(message, args) {
  return message.replace(/\{\{([^}]+)\}\}/g, (_match, name) => {
    const value = args && args[name]
    return value === undefined || value === null ? "" : String(value)
  })
}

function promptVariables(body) {
  if (typeof body !== "string") throw new TypeError("Invalid prompt body.")
  const found = new Set()
  for (const match of body.matchAll(VARIABLE_PATTERN)) {
    if (match[0].startsWith("\\")) continue
    found.add(match[1])
  }
  return [...found]
}

function renderPrompt(body, values) {
  if (typeof body !== "string" || !values || typeof values !== "object") {
    throw new TypeError("Invalid prompt values.")
  }

  let result = ""
  let cursor = 0
  for (const match of body.matchAll(VARIABLE_PATTERN)) {
    const index = match.index ?? 0
    result += body.slice(cursor, index)
    const marker = match[0]
    if (marker.startsWith("\\")) {
      result += marker.slice(1)
    } else {
      const name = match[1]
      const value = Object.prototype.hasOwnProperty.call(values, name) ? values[name] : undefined
      if (typeof value !== "string" || !value.trim()) {
        throw new Error("A required prompt value is missing or blank.")
      }
      result += value
    }
    cursor = index + marker.length
  }
  return result + body.slice(cursor)
}

function promptExcerpt(body) {
  const text = (typeof body === "string" ? body : "").replace(/\s+/g, " ").trim()
  const characters = Array.from(text)
  return characters.length > 160 ? `${characters.slice(0, 159).join("").trimEnd()}…` : text
}

function sessionIdentity(session) {
  if (!session || typeof session.id !== "string" || !session.id
    || typeof session.serverId !== "string" || !session.serverId) return undefined
  return `${session.serverId}\u0000${session.id}`
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function registerPromptInvocationUi(ctx) {
  const ui = ctx.ui || require("@opencode/ui")
  const service = (name) => {
    try {
      return ctx.GetService(name)
    } catch {
      return undefined
    }
  }

  const i18n = service("I18n")
  const contracts = service("Contracts")
  const sessions = service("Sessions")
  const composer = service("Composer")
  const dialog = service("Dialog")
  const toast = service("Toast")
  const changed = ctx.CreateSignal()
  const searchEditor = ctx.CreateEditor("")
  const variableEditors = new Map()
  const state = {
    stage: undefined,
    origin: undefined,
    prompts: [],
    loaded: false,
    loading: false,
    loadError: undefined,
    actionError: undefined,
    selectedPrompt: undefined,
    variables: [],
    missingVariables: [],
    requestID: 0,
    activeTag: "",
  }

  const localDataLive = (() => {
    try {
      return contracts?.Use?.("opencode-toolkit.local-data")
    } catch {
      return undefined
    }
  })()

  const t = (key, args) => {
    try {
      if (typeof i18n?.Has === "function" && i18n.Has(key)) return i18n.T(key, args)
      const translated = i18n?.T?.(key, args)
      if (typeof translated === "string" && translated !== key) return translated
    } catch {
      // Fall through to the stable English source copy.
    }
    return interpolate(COPY[key] || key, args)
  }

  const handler = (view, callback) => typeof view.Handler === "function" ? view.Handler(callback) : callback

  try {
    searchEditor.Changed?.Connect?.(() => changed.Fire())
    localDataLive?.Changed?.Connect?.(() => changed.Fire())
  } catch {
    // Native editors and contracts remain usable without optional change signals.
  }

  const routedSession = () => {
    try {
      return sessions?.Routed?.() || undefined
    } catch {
      return undefined
    }
  }

  const activePrompts = () => {
    try {
      if (localDataLive?.State?.() !== "active") return undefined
      const localData = localDataLive.Get?.()
      const prompts = localData?.prompts
      if (typeof prompts?.list !== "function" || typeof prompts?.recordUse !== "function") return undefined
      return prompts
    } catch {
      return undefined
    }
  }

  const originMatches = (origin) => Boolean(
    origin
    && origin.routeEpoch === routeEpoch
    && origin.sessionIdentity
    && sessionIdentity(routedSession()) === origin.sessionIdentity,
  )

  const composerAvailable = () => {
    try {
      return Boolean(
        composer
        && typeof composer.Active === "function"
        && composer.Active() === true
        && typeof composer.InsertText === "function",
      )
    } catch {
      return false
    }
  }

  const isDialogOpen = () => {
    try {
      return Boolean(
        dialog?.IsOpen?.(PICKER_DIALOG_ID)
        || dialog?.IsOpen?.(VARIABLES_DIALOG_ID),
      )
    } catch {
      return Boolean(state.stage)
    }
  }

  const showToast = (message) => {
    try {
      if (typeof toast?.Error === "function") toast.Error(message)
      else toast?.Show?.({ title: message, variant: "default" })
    } catch {
      // A transient host notification must not affect insertion safety.
    }
  }

  const clearInvocation = () => {
    state.stage = undefined
    state.origin = undefined
    state.selectedPrompt = undefined
    state.variables = []
    state.missingVariables = []
    state.actionError = undefined
    state.activeTag = ""
    changed.Fire()
  }

  const closeDialog = () => {
    try {
      dialog?.Close?.()
    } catch {
      // The host may already have dismissed the modal.
    }
  }

  const dismissOnRouteChange = (announce) => {
    if (!state.origin) return
    const wasOpen = isDialogOpen()
    if (announce || wasOpen) showToast(t("prompt.picker.routeChanged"))
    clearInvocation()
    if (wasOpen) closeDialog()
  }

  const currentRouteIdentity = sessionIdentity(routedSession())
  let lastRouteIdentity = currentRouteIdentity
  let routeEpoch = 0

  try {
    sessions?.RoutedChanged?.Connect?.((next) => {
      const current = next
      const nextIdentity = sessionIdentity(current)
      if (nextIdentity === lastRouteIdentity) return
      lastRouteIdentity = nextIdentity
      routeEpoch += 1
      if (state.origin && !originMatches(state.origin)) dismissOnRouteChange(false)
    })
  } catch {
    // Route identity is also checked synchronously before every insertion.
  }

  const failForOrigin = (origin, inline = false) => {
    if (!origin) {
      if (inline) {
        state.actionError = "composer"
        changed.Fire()
      } else {
        showToast(t("prompt.picker.noSession"))
      }
      return false
    }
    if (!originMatches(origin)) {
      dismissOnRouteChange(true)
      return false
    }
    if (!composerAvailable()) {
      if (inline) {
        state.actionError = "composer"
        changed.Fire()
      } else {
        showToast(t("prompt.picker.composerUnavailable"))
      }
      return false
    }
    return true
  }

  const failOnDismiss = (stage) => {
    // Opening the variable dialog replaces the picker. Its dismissal callback
    // must not clear the invocation being transferred to the next dialog.
    if (state.stage !== stage) return
    clearInvocation()
  }

  const updateUseHistory = async (prompt) => {
    try {
      const prompts = activePrompts()
      if (!prompts) throw new Error("Prompt history unavailable.")
      await prompts.recordUse({ id: prompt.id })
      changed.Fire()
    } catch {
      showToast(t("prompt.picker.historyFailed"))
    }
  }

  const insertPrompt = (origin, prompt, text, inline = false) => {
    if (!failForOrigin(origin, inline)) return false
    const prompts = activePrompts()
    if (!prompts) {
      if (inline) {
        state.actionError = "storage"
        changed.Fire()
      } else {
        showToast(t("prompt.picker.unavailable"))
      }
      return false
    }

    // Recheck immediately before mutating the routed composer. No server
    // request participates in this path.
    if (!originMatches(origin)) {
      dismissOnRouteChange(true)
      return false
    }
    if (!composerAvailable()) {
      if (inline) {
        state.actionError = "composer"
        changed.Fire()
      } else {
        showToast(t("prompt.picker.composerUnavailable"))
      }
      return false
    }

    const shouldCloseDialog = isDialogOpen()
    try {
      composer.InsertText(text)
    } catch {
      if (inline) {
        state.actionError = "insert"
        changed.Fire()
      } else {
        showToast(t("prompt.picker.insertFailed"))
      }
      return false
    }

    try {
      composer.Focus?.()
    } catch {
      // The text is already in the composer; a failed focus handoff is not a
      // failed insertion and must not encourage a duplicate insert.
    }

    clearInvocation()
    if (shouldCloseDialog) closeDialog()
    void updateUseHistory(prompt)
    return true
  }

  const getVariableEditor = (name) => {
    if (variableEditors.has(name)) return variableEditors.get(name)
    const editor = ctx.CreateEditor("")
    variableEditors.set(name, editor)
    try {
      editor.Changed?.Connect?.(() => changed.Fire())
    } catch {
      // The field still reflects its current text on the next render.
    }
    return editor
  }

  const beginPrompt = (prompt) => {
    const origin = state.origin
    if (!failForOrigin(origin)) return
    const variables = promptVariables(typeof prompt?.body === "string" ? prompt.body : "")
    state.selectedPrompt = prompt
    state.actionError = undefined
    state.missingVariables = []
    if (variables.length === 0) {
      insertPrompt(origin, prompt, renderPrompt(prompt.body, {}))
      return
    }

    state.variables = variables.map((name) => {
      const editor = getVariableEditor(name)
      editor.SetText("")
      return { name, editor }
    })
    state.stage = "variables"
    changed.Fire()
    try {
      dialog?.Open?.(VARIABLES_DIALOG_ID)
    } catch {
      state.stage = "picker"
      state.selectedPrompt = undefined
      state.variables = []
      state.actionError = "storage"
      changed.Fire()
      showToast(t("prompt.picker.unavailable"))
    }
  }

  const submitVariables = () => {
    const origin = state.origin
    const prompt = state.selectedPrompt
    if (!prompt || !origin) {
      state.actionError = "storage"
      changed.Fire()
      return
    }
    if (!originMatches(origin)) {
      dismissOnRouteChange(true)
      return
    }
    if (!composerAvailable()) {
      state.actionError = "composer"
      changed.Fire()
      return
    }

    const values = Object.create(null)
    const missing = []
    for (const field of state.variables) {
      const value = field.editor.Text()
      values[field.name] = value
      if (typeof value !== "string" || !value.trim()) missing.push(field.name)
    }
    if (missing.length > 0) {
      state.missingVariables = missing
      state.actionError = "invalid"
      changed.Fire()
      return
    }

    let text
    try {
      text = renderPrompt(prompt.body, values)
    } catch {
      state.missingVariables = state.variables.map((field) => field.name)
      state.actionError = "invalid"
      changed.Fire()
      return
    }
    insertPrompt(origin, prompt, text, true)
  }

  const loadPrompts = async () => {
    const requestID = ++state.requestID
    state.loading = true
    state.loadError = undefined
    changed.Fire()
    try {
      const prompts = activePrompts()
      if (!prompts) {
        state.loadError = "unavailable"
        return
      }
      const result = await prompts.list()
      if (!Array.isArray(result?.prompts)) throw new Error("Invalid prompt response.")
      if (requestID !== state.requestID) return
      state.prompts = result.prompts.filter((prompt) =>
        isRecord(prompt)
        && typeof prompt.id === "string"
        && prompt.id.length > 0
        && typeof prompt.title === "string"
        && typeof prompt.body === "string",
      )
      state.loaded = true
    } catch {
      if (requestID === state.requestID) state.loadError = state.loaded ? "stale" : "load"
    } finally {
      if (requestID === state.requestID) {
        state.loading = false
        changed.Fire()
      }
    }
  }

  const openPicker = () => {
    const session = routedSession()
    const identity = sessionIdentity(session)
    if (!identity) {
      showToast(t("prompt.picker.noSession"))
      return
    }
    if (typeof dialog?.Open !== "function" || typeof ctx.AddDialog !== "function") {
      showToast(t("prompt.picker.unavailable"))
      return
    }

    clearInvocation()
    state.origin = { sessionIdentity: identity, routeEpoch }
    state.stage = "picker"
    state.prompts = []
    state.loaded = false
    state.loadError = undefined
    state.actionError = undefined
    state.activeTag = ""
    searchEditor.SetText("")
    changed.Fire()
    try {
      dialog.Open(PICKER_DIALOG_ID)
    } catch {
      clearInvocation()
      showToast(t("prompt.picker.unavailable"))
      return
    }
    void loadPrompts()
  }

  const filteredPrompts = () => {
    const query = String(searchEditor.Text() || "").trim().toLocaleLowerCase()
    return state.prompts.filter((prompt) => {
      const matchesQuery = !query
        || `${prompt.title} ${prompt.body}`.toLocaleLowerCase().includes(query)
      const matchesTag = !state.activeTag
        || (Array.isArray(prompt.tags) && prompt.tags.includes(state.activeTag))
      return matchesQuery && matchesTag
    })
  }

  const variableActionError = () => {
    if (state.actionError === "composer") return t("prompt.picker.composerUnavailable")
    if (state.actionError === "storage") return t("prompt.picker.unavailable")
    if (state.actionError === "insert") return t("prompt.picker.insertFailed")
    return undefined
  }

  const renderVariableDialog = (view) => view.Memo(
    "saved-prompt-variables",
    changed.Version(),
    () => {
      const active = state.stage === "variables" && state.selectedPrompt
      if (!active) return ui.col({ w: "full", h: "full" }, [])
      const missing = new Set(state.missingVariables)
      const fields = state.variables.map(({ name, editor }) => ui.field({
        key: `saved-prompt-variable-${name}`,
        label: `{{${name}}} · ${t("prompt.picker.variables.required")}`,
        editor,
        size: "normal",
        multiline: true,
        invalid: missing.has(name),
        onSubmit: handler(view, submitVariables),
      }))
      return ui.col(
        { w: "full", h: "full", pad: 12, gap: 12, fill: "bg-base", scrollY: true },
        [
          ui.text(t("prompt.picker.variables.description"), { color: "text-weak", wrap: true }),
          state.actionError === "invalid"
            ? ui.col({ gap: 4, role: "alert" }, [
              ui.text(t("prompt.picker.variables.invalid"), { color: "status-danger", wrap: true }),
              ui.text(
                state.missingVariables.map((name) => `{{${name}}}`).join(", "),
                { color: "status-danger", wrap: true },
              ),
            ])
            : undefined,
          variableActionError()
            ? ui.text(variableActionError(), { color: "status-danger", role: "alert", wrap: true })
            : undefined,
          ...fields,
          ui.row({ gap: 8, wrap: true }, [
            ui.button({
              text: t("prompt.picker.variables.insert"),
              variant: "contrast",
              size: "normal",
              onPress: handler(view, submitVariables),
            }),
            ui.button({
              text: t("prompt.picker.cancel"),
              variant: "neutral",
              size: "normal",
              onPress: handler(view, () => {
                clearInvocation()
                closeDialog()
              }),
            }),
          ]),
        ],
      )
    },
  )

  const renderPromptCard = (view, prompt) => {
    const tags = Array.isArray(prompt.tags) ? prompt.tags.filter((tag) => typeof tag === "string" && tag.trim()) : []
    const history = Array.isArray(prompt.useHistory) ? prompt.useHistory.slice(-5).reverse() : []
    const historyLines = history.map((timestamp) => {
      const millis = typeof timestamp === "string" ? Date.parse(timestamp) : NaN
      if (!Number.isFinite(millis)) return undefined
      let formatted
      try {
        formatted = i18n?.Date?.(millis, "dateTime")
      } catch {
        formatted = undefined
      }
      if (typeof formatted !== "string") formatted = new Date(millis).toLocaleString()
      return ui.text(formatted, { color: "text-weak", wrap: true })
    }).filter(Boolean)

    return ui.frame(
      {
        key: `saved-prompt-${prompt.id}`,
        w: "full",
        pad: 12,
        gap: 8,
        border: "border-weak",
        radius: 8,
        fill: "surface-1",
        role: "listitem",
      },
      [
        ui.text(prompt.title, { color: "text-strong", weight: "medium", role: "heading", wrap: true }),
        tags.length ? ui.text(tags.join(" · "), { color: "text-weak", wrap: true }) : undefined,
        ui.text(promptExcerpt(prompt.body), { color: "text-weak", wrap: true }),
        ui.col({ gap: 4 }, [
          ui.text(t("prompt.usage"), { color: "text-strong", weight: "medium" }),
          ...(historyLines.length ? historyLines : [ui.text(t("prompt.noUse"), { color: "text-weak" })]),
        ]),
        ui.row({ justify: "end", wrap: true }, [
          ui.button({
            text: t("prompt.picker.use"),
            variant: "neutral",
            size: "small",
            onPress: handler(view, () => beginPrompt(prompt)),
          }),
        ]),
      ],
    )
  }

  const renderPicker = (view) => view.Memo(
    "saved-prompt-picker",
    changed.Version(),
    () => {
      const visible = filteredPrompts()
      const tags = [...new Set(state.prompts.flatMap((prompt) =>
        Array.isArray(prompt.tags) ? prompt.tags.filter((tag) => typeof tag === "string" && tag.trim()) : [],
      ))].sort((left, right) => left.localeCompare(right))

      return ui.col(
        { w: "full", h: "full", pad: 12, gap: 12, fill: "bg-base" },
        [
          ui.field({
            label: t("prompt.search"),
            editor: searchEditor,
            size: "normal",
            icon: "search",
            focusDown: "saved-prompt-results",
            onSubmit: handler(view, () => {
              const first = filteredPrompts()[0]
              if (first) beginPrompt(first)
            }),
          }),
          tags.length
            ? ui.col({ gap: 6 }, [
              ui.text(t("prompt.tag"), { color: "text-weak" }),
              ui.row(
                { gap: 8, wrap: true, role: "group", label: t("prompt.tag") },
                [
                  ui.button({
                    text: t("prompt.allTags"),
                    variant: "ghost",
                    size: "small",
                    pressed: state.activeTag === "",
                    onPress: handler(view, () => {
                      state.activeTag = ""
                      changed.Fire()
                    }),
                  }),
                  ...tags.map((tag) => ui.button({
                    key: `saved-prompt-tag-${tag}`,
                    text: tag,
                    variant: "ghost",
                    size: "small",
                    pressed: state.activeTag === tag,
                    onPress: handler(view, () => {
                      state.activeTag = state.activeTag === tag ? "" : tag
                      changed.Fire()
                    }),
                  })),
                ],
              ),
            ])
            : undefined,
          state.loading
            ? ui.row({ gap: 8, align: "center" }, [
              ui.loader({ label: t("prompt.picker.loading") }),
              ui.text(t("prompt.picker.loading"), { color: "text-weak", role: "status" }),
            ])
            : undefined,
          state.loadError
            ? ui.col({ gap: 8 }, [
              ui.text(
                state.loadError === "unavailable"
                  ? t("prompt.picker.unavailable")
                  : state.loadError === "stale"
                    ? t("prompt.picker.stale")
                    : t("prompt.picker.loadFailed"),
                {
                  color: state.loadError === "stale" ? "status-warning" : "status-danger",
                  role: state.loadError === "stale" ? "status" : "alert",
                  wrap: true,
                },
              ),
              ui.button({
                text: t("prompt.retry"),
                icon: "refresh-cw",
                variant: "neutral",
                size: "normal",
                loading: state.loading,
                disabled: state.loading,
                onPress: handler(view, () => void loadPrompts()),
              }),
            ])
            : undefined,
          state.loaded && !state.loading && visible.length === 0
            ? ui.text(
              state.prompts.length === 0 ? t("prompt.picker.empty") : t("prompt.picker.noMatches"),
              { color: "text-weak", role: "status", wrap: true },
            )
            : undefined,
          ui.col(
            {
              key: "saved-prompt-results",
              w: "full",
              grow: 1,
              minH: 0,
              gap: 8,
              scrollY: true,
              role: "list",
              label: t("prompt.saved.title"),
            },
            visible.map((prompt) => renderPromptCard(view, prompt)),
          ),
          ui.row({ justify: "end" }, [
            ui.button({
              text: t("prompt.picker.cancel"),
              variant: "neutral",
              size: "normal",
              onPress: handler(view, () => {
                clearInvocation()
                closeDialog()
              }),
            }),
          ]),
        ],
      )
    },
  )

  if (typeof ctx.AddDialog === "function") {
    ctx.AddDialog({
      id: PICKER_DIALOG_ID,
      title: t("prompt.saved.title"),
      size: "large",
      render: renderPicker,
      onDismiss: () => failOnDismiss("picker"),
    })
    ctx.AddDialog({
      id: VARIABLES_DIALOG_ID,
      title: t("prompt.picker.variables.title"),
      size: "large",
      render: renderVariableDialog,
      onDismiss: () => failOnDismiss("variables"),
    })
  }

  if (typeof ctx.AddCommand === "function") {
    ctx.AddCommand({
      id: "saved-prompt-invocation",
      title: t("prompt.picker.commandTitle"),
      description: t("prompt.saved.description"),
      keywords: "saved reusable prompts templates",
      section: "session",
      slash: { name: "prompt" },
      requiresSession: true,
      run: openPicker,
    })
  }

  return {
    dialogIds: { picker: PICKER_DIALOG_ID, variables: VARIABLES_DIALOG_ID },
    dispose() {
      clearInvocation()
    },
  }
}

module.exports = { registerPromptInvocationUi }
