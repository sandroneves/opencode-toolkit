const plugin = require("@opencode/plugin")
const ui = require("@opencode/ui")
const registerProviderStorageUi = require("./provider-storage-ui")
const { registerPromptMeetingUi } = require("./prompt-meeting-ui")
const { registerPromptInvocationUi } = require("./prompt-invocation-ui")
const { findResetEvents, parseResetSnapshot, resetSnapshot } = require("./runtime/provider-usage/reset-events")

const PROVIDER_RESET_STORE = "provider-usage.reset-snapshot.v1"
const FAILOVER_MAX_AGE_SEC = 15

const normalizeProviderID = (providerID) =>
  typeof providerID === "string" ? providerID.trim().toLowerCase() : ""

function accountQuotaState(account, nowSec) {
  if (
    !account
    || typeof account !== "object"
    || account.ok !== true
    || account.authStatus !== "ok"
    || !Number.isFinite(account.fetchedAt)
    || !Number.isFinite(nowSec)
  ) return "unknown"

  const age = nowSec - account.fetchedAt
  if (age < 0 || age > FAILOVER_MAX_AGE_SEC) return "unknown"

  const windows = [
    ...(Array.isArray(account.windows) ? account.windows : []),
    account.primary,
    account.secondary,
  ].filter((window) => window && typeof window === "object")
  const remainings = windows
    .map((window) => window.remainingPercent)
    .filter((value) => typeof value === "number" && Number.isFinite(value))

  if (account.limitReached === true || remainings.some((remaining) => remaining === 0)) {
    return "exhausted"
  }
  if (remainings.some((remaining) => remaining < 0)) return "unknown"
  return remainings.some((remaining) => remaining > 0) ? "available" : "unknown"
}

function failoverPlanRank(planType) {
  switch (typeof planType === "string" ? planType.trim().toLowerCase() : "") {
    case "plus": return 0
    case "pro": return 1
    case "team": return 2
    case "business": return 3
    case "enterprise": return 4
    case "free": return 6
    default: return 5
  }
}

function decideWindowFailover(policy, accounts, sourceAccountID, catalog, nowSec) {
  const list = Array.isArray(accounts) ? accounts : []
  const source = sourceAccountID
    ? list.find((account) => account?.id === sourceAccountID)
    : list.find((account) =>
      account?.active && normalizeProviderID(account.providerID) === normalizeProviderID(policy?.providerID),
    )
  const providerID = normalizeProviderID(policy?.providerID || source?.providerID)
  if (!source || accountQuotaState(source, nowSec) !== "exhausted") {
    return { action: "none", providerID, reason: "unknown-or-available-quota" }
  }

  if (policy?.accountSwitchEnabled === true) {
    const byID = new Map()
    for (const account of list) {
      if (typeof account?.id === "string" && !byID.has(account.id)) byID.set(account.id, account)
    }
    const candidates = []
    for (const accountID of policy.accountOrder || []) {
      if (accountID === source.id) continue
      const candidate = byID.get(accountID)
      if (!candidate) continue
      const candidateProviderID = normalizeProviderID(candidate.providerID)
      if (candidateProviderID && providerID && candidateProviderID !== providerID) continue
      if (accountQuotaState(candidate, nowSec) !== "available") continue
      candidates.push(candidate)
    }
    candidates.sort((left, right) => failoverPlanRank(left.planType) - failoverPlanRank(right.planType))
    if (candidates[0]) {
      return {
        action: "same-account",
        providerID,
        account: candidates[0],
        reason: "eligible-account",
      }
    }
  }

  if (!policy) return { action: "stop", providerID, reason: "no-policy" }
  if (policy.fallbackMode === "preset") {
    const destination = policy.destination
    const exactModel = Array.isArray(catalog) && catalog.some((model) =>
      model?.providerId === destination?.providerID && model?.modelId === destination?.modelID,
    )
    if (destination && exactModel) return { action: "preset", providerID, destination }
    return { action: "ask", providerID, reason: "preset-unavailable" }
  }
  if (policy.fallbackMode === "ask") return { action: "ask", providerID, reason: "fallback-ask" }
  return { action: "stop", providerID, reason: "account-switch-disabled" }
}

const PANEL = Object.freeze({
  overview: "overview",
  providers: "provider-usage",
  storage: "storage",
  prompts: "prompts",
  savedPrompts: "saved-prompts",
  meetings: "meetings",
  import: "guided-import",
})

const STORAGE_CATEGORIES = new Set([
  "database",
  "database-wal",
  "database-shm",
  "tool-output",
  "tools",
  "shell",
  "log",
  "snapshot",
  "storage",
  "repos",
  "cache-bin",
  "browser-exports",
  "models-manifest",
])

function setupWindow(ctx) {
  registerProviderStorageUi(ctx)
  registerPromptMeetingUi(ctx)
  registerPromptInvocationUi(ctx)

  const getService = (name) => {
    try {
      return ctx.GetService(name)
    } catch {
      return undefined
    }
  }

  const layout = getService("Layout")
  const server = getService("Server")
  const i18n = getService("I18n")
  const sessions = getService("Sessions")
  const models = getService("Models")
  const composer = getService("Composer")
  const store = getService("Store")
  const dialog = getService("Dialog")
  const toast = getService("Toast")
  const changed = ctx.CreateSignal()
  const state = {
    providers: { loading: false, accounts: undefined, error: undefined, activatingIDs: new Set() },
    storage: { loading: false, snapshot: undefined, error: undefined },
  }
  let stopped = false
  const connections = []
  let providerPollTimer
  const providerEventTimers = new Map()
  const providersByServer = new Map([["local", state.providers]])
  const automaticFailoverServers = new Set()
  const automaticFailoverEpisodes = new Set()
  const manualRecoveryBusy = new Set()
  let failoverPolicies
  let failoverPolicyLoad
  const projectLists = new Map()
  const locationMenuOpen = new Set()
  const movingSessions = new Set()
  let composerContribution
  let locationPopoverContribution
  let locationMenuContribution
  let bottomQuotaContribution
  const t = (key, args) => i18n.T(key, args)
  const invalidate = () => {
    changed.Fire()
    composerContribution?.Refresh?.()
    locationPopoverContribution?.Refresh?.()
    locationMenuContribution?.Refresh?.()
    bottomQuotaContribution?.Refresh?.()
  }
  const providerStateFor = (serverID = "local") => {
    if (!providersByServer.has(serverID)) {
      providersByServer.set(serverID, {
        loading: false,
        accounts: undefined,
        error: undefined,
        activatingIDs: new Set(),
      })
    }
    return providersByServer.get(serverID)
  }

  let providerPreference
  let resetSnapshotStore
  try {
    providerPreference = store?.Value?.("provider-usage.excluded-providers.v1", {
      excludedProviderIDs: [],
    })
  } catch {
    providerPreference = undefined
  }
  try {
    resetSnapshotStore = store?.Value?.(PROVIDER_RESET_STORE, {})
  } catch {
    resetSnapshotStore = undefined
  }
  const providerPreferences = () => {
    try {
      const raw = providerPreference?.Get?.()
      const excludedProviderIDs = Array.isArray(raw?.excludedProviderIDs)
        ? raw.excludedProviderIDs
          .filter((id) => typeof id === "string")
          .map((id) => id.trim().toLowerCase())
          .filter(Boolean)
        : []
      return { excludedProviderIDs: [...new Set(excludedProviderIDs)] }
    } catch {
      return { excludedProviderIDs: [] }
    }
  }
  try {
    const connection = providerPreference?.Changed?.Connect?.(() => invalidate())
    if (connection) connections.push(connection)
  } catch {}

  const panelOpen = (id, sessionId) => {
    if (!layout) return
    layout.OpenPanel(id, sessionId ? { sessionId } : undefined)
  }

  const settingsOpen = () => {
    if (layout) layout.OpenSettings("toolkit")
  }

  const errorKey = (response, error) => {
    const message = String(error || response?.error || "")
    if (
      response?.status === 403
      || /server[- ]write|capabilit|permission|forbidden|not authorized|denied/i.test(message)
    ) return "state.capabilityDenied"
    if (!server || typeof server.RpcAsync !== "function") return "state.serverUnavailable"
    return "state.serverFailed"
  }

  const requestRpc = async (rpcId, method, input, serverID = "local") => {
    if (
      typeof serverID !== "string"
      || !serverID.trim()
      || !server
      || typeof server.RpcAsync !== "function"
    ) {
      throw { message: "server service unavailable" }
    }
    const response = await server.RpcAsync(rpcId, method, input, { server: serverID })
    if (!response?.ok) throw { response, message: response?.error }
    if (!response.json || typeof response.json !== "object") {
      throw { response, message: "invalid server response" }
    }
    return response.json
  }

  const loadFailoverPolicies = async () => {
    if (failoverPolicyLoad) return failoverPolicyLoad
    const current = (async () => {
      try {
        const result = await requestRpc("provider-usage.usage", "failoverRead", {}, "local")
        if (result.ok !== true || !Array.isArray(result.policies)) {
          failoverPolicies = undefined
          return undefined
        }
        failoverPolicies = result.policies
        invalidate()
        return failoverPolicies
      } catch {
        failoverPolicies = undefined
        return undefined
      }
    })()
    failoverPolicyLoad = current
    try {
      return await current
    } finally {
      if (failoverPolicyLoad === current) failoverPolicyLoad = undefined
    }
  }

  const failoverPolicyFor = (providerID) => {
    const normalized = normalizeProviderID(providerID)
    return normalized && Array.isArray(failoverPolicies)
      ? failoverPolicies.find((policy) => normalizeProviderID(policy?.providerID) === normalized)
      : undefined
  }

  const recordProviderResets = (serverID, accounts) => {
    let storedValue
    try {
      storedValue = resetSnapshotStore?.Get?.()
    } catch {
      storedValue = undefined
    }
    const stored = parseResetSnapshot(storedValue)
    const previous = Object.create(null)
    for (const [key, value] of Object.entries(stored)) {
      let parsed
      try {
        parsed = JSON.parse(key)
      } catch {}
      const isScopedKey = Array.isArray(parsed)
        && parsed.length === 2
        && typeof parsed[0] === "string"
        && typeof parsed[1] === "string"
      const previousKey = !isScopedKey && serverID === "local"
        ? JSON.stringify(["local", key])
        : key
      previous[previousKey] = value
    }
    const scopedAccounts = accounts
      .filter((account) => typeof account?.id === "string" && account.id && account.id !== "__proto__")
      .map((account) => ({
        ...account,
        id: JSON.stringify([serverID, account.id]),
      }))
    const events = findResetEvents(previous, scopedAccounts)
    const current = resetSnapshot(scopedAccounts, previous)
    const next = Object.create(null)
    for (const [key, value] of Object.entries(previous)) {
      let parsed
      try {
        parsed = JSON.parse(key)
      } catch {}
      if (!Array.isArray(parsed) || parsed[0] !== serverID) next[key] = value
    }
    Object.assign(next, current)
    try {
      resetSnapshotStore?.Set?.(next)
    } catch {
      // Quota refresh remains available when persistent reset state is unavailable.
    }
    for (const event of events) {
      const account = scopedAccounts.find((item) => item.id === event.accountID)
      const provider = account?.providerName || account?.providerID || t("provider.unknown")
      try {
        toast?.Show?.({
          variant: "success",
          title: t("provider.reset.title"),
          description: `${provider} · ${t(`provider.reset.${event.window}`)}`,
        })
      } catch {
        // Reset feedback is optional; successful quota data must still render.
      }
    }
  }

  const refreshProviders = (fresh, serverID = "local", runAutomaticFailover = true) => {
    if (typeof serverID !== "string" || !serverID.trim()) return undefined
    const providers = providerStateFor(serverID)
    if (stopped) return undefined
    providers.requested = true
    if (providers.inflight) {
      if (!fresh) return providers.inflight
      providers.pendingFresh = true
      providers.pendingFreshAutomatic = providers.pendingFreshAutomatic === true
        || runAutomaticFailover === true
      const current = providers.inflight
      return current.then(() => {
        const next = providers.inflight
        return next && next !== current ? next : undefined
      })
    }

    providers.loading = true
    providers.error = undefined
    invalidate()
    const current = (async () => {
      try {
        const result = await requestRpc(
          "provider-usage.usage",
          "read",
          { fresh: fresh === true },
          serverID,
        )
        if (result.ok !== true || !Array.isArray(result.accounts)) {
          throw { message: result.error || "provider usage unavailable" }
        }
        if (stopped) return undefined
        recordProviderResets(serverID, result.accounts)
        providers.accounts = result.accounts
        if (fresh && runAutomaticFailover) {
          void tryAutomaticFailover(serverID, result.accounts)
        }
        return result.accounts
      } catch (error) {
        if (!stopped) providers.error = errorKey(error?.response, error?.message)
        return undefined
      } finally {
        providers.loading = false
        providers.inflight = undefined
        const refreshAgain = providers.pendingFresh === true
        const automaticAgain = providers.pendingFreshAutomatic === true
        providers.pendingFresh = false
        providers.pendingFreshAutomatic = false
        if (!stopped) {
          invalidate()
          if (refreshAgain) void refreshProviders(true, serverID, automaticAgain)
        }
      }
    })()
    providers.inflight = current
    return current
  }

  const resolveSession = (sessionID) => {
    if (typeof sessionID !== "string" || !sessionID) return undefined
    const valid = (candidate) =>
      candidate
      && candidate.id === sessionID
      && typeof candidate.serverId === "string"
      && candidate.serverId.trim().length > 0
    try {
      const routed = sessions?.Routed?.()
      if (valid(routed)) return routed
    } catch {}
    try {
      const all = sessions?.List?.({ server: "*" })
      if (Array.isArray(all)) {
        const matches = all.filter(valid)
        if (matches.length === 1) return matches[0]
        if (matches.length > 1) return undefined
      }
    } catch {}
    try {
      const match = sessions?.Get?.(sessionID) || undefined
      return valid(match) ? match : undefined
    } catch {
      return undefined
    }
  }

  const captureSessionContext = (serverID, sessionHint) => {
    let session = sessionHint
    if (
      !session
      || typeof session.id !== "string"
      || typeof session.serverId !== "string"
      || !session.serverId
    ) {
      try {
        session = sessions?.Routed?.()
      } catch {
        session = undefined
      }
    }
    if (
      !session
      || typeof session.id !== "string"
      || !session.id
      || typeof session.serverId !== "string"
      || !session.serverId
      || session.serverId !== serverID
    ) return undefined

    let model
    try {
      model = composer?.Model?.()
    } catch {}
    return {
      serverId: session.serverId,
      id: session.id,
      modelProviderID: typeof model?.providerId === "string" ? model.providerId : undefined,
      modelID: typeof model?.modelId === "string" ? model.modelId : undefined,
    }
  }

  const routeStillMatches = (captured, expectedProviderID) => {
    if (!captured?.serverId || !captured?.id || !captured.modelProviderID || !captured.modelID) return false
    try {
      const routed = sessions?.Routed?.()
      if (routed?.serverId !== captured.serverId || routed?.id !== captured.id) return false
      const currentModel = composer?.Model?.()
      return currentModel?.providerId === captured.modelProviderID
        && currentModel?.modelId === captured.modelID
        && normalizeProviderID(currentModel.providerId) === normalizeProviderID(expectedProviderID)
    } catch {
      return false
    }
  }

  const currentModelCatalog = () => {
    try {
      const entries = models?.List?.()
      return Array.isArray(entries)
        ? entries.filter((entry) =>
          typeof entry?.providerId === "string"
          && entry.providerId
          && typeof entry?.modelId === "string"
          && entry.modelId,
        )
        : []
    } catch {
      return []
    }
  }

  const exactCatalogModel = (catalog, destination) =>
    Array.isArray(catalog)
      ? catalog.find((entry) =>
        entry?.providerId === destination?.providerID
        && entry?.modelId === destination?.modelID,
      )
      : undefined

  const modelLabel = (model) =>
    `${model?.providerName || model?.providerId || t("provider.unknown")} · ${model?.name || model?.modelId || ""}`

  const encodeModelChoice = (model) =>
    JSON.stringify({ providerID: model.providerId, modelID: model.modelId })

  const decodeModelChoice = (value) => {
    if (typeof value !== "string") return undefined
    try {
      const parsed = JSON.parse(value)
      if (
        parsed
        && typeof parsed.providerID === "string"
        && parsed.providerID
        && typeof parsed.modelID === "string"
        && parsed.modelID
      ) return { providerID: parsed.providerID, modelID: parsed.modelID }
    } catch {}
    return undefined
  }

  const projectKey = (session) => `${session?.serverId || ""}\u0000${session?.id || ""}`

  const projectTargets = (projects, session) => {
    if (!Array.isArray(projects)) return []
    return projects
      .filter((project) =>
        project
        && typeof project.canonical === "string"
        && project.canonical.trim()
        && !(session?.projectId && project.id === session.projectId)
        && project.canonical !== session?.directory,
      )
      .map((project) => {
        const name = typeof project.name === "string" ? project.name.trim() : ""
        const isPath = /[\\/]/.test(name) || /^[A-Za-z]:/.test(name)
        const segments = project.canonical.split(/[\\/]+/).filter(Boolean)
        return {
          label: name && !isPath ? name : segments[segments.length - 1] || project.canonical,
          directory: project.canonical,
        }
      })
  }

  const loadProjects = async (session, force = false) => {
    const key = projectKey(session)
    const current = projectLists.get(key)
    if (current?.status === "loading") return current.promise
    if (current?.status === "ready" && !force) return current

    const next = { status: "loading" }
    projectLists.set(key, next)
    const promise = (async () => {
      try {
        if (
          !server
          || typeof server.RequestAsync !== "function"
          || typeof session?.serverId !== "string"
          || !session.serverId
        ) throw new Error("session server unavailable")
        const response = await server.RequestAsync(
          "GET",
          "/api/project",
          undefined,
          { server: session.serverId },
        )
        if (!response?.ok || !Array.isArray(response.json)) {
          throw new Error(response?.error || "project list unavailable")
        }
        const ready = { status: "ready", projects: response.json }
        projectLists.set(key, ready)
        return ready
      } catch {
        const failed = { status: "error" }
        projectLists.set(key, failed)
        return failed
      } finally {
        invalidate()
      }
    })()
    next.promise = promise
    invalidate()
    return promise
  }

  const moveToProject = async (session, directory) => {
    const serverID = session?.serverId
    if (
      typeof serverID !== "string"
      || !serverID
      || typeof session?.id !== "string"
      || !directory
    ) {
      toast?.Show?.({ variant: "error", title: t("status.failed") })
      return
    }
    const key = projectKey(session)
    if (movingSessions.has(key)) return
    movingSessions.add(key)
    const moving = toast?.Show?.({
      variant: "loading",
      title: t("status.moving"),
      persistent: true,
    })
    invalidate()
    try {
      if (!server || typeof server.RequestAsync !== "function") {
        throw new Error("server service unavailable")
      }
      const encodedSessionID = typeof server.EncodeUri === "function"
        ? server.EncodeUri(session.id)
        : encodeURIComponent(session.id)
      const response = await server.RequestAsync(
        "POST",
        `/api/session/${encodedSessionID}/move`,
        { directory },
        { server: serverID },
      )
      if (!response?.ok) throw new Error(response?.error || "session move failed")
      toast?.Show?.({ variant: "success", title: t("status.moved") })
    } catch {
      toast?.Show?.({ variant: "error", title: t("status.failed") })
    } finally {
      movingSessions.delete(key)
      moving?.Dismiss?.()
      invalidate()
    }
  }

  const chooseProject = async (session) => {
    const loading = toast?.Show?.({
      variant: "loading",
      title: t("menu.loadingProjects"),
      persistent: true,
    })
    try {
      const result = await loadProjects(session, true)
      if (result?.status !== "ready") {
        toast?.Show?.({ variant: "error", title: t("menu.projectsFailed") })
        return
      }
      const targets = projectTargets(result.projects, session)
      if (targets.length === 0) {
        toast?.Show?.({ variant: "error", title: t("menu.noProjects") })
        return
      }
      if (!dialog || typeof dialog.SelectAsync !== "function") {
        toast?.Show?.({ variant: "error", title: t("menu.projectsFailed") })
        return
      }
      const directory = await dialog.SelectAsync({
        title: t("menu.moveSession"),
        placeholder: t("dialog.searchProjects"),
        options: targets.map((target) => ({
          label: target.label,
          description: target.directory,
          value: target.directory,
        })),
      })
      if (directory) await moveToProject(session, directory)
    } finally {
      loading?.Dismiss?.()
    }
  }

  const refreshStorage = async (fresh) => {
    if (state.storage.loading) return
    state.storage.loading = true
    state.storage.error = undefined
    changed.Fire()
    try {
      const result = await requestRpc(
        "storage.inventory",
        "scan",
        { fresh: fresh === true },
      )
      if (!Array.isArray(result.categories)) {
        throw { message: "invalid storage response" }
      }

      // Keep only aggregate values. The server response also contains roots,
      // cache keys and scan errors, none of which belongs in this window UI.
      state.storage.snapshot = {
        scannedAt: typeof result.scannedAt === "number" ? result.scannedAt : undefined,
        pluginCacheBytes: Number.isFinite(result.pluginCacheBytes) ? result.pluginCacheBytes : 0,
        categories: result.categories
          .filter((category) => STORAGE_CATEGORIES.has(category?.id))
          .map((category) => ({
            id: category.id,
            bytes: Number.isFinite(category.bytes) ? category.bytes : 0,
            fileCount: Number.isFinite(category.fileCount) ? category.fileCount : 0,
          })),
        incomplete: Array.isArray(result.errors) && result.errors.length > 0,
      }
    } catch (error) {
      state.storage.error = errorKey(error?.response, error?.message)
    } finally {
      state.storage.loading = false
      changed.Fire()
    }
  }

  const renderError = (key) => key
    ? ui.text(t(key), { color: "status-danger", role: "alert" })
    : undefined

  const renderHeader = (title, description) => ui.col(
    { gap: 4 },
    [
      ui.text(title, { size: 20, weight: "semibold", color: "text-strong", role: "heading" }),
      ui.text(description, { color: "text-weak" }),
    ],
  )

  const formatBytes = (bytes) => {
    if (!Number.isFinite(bytes) || bytes < 0) return "—"
    const units = ["B", "KB", "MB", "GB", "TB"]
    let value = bytes
    let index = 0
    while (value >= 1000 && index < units.length - 1) {
      value /= 1000
      index += 1
    }
    return `${i18n.Number(value, { maxFraction: index === 0 || value >= 10 ? 0 : 1 })} ${units[index]}`
  }

  const quotaTone = (remaining) => {
    if (!Number.isFinite(remaining)) return "accent"
    if (remaining <= 10) return "danger"
    if (remaining <= 25) return "warning"
    return "success"
  }

  const supportsCredentialActivation = (account) =>
    account?.providerID === "openai" || account?.providerID === "openrouter"

  const canActivateCredential = (account) =>
    typeof account?.id === "string"
    && account.id.trim().length > 0
    && !account.active
    && supportsCredentialActivation(account)

  const quotaWindows = (account) => {
    const windows = Array.isArray(account?.windows) && account.windows.length
      ? account.windows.slice(0, 2)
      : [account?.primary, account?.secondary].filter(Boolean)
    return windows.map((window) => {
      const remaining = Number.isFinite(window.remainingPercent)
        ? Math.max(0, Math.min(100, window.remainingPercent))
        : Number.isFinite(window.usedPercent)
          ? Math.max(0, Math.min(100, 100 - window.usedPercent))
          : undefined
      return {
        remaining,
        label: typeof window.label === "string" ? window.label.trim() : "",
      }
    })
  }

  const formatPercent = (value) => {
    if (!Number.isFinite(value)) return "—"
    return i18n.Number(Math.max(0, Math.min(100, value)) / 100, {
      style: "percent",
      maxFraction: 0,
    })
  }

  const accountQuotaText = (account) => {
    const windows = quotaWindows(account)
      .map((window) => window.remaining)
      .filter(Number.isFinite)
    if (!windows.length) return t("provider.unavailable")
    return t("provider.remaining", { percent: formatPercent(Math.min(...windows)) })
  }

  const accountQuotaDetails = (account) => {
    const windows = quotaWindows(account)
      .filter((window) => Number.isFinite(window.remaining))
      .map((window) => {
        const remaining = t("provider.remaining", { percent: formatPercent(window.remaining) })
        return window.label ? `${window.label} · ${remaining}` : remaining
      })
    return windows.length ? windows.join(" · ") : t("provider.unavailable")
  }

  const providerStatusText = (account) => {
    if (account?.authStatus === "expired") return t("provider.authExpired")
    if (account?.authStatus === "required") return t("provider.authRequired")
    if (account?.ok === false) return t("provider.unavailable")
    if (account?.active) return t("provider.active")
    return t("provider.connected")
  }

  const activateProviderAccount = async (serverID, account) => {
    const providers = providerStateFor(serverID)
    if (
      !account
      || !account.id
      || account.active
      || !canActivateCredential(account)
      || providers.activatingIDs.size > 0
    ) return

    providers.activatingIDs = new Set([...providers.activatingIDs, account.id])
    invalidate()
    try {
      const result = await requestRpc(
        "provider-usage.usage",
        "activate",
        { credentialID: account.id },
        serverID,
      )
      if (result.ok !== true) throw { message: result.error || "provider activation failed" }
      await refreshProviders(true, serverID, false)
      toast?.Show?.({ variant: "success", title: t("provider.accountActivated") })
    } catch {
      toast?.Show?.({ variant: "error", title: t("provider.activationFailed") })
    } finally {
      const activatingIDs = new Set(providers.activatingIDs)
      activatingIDs.delete(account.id)
      providers.activatingIDs = activatingIDs
      invalidate()
    }
  }

  const pruneAutomaticFailoverEpisodes = (serverID, accounts) => {
    const nowSec = Math.floor(Date.now() / 1000)
    for (const key of [...automaticFailoverEpisodes]) {
      let parsed
      try {
        parsed = JSON.parse(key)
      } catch {}
      if (!Array.isArray(parsed) || parsed[0] !== serverID) continue
      const [, providerID, sourceAccountID] = parsed
      const source = (accounts || []).find((account) =>
        account?.id === sourceAccountID
        && normalizeProviderID(account.providerID) === providerID,
      )
      const state = source ? accountQuotaState(source, nowSec) : "unknown"
      if (!source || state === "available") automaticFailoverEpisodes.delete(key)
    }
  }

  const failoverToast = (reasonKey) => {
    toast?.Show?.({
      variant: "error",
      title: t(reasonKey || "provider.failover.recoveryUnavailable"),
    })
  }

  const applyComposerModel = (captured, providerID, destination) => {
    if (
      stopped
      || !routeStillMatches(captured, providerID)
      || !exactCatalogModel(currentModelCatalog(), destination)
      || typeof composer?.SetModel !== "function"
    ) return false
    composer.SetModel(
      destination.providerID,
      destination.modelID,
      destination.variant,
    )
    return true
  }

  const chooseFailoverModel = async (captured, providerID, modelsForDialog) => {
    if (!Array.isArray(modelsForDialog) || modelsForDialog.length === 0) {
      failoverToast("provider.failover.noModels")
      return undefined
    }
    if (!routeStillMatches(captured, providerID)) {
      failoverToast("provider.failover.recoveryUnavailable")
      return undefined
    }
    if (typeof dialog?.SelectAsync !== "function") {
      failoverToast("provider.failover.recoveryUnavailable")
      return undefined
    }
    const selection = await dialog.SelectAsync({
      title: t("provider.failover.ask"),
      placeholder: t("provider.failover.chooseModel"),
      options: modelsForDialog.map((model) => ({
        label: modelLabel(model),
        description: model.modelId,
        value: encodeModelChoice(model),
      })),
    })
    if (!selection || stopped) return undefined
    const destination = decodeModelChoice(selection)
    if (!destination) {
      failoverToast("provider.failover.modelUnavailable")
      return undefined
    }
    if (!routeStillMatches(captured, providerID)) {
      failoverToast("provider.failover.recoveryUnavailable")
      return undefined
    }
    if (!exactCatalogModel(currentModelCatalog(), destination)) {
      failoverToast("provider.failover.modelUnavailable")
      return undefined
    }
    return destination
  }

  const tryAutomaticFailover = async (serverID, accounts) => {
    if (stopped || automaticFailoverServers.has(serverID)) return
    automaticFailoverServers.add(serverID)
    // Capture before the policy RPC yields. Composer mutations are valid only
    // for the exact routed server/session and source model observed here.
    const captured = captureSessionContext(serverID)
    const nowSec = Math.floor(Date.now() / 1000)
    pruneAutomaticFailoverEpisodes(serverID, accounts)
    try {
      const policies = await loadFailoverPolicies()
      if (stopped || !Array.isArray(policies)) return
      for (const policy of policies) {
        if (stopped) return
        const providerID = normalizeProviderID(policy?.providerID)
        if (!providerID) continue
        const source = (accounts || []).find((account) =>
          account?.active && normalizeProviderID(account.providerID) === providerID,
        )
        if (!source) continue
        const catalog = currentModelCatalog()
        const decision = decideWindowFailover(
          policy,
          accounts,
          source.id,
          catalog,
          nowSec,
        )
        if (decision.action === "same-account") {
          const candidate = decision.account
          if (!policy.accountSwitchEnabled || !canActivateCredential(candidate)) continue
          const episode = JSON.stringify([
            serverID,
            providerID,
            source.id,
            "account",
            candidate.id,
          ])
          if (automaticFailoverEpisodes.has(episode)) continue
          automaticFailoverEpisodes.add(episode)
          await activateProviderAccount(serverID, candidate)
          break
        }
        if (decision.action !== "preset" && decision.action !== "ask") continue
        if (!captured || !routeStillMatches(captured, providerID)) continue

        const isPreset = decision.action === "preset"
        const episode = JSON.stringify([
          serverID,
          providerID,
          source.id,
          captured.serverId,
          captured.id,
          isPreset ? "preset" : "ask",
          ...(isPreset
            ? [decision.destination.providerID, decision.destination.modelID, decision.destination.variant || ""]
            : []),
        ])
        if (automaticFailoverEpisodes.has(episode)) continue
        automaticFailoverEpisodes.add(episode)

        if (isPreset) {
          if (applyComposerModel(captured, providerID, decision.destination)) {
            toast?.Show?.({ variant: "success", title: t("provider.failover.usePreset") })
          } else {
            failoverToast("provider.failover.modelUnavailable")
          }
          continue
        }

        const destination = await chooseFailoverModel(captured, providerID, catalog)
        if (destination && applyComposerModel(captured, providerID, destination)) {
          toast?.Show?.({ variant: "success", title: t("provider.failover.ask") })
        } else if (destination) {
          failoverToast("provider.failover.modelUnavailable")
        }
      }
    } catch {
      // A failed policy/catalog/dialog capability must not alter the route.
    } finally {
      automaticFailoverServers.delete(serverID)
    }
  }

  const manualRecoveryLabel = (account, providers) => {
    const policy = failoverPolicyFor(account?.providerID)
    const decision = decideWindowFailover(
      policy,
      providers?.accounts,
      account?.id,
      currentModelCatalog(),
      Math.floor(Date.now() / 1000),
    )
    if (decision.action === "same-account") {
      return t("provider.failover.switchAccount", { provider: providerName(account) })
    }
    if (decision.action === "preset") return t("provider.failover.usePreset")
    if (decision.action === "ask") return t("provider.failover.ask")
    return t("provider.failover.recoveryUnavailable")
  }

  const manualProviderRecovery = async (serverID, account, sessionHint) => {
    const key = JSON.stringify([serverID, account?.providerID, account?.id])
    if (
      stopped
      || !account
      || typeof serverID !== "string"
      || !serverID
      || typeof account.id !== "string"
      || !account.id
      || manualRecoveryBusy.has(key)
    ) return
    manualRecoveryBusy.add(key)
    invalidate()
    try {
      const captured = captureSessionContext(serverID, sessionHint)
      const accounts = await refreshProviders(true, serverID, false)
      if (!Array.isArray(accounts)) {
        failoverToast("provider.unavailableEmpty")
        return
      }
      const source = accounts.find((candidate) => candidate?.id === account.id)
      if (
        !source
        || normalizeProviderID(source.providerID) !== normalizeProviderID(account.providerID)
        || accountQuotaState(source, Math.floor(Date.now() / 1000)) !== "exhausted"
      ) {
        failoverToast("provider.unavailableEmpty")
        return
      }

      const policies = await loadFailoverPolicies()
      if (!Array.isArray(policies)) {
        failoverToast("provider.failover.recoveryUnavailable")
        return
      }
      const policy = policies.find((candidate) =>
        normalizeProviderID(candidate?.providerID) === normalizeProviderID(source.providerID),
      )
      const catalog = currentModelCatalog()
      const decision = decideWindowFailover(
        policy,
        accounts,
        source.id,
        catalog,
        Math.floor(Date.now() / 1000),
      )
      if (decision.action === "same-account") {
        if (!canActivateCredential(decision.account)) {
          failoverToast("provider.failover.sameProviderUnavailable")
          return
        }
        await activateProviderAccount(serverID, decision.account)
        return
      }
      if (decision.action !== "preset" && decision.action !== "ask") {
        failoverToast("provider.failover.recoveryUnavailable")
        return
      }
      if (!captured || !routeStillMatches(captured, decision.providerID)) {
        failoverToast("provider.failover.recoveryUnavailable")
        return
      }

      let destination
      if (decision.action === "preset") {
        const selectedModel = exactCatalogModel(catalog, decision.destination)
        if (!selectedModel) {
          failoverToast("provider.failover.modelUnavailable")
          return
        }
        if (typeof dialog?.ConfirmAsync !== "function") {
          failoverToast("provider.failover.recoveryUnavailable")
          return
        }
        const confirmed = await dialog.ConfirmAsync({
          title: t("provider.failover.usePreset"),
          body: t("provider.failover.confirmPreset", {
            model: modelLabel(selectedModel),
            provider: providerName(source),
          }),
          confirmLabel: t("provider.failover.usePreset"),
          cancelLabel: t("provider.failover.cancel"),
        })
        if (!confirmed || stopped) return
        if (!routeStillMatches(captured, decision.providerID)) {
          failoverToast("provider.failover.recoveryUnavailable")
          return
        }
        if (!exactCatalogModel(currentModelCatalog(), decision.destination)) {
          failoverToast("provider.failover.modelUnavailable")
          return
        }
        destination = decision.destination
      } else {
        destination = await chooseFailoverModel(captured, decision.providerID, catalog)
        if (!destination) return
      }
      if (!applyComposerModel(captured, decision.providerID, destination)) {
        failoverToast("provider.failover.modelUnavailable")
        return
      }
      toast?.Show?.({ variant: "success", title: t("provider.failover.usePreset") })
    } catch {
      failoverToast("provider.failover.recoveryUnavailable")
    } finally {
      manualRecoveryBusy.delete(key)
      invalidate()
    }
  }

  const recoveryButton = (account, providers, serverID, view, session) =>
    account?.active && account.limitReached === true
      ? ui.button({
        key: `provider-failover-recovery-${account.id}`,
        text: manualRecoveryLabel(account, providers),
        icon: "refresh-cw",
        variant: "neutral",
        size: "small",
        loading: manualRecoveryBusy.has(JSON.stringify([serverID, account?.providerID, account?.id])),
        disabled: manualRecoveryBusy.has(JSON.stringify([serverID, account?.providerID, account?.id])),
        onPress: view.Handler(() => manualProviderRecovery(serverID, account, session)),
      })
      : undefined

  const providerRow = (account, index, providers, serverID, accountCount, view, session) => {
    const quotaPills = [account?.primary, account?.secondary]
      .filter(Boolean)
      .map((window, windowIndex) => {
        const remaining = Number.isFinite(window.remainingPercent)
          ? window.remainingPercent
          : Number.isFinite(window.usedPercent)
            ? 100 - window.usedPercent
            : undefined
        const text = Number.isFinite(remaining)
          ? t("provider.remaining", { percent: formatPercent(remaining) })
          : window.text
        if (!text) return undefined
        return ui.pill({
          key: `quota-${windowIndex}`,
          text: window.label ? `${window.label} · ${text}` : text,
          tone: quotaTone(remaining),
        })
      })
      .filter(Boolean)
    return ui.col(
      { key: `provider-${account?.id || index}`, gap: 8 },
      [
        ui.row(
          { gap: 12, align: "center", justify: "between", wrap: true, py: 8 },
          [
            ui.col(
              { gap: 3, grow: 1, minW: 120 },
              [
                ui.text(
                  account?.providerName || account?.providerID || t("provider.unknown"),
                  { color: "text-strong", weight: "medium" },
                ),
                ui.text(
                  [account?.label, providerStatusText(account)].filter(Boolean).join(" · "),
                  { color: "text-weak" },
                ),
              ],
            ),
            quotaPills.length > 0
              ? ui.col({ gap: 4, align: "end" }, quotaPills)
              : ui.pill({
                text: providerStatusText(account),
                tone: account?.ok === false ? "warning" : "accent",
              }),
          ],
        ),
        canActivateCredential(account)
          ? ui.button({
            text: t("provider.useAccount"),
            icon: "key",
            variant: "neutral",
            size: "small",
            loading: providers.activatingIDs.has(account.id),
            disabled: providers.activatingIDs.size > 0,
            onPress: view.Handler(() => activateProviderAccount(serverID, account)),
          })
          : undefined,
        recoveryButton(account, providers, serverID, view, session),
        ...(index < accountCount - 1 ? [ui.divider()] : []),
      ],
    )
  }

  const providerPanel = (view, props) => {
    const hasSessionID = typeof props?.sessionId === "string" && props.sessionId.length > 0
    const session = hasSessionID ? resolveSession(props.sessionId) : undefined
    if (hasSessionID && !session) {
      return ui.text(t("state.serverUnavailable"), { color: "text-weak", role: "status" })
    }
    const serverID = session?.serverId || "local"
    const providers = providerStateFor(serverID)
    return view.Memo(
    `provider-usage-${serverID}`,
    changed.Version(),
    () => {
      const accounts = providers.accounts || []
      const body = providers.loading && accounts.length === 0
        ? ui.row({ gap: 8, align: "center" }, [
          ui.loader({ label: t("state.loading") }),
          ui.text(t("state.loading"), { color: "text-weak", role: "status" }),
        ])
        : accounts.length > 0
          ? ui.col(
            { gap: 0 },
            accounts.map((account, index) =>
              providerRow(account, index, providers, serverID, accounts.length, view, session),
            ),
          )
          : ui.col({ gap: 8 }, [
            ui.text(
              providers.error ? t("provider.unavailableEmpty") : t("provider.empty"),
              { color: "text-weak" },
            ),
            !providers.error
              ? ui.button({
                text: t("provider.manage"),
                variant: "neutral",
                size: "normal",
                onPress: view.Handler(() => layout?.OpenSettings("providers")),
              })
              : undefined,
          ])

      return ui.col(
        { w: "full", h: "full", pad: 16, gap: 16, fill: "bg-base", scrollY: true },
        [
          renderHeader(t("provider.title"), t("provider.description")),
          ui.row({ gap: 8, wrap: true }, [
            ui.button({
              text: t("action.refresh"),
              icon: "refresh-cw",
              variant: "neutral",
              size: "normal",
              loading: providers.loading,
              onPress: view.Handler(async () => refreshProviders(true, serverID)),
            }),
            ui.button({
              text: t("provider.manage"),
              variant: "ghost",
              size: "normal",
              onPress: view.Handler(() => layout?.OpenSettings("providers")),
            }),
          ]),
          renderError(providers.error),
          accounts.length > 0
            ? ui.text(t("provider.accountCount", { count: accounts.length }), { color: "text-weak" })
            : undefined,
          body,
        ],
      )
    },
  )
  }

  const providerOptionIDs = (accounts) => [...new Set(
    (accounts || []).map((account) => normalizeProviderID(account?.providerID)).filter(Boolean),
  )]

  const allProvidersExcluded = (accounts, preferences) => {
    const ids = providerOptionIDs(accounts)
    return ids.length > 0
      && ids.every((id) => preferences.excludedProviderIDs.includes(id))
  }

  const providerSelected = (account, preferences) => {
    const id = normalizeProviderID(account?.providerID)
    return !id || !preferences.excludedProviderIDs.includes(id)
  }

  const visibleComposerAccounts = (accounts, preferences) => {
    const selected = new Map()
    for (const account of accounts || []) {
      if (!account?.active || !providerSelected(account, preferences)) continue
      const id = normalizeProviderID(account.providerID)
        || normalizeProviderID(account.providerName)
        || "openai"
      if (!selected.has(id)) selected.set(id, account)
    }
    return [...selected.values()]
  }

  const providerName = (account) =>
    account?.providerName || account?.providerID || t("provider.unknown")

  const quotaSummaryTone = (accounts) => {
    const remaining = (accounts || [])
      .flatMap((account) => quotaWindows(account).map((window) => window.remaining))
      .filter(Number.isFinite)
    return remaining.length ? quotaTone(Math.min(...remaining)) : "accent"
  }

  const composerPillView = (props) => {
    const session = resolveSession(props?.sessionId)
    const serverID = session?.serverId
    if (!serverID) {
      return {
        label: t("provider.unavailable"),
        icon: "chart-column",
        tone: "warning",
        title: t("provider.unavailableEmpty"),
      }
    }
    const providers = providerStateFor(serverID)
    if (!providers.accounts && !providers.error && !providers.loading) {
      void refreshProviders(false, serverID)
    }
    if (providers.loading && !providers.accounts) {
      return {
        label: t("state.loading"),
        icon: "chart-column",
        tone: "warning",
        title: t("provider.title"),
      }
    }
    if (providers.error && !providers.accounts) {
      return {
        label: t("provider.unavailable"),
        icon: "chart-column",
        tone: "warning",
        title: `${t("provider.title")} — ${t("provider.unavailableEmpty")}`,
      }
    }
    const accounts = providers.accounts || []
    if (accounts.length === 0) {
      return {
        label: t("provider.empty"),
        icon: "chart-column",
        tone: "warning",
        title: t("provider.empty"),
      }
    }

    const preferences = providerPreferences()
    if (allProvidersExcluded(accounts, preferences)) return undefined
    const visible = visibleComposerAccounts(accounts, preferences)
    if (visible.length === 0) {
      return {
        label: t("provider.noActiveAccounts"),
        icon: "chart-column",
        tone: "warning",
        title: t("provider.noActiveAccounts"),
      }
    }
    const details = visible.map((account) => `${providerName(account)} ${accountQuotaText(account)}`)
    const more = visible.length > 1
      ? ` ${t("provider.summary.more", { count: visible.length - 1 })}`
      : ""
    return {
      label: `${details[0]}${more}`,
      icon: "chart-column",
      tone: providers.error ? "warning" : quotaSummaryTone(visible),
      title: `${t("provider.title")} — ${details.join(" · ")}${providers.error ? ` — ${t("provider.unavailableEmpty")}` : ""}`,
    }
  }

  const quotaPopoverAccountRow = (account, index, accounts, providers, serverID, view, session) =>
    ui.col(
      { key: `quota-popover-${account?.id || index}`, gap: 8 },
      [
        ui.row({ gap: 12, align: "center", justify: "between", wrap: true, py: 8 }, [
          ui.col({ gap: 3, grow: 1, minW: 120 }, [
            ui.text(providerName(account), { color: "text-strong", weight: "medium" }),
            ui.text(`${accountQuotaDetails(account)} · ${providerStatusText(account)}`, {
              color: "text-weak",
            }),
          ]),
          canActivateCredential(account)
            ? ui.button({
              text: t("provider.useAccount"),
              icon: "key",
              variant: "neutral",
              size: "small",
              loading: providers.activatingIDs.has(account.id),
              disabled: providers.activatingIDs.size > 0,
              onPress: view.Handler(() => activateProviderAccount(serverID, account)),
            })
            : undefined,
          recoveryButton(account, providers, serverID, view, session),
        ]),
        ...(index < accounts.length - 1 ? [ui.divider()] : []),
      ],
    )

  const renderComposerMenu = (view, props) => {
    const session = resolveSession(props?.sessionId)
    const serverID = session?.serverId
    if (!serverID) {
      return ui.text(t("provider.unavailableEmpty"), { color: "text-weak", role: "status" })
    }
    const providers = providerStateFor(serverID)
    if (!providers.accounts && !providers.error && !providers.loading) {
      void refreshProviders(false, serverID)
    }
    return view.Memo(
      `provider-quota-popover-${serverID}`,
      changed.Version(),
      () => {
        const accounts = providers.accounts || []
        const selected = accounts.filter((account) =>
          providerSelected(account, providerPreferences()),
        )
        const rows = selected.map((account, index) =>
          quotaPopoverAccountRow(account, index, selected, providers, serverID, view, session),
        )
        return ui.col({ w: "full", gap: 12, pad: 12 }, [
          ui.row({ gap: 8, align: "center", justify: "between", wrap: true }, [
            ui.text(t("provider.title"), { color: "text-strong", weight: "medium" }),
            ui.button({
              text: t("action.refresh"),
              icon: "refresh-cw",
              variant: "ghost",
              size: "small",
              loading: providers.loading,
              onPress: view.Handler(() => refreshProviders(true, serverID)),
            }),
          ]),
          providers.error
            ? ui.text(t("provider.unavailableEmpty"), { color: "status-danger", role: "alert" })
            : undefined,
          providers.loading && accounts.length === 0
            ? ui.row({ gap: 8, align: "center" }, [
              ui.loader({ label: t("state.loading") }),
              ui.text(t("state.loading"), { color: "text-weak", role: "status" }),
            ])
            : undefined,
          !providers.loading && !providers.error && accounts.length === 0
            ? ui.col({ gap: 8 }, [
              ui.text(t("provider.empty"), { color: "text-weak", role: "status" }),
              ui.button({
                text: t("provider.manage"),
                variant: "neutral",
                size: "normal",
                onPress: view.Handler(() => layout?.OpenSettings("providers")),
              }),
            ])
            : undefined,
          accounts.length > 0 && rows.length > 0
            ? ui.col({ gap: 0 }, rows)
            : undefined,
          accounts.length > 0 && rows.length === 0
            ? ui.text(t("provider.noActiveAccounts"), { color: "text-weak", role: "status" })
            : undefined,
        ])
      },
    )
  }

  const renderBottomQuota = (view, props) => {
    const routed = sessions?.Routed?.()
    const serverID = !routed
      ? "local"
      : typeof routed.serverId === "string" && routed.serverId.trim()
        ? routed.serverId
        : undefined
    if (!serverID) {
      return ui.text(t("provider.unavailableEmpty"), {
        color: "text-weak",
        role: "status",
        label: t("provider.title"),
      })
    }
    const providers = providerStateFor(serverID)
    if (!providers.accounts && !providers.error && !providers.loading) {
      void refreshProviders(false, serverID)
    }
    const narrow = Number.isFinite(props?.width) && props.width < 520
    return view.Memo(
      `provider-bottom-summary-${serverID}`,
      changed.Version(),
      () => {
        const accounts = providers.accounts || []
        if (providers.loading && !providers.accounts) {
          return ui.row({ gap: 8, align: "center", px: 12, py: 8, role: "status" }, [
            ui.loader({ label: t("state.loading") }),
            ui.text(t("state.loading"), { color: "text-weak" }),
          ])
        }
        if (providers.error && !providers.accounts) {
          return ui.text(t("provider.unavailableEmpty"), {
            color: "text-weak",
            role: "status",
            label: t("provider.title"),
          })
        }
        if (accounts.length === 0) {
          return ui.text(t("provider.empty"), {
            color: "text-weak",
            role: "status",
            label: t("provider.title"),
          })
        }
        const sorted = accounts.slice().sort((left, right) => {
          const leftValues = quotaWindows(left).map((window) => window.remaining).filter(Number.isFinite)
          const rightValues = quotaWindows(right).map((window) => window.remaining).filter(Number.isFinite)
          return (leftValues.length ? Math.min(...leftValues) : Infinity)
            - (rightValues.length ? Math.min(...rightValues) : Infinity)
        })
        const rows = sorted.map((account, index) => ui.row({
          key: `bottom-quota-${account?.id || index}`,
          gap: 6,
          align: "center",
          wrap: true,
        }, [
          ui.text(providerName(account), { color: "text-strong", weight: "medium" }),
          ui.text(accountQuotaDetails(account), {
            color: quotaTone(
              quotaWindows(account).map((window) => window.remaining).filter(Number.isFinite)
                .sort((a, b) => a - b)[0],
            ) === "danger"
              ? "status-danger"
              : "text-weak",
            tabular: true,
          }),
        ]))
        return ui.col(
          {
            w: "full",
            gap: 8,
            px: 12,
            py: 8,
            minH: 0,
            maxH: Number.isFinite(props?.height) && props.height > 0 ? props.height : undefined,
            scrollY: true,
            role: "status",
            label: t("provider.title"),
          },
          [
            ui.text(
              providers.error ? t("provider.unavailableEmpty") : t("provider.title"),
              { color: providers.error ? "status-warning" : "text-weak" },
            ),
            narrow
              ? ui.col({ w: "full", gap: 8 }, rows)
              : ui.row({ w: "full", gap: 12, wrap: true }, rows),
          ],
        )
      },
    )
  }

  const storagePanel = (view) => view.Memo(
    "storage",
    changed.Version(),
    () => {
      const snapshot = state.storage.snapshot
      const categories = (snapshot?.categories || [])
        .slice()
        .sort((a, b) => b.bytes - a.bytes)
        .slice(0, 6)
      const categoryRows = categories.map((category, index) => ui.col(
        { key: `storage-${category.id}`, gap: 8 },
        [
          ui.row(
            { gap: 12, align: "center", justify: "between", wrap: true, py: 8 },
            [
              ui.col({ gap: 3, grow: 1, minW: 120 }, [
                ui.text(t(`storage.category.${category.id}`), { color: "text-strong" }),
                ui.text(t("storage.files", { count: category.fileCount }), { color: "text-weak" }),
              ]),
              ui.text(formatBytes(category.bytes), { color: "text-base" }),
            ],
          ),
          ...(index < categories.length - 1 ? [ui.divider()] : []),
        ],
      ))
      const emptyBody = ui.text(
        state.storage.error ? t("storage.unavailableEmpty") : t("storage.empty"),
        { color: "text-weak" },
      )

      return ui.col(
        { w: "full", h: "full", pad: 16, gap: 16, fill: "bg-base", scrollY: true },
        [
          renderHeader(t("storage.title"), t("storage.description")),
          ui.button({
            text: t("action.refresh"),
            icon: "refresh-cw",
            variant: "neutral",
            size: "normal",
            loading: state.storage.loading,
            onPress: view.Handler(async () => refreshStorage(true)),
          }),
          renderError(state.storage.error),
          snapshot
            ? ui.col({ gap: 12 }, [
              ui.frame(
                { pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" },
                [
                  ui.text(t("storage.pluginCache"), { color: "text-weak" }),
                  ui.text(formatBytes(snapshot.pluginCacheBytes), {
                    size: 20,
                    weight: "semibold",
                    color: "text-strong",
                  }),
                ],
              ),
              snapshot.scannedAt
                ? ui.text(
                  t("storage.scannedAt", { time: i18n.Date(snapshot.scannedAt, "dateTime") }),
                  { color: "text-weaker" },
                )
                : undefined,
              ui.text(t("storage.breakdown"), { color: "text-strong", weight: "medium" }),
              ...(snapshot.incomplete
                ? [ui.text(t("storage.incomplete"), { color: "status-warning", role: "status" })]
                : []),
              ...categoryRows,
              ...(categories.length === 0 ? [emptyBody] : []),
            ])
            : ui.col({ gap: 8 }, [
              emptyBody,
              ...(state.storage.loading ? [ui.loader({ label: t("state.loading") })] : []),
            ]),
        ],
      )
    },
  )

  const featureCard = (title, description, buttonText, icon, panelId, view, summary) =>
    ui.frame(
      { pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" },
      [
        ui.row({ gap: 8, align: "center" }, [
          ui.icon(icon, { size: 16, color: "icon-weak" }),
          ui.text(title, { color: "text-strong", weight: "medium" }),
        ]),
        ui.text(description, { color: "text-weak" }),
        summary ? ui.text(summary, { color: "text-weaker" }) : undefined,
        ui.button({
          text: buttonText,
          variant: "neutral",
          size: "normal",
          onPress: view.Handler(() => panelOpen(panelId)),
        }),
      ],
    )

  const overviewPanel = (view) => view.Memo(
    "overview",
    changed.Version(),
    () => {
      const providerSummary = state.providers.accounts
        ? t("provider.accountCount", { count: state.providers.accounts.length })
        : state.providers.error
          ? t("state.unavailable")
          : state.providers.loading
            ? t("state.loading")
            : t("state.notLoaded")
      const storageSummary = state.storage.snapshot
        ? t("storage.pluginCacheSummary", { size: formatBytes(state.storage.snapshot.pluginCacheBytes) })
        : state.storage.error
          ? t("state.unavailable")
          : state.storage.loading
            ? t("state.loading")
            : t("state.notLoaded")

      return ui.col(
        { w: "full", h: "full", pad: 16, gap: 16, fill: "bg-base", scrollY: true },
        [
          ui.col({ gap: 4 }, [
            ui.text(t("app.title"), { size: 22, weight: "semibold", color: "text-strong", role: "heading" }),
            ui.text(t("app.description"), { color: "text-weak" }),
          ]),
          ui.row({ gap: 8, wrap: true }, [
            ui.button({
              text: t("action.settings"),
              icon: "settings",
              variant: "ghost",
              size: "normal",
              onPress: view.Handler(settingsOpen),
            }),
          ]),
          ui.text(t("overview.features"), { color: "text-strong", weight: "medium" }),
          featureCard(
            t("provider.title"),
            t("provider.shortDescription"),
            t("action.open"),
            "chart-column",
            PANEL.providers,
            view,
            providerSummary,
          ),
          featureCard(
            t("storage.title"),
            t("storage.shortDescription"),
            t("action.open"),
            "database",
            PANEL.storage,
            view,
            storageSummary,
          ),
          featureCard(
            t("prompts.title"),
            t("prompts.shortDescription"),
            t("action.open"),
            "calendar",
            PANEL.prompts,
            view,
          ),
          featureCard(
            t("meetings.title"),
            t("meetings.shortDescription"),
            t("action.open"),
            "messages-square",
            PANEL.meetings,
            view,
          ),
          featureCard(
            t("import.title"),
            t("import.shortDescription"),
            t("action.open"),
            "folder-input",
            PANEL.import,
            view,
          ),
          ui.text(t("overview.privacy"), { color: "text-weaker" }),
        ],
      )
    },
  )

  const addPanel = (id, titleKey, descriptionKey, icon, order, render, onFocus) => {
    ctx.AddPanel({
      id,
      title: t(titleKey),
      description: t(descriptionKey),
      icon,
      order,
      render,
      ...(onFocus ? { onFocus } : {}),
    })
  }

  addPanel(
    PANEL.overview,
    "nav.overview",
    "nav.overviewDescription",
    "layout-dashboard",
    10,
    overviewPanel,
    () => {
      void refreshProviders(false)
      void refreshStorage(false)
    },
  )
  addPanel(
    PANEL.providers,
    "provider.title",
    "provider.description",
    "chart-column",
    20,
    providerPanel,
    (props) => {
      const hasSessionID = typeof props?.sessionId === "string" && props.sessionId.length > 0
      const session = hasSessionID ? resolveSession(props.sessionId) : undefined
      if (hasSessionID && !session) return
      void loadFailoverPolicies()
      void refreshProviders(false, session?.serverId || "local")
    },
  )
  addPanel(
    PANEL.storage,
    "storage.title",
    "storage.description",
    "database",
    30,
    storagePanel,
    () => void refreshStorage(false),
  )
  const commands = [
    [PANEL.overview, "command.open", undefined],
    [PANEL.providers, "command.providers", "ctrl+alt+q"],
    [PANEL.storage, "command.storage", undefined],
    [PANEL.import, "command.import", undefined],
  ]
  for (const [panelId, titleKey, bind] of commands) {
    const id = `open-${panelId}`
    ctx.AddCommand({
      id,
      title: t(titleKey),
      bind,
      section: "navigation",
      run: () => panelOpen(panelId),
    })
  }

  const sessionPanelItems = [
    { id: "open-toolkit", panelId: PANEL.overview, titleKey: "menu.openToolkit", order: 10, icon: "layout-dashboard", bind: "opencode-toolkit.open-overview" },
    { id: "open-provider-usage", panelId: PANEL.providers, titleKey: "menu.openProviders", order: 20, icon: "chart-column", bind: "opencode-toolkit.open-provider-usage" },
    { id: "open-storage", panelId: PANEL.storage, titleKey: "menu.openStorage", order: 30, icon: "database", bind: "opencode-toolkit.open-storage" },
    { id: "open-scheduled-prompts", panelId: PANEL.prompts, titleKey: "menu.openScheduledPrompts", order: 40, icon: "calendar" },
    { id: "open-saved-prompts-manager", panelId: PANEL.savedPrompts, titleKey: "menu.manageSavedPrompts", order: 50, icon: "bookmark" },
  ]
  for (const item of sessionPanelItems) {
    ctx.AddMenuItem({
      menu: "session.panel",
      id: item.id,
      title: t(item.titleKey),
      order: item.order,
      icon: item.icon,
      keybind: item.bind,
      primary: true,
      run: (sessionId) => panelOpen(item.panelId, sessionId),
    })
  }

  composerContribution = ctx.AddComposerPill({
    id: "provider-usage",
    order: 20,
    show: composerPillView,
    renderMenu: renderComposerMenu,
  })

  bottomQuotaContribution = ctx.AddSlot({
    id: "provider-quota-summary",
    at: "window.bottom",
    order: 20,
    render: renderBottomQuota,
  })

  ctx.AddCommand({
    id: "move-session",
    title: t("menu.moveSession"),
    bind: "mod+shift+m",
    section: "session",
    requiresSession: true,
    enabled: () => Boolean(sessions?.Routed?.()),
    run: () => {
      const session = sessions?.Routed?.()
      if (session) return chooseProject(session)
    },
  })

  locationMenuContribution = ctx.AddSlot({
    id: "move-session-header",
    at: "session.header",
    order: 20,
    render: (view, props) => {
      if (!props?.active || !props.sessionId) return undefined
      const session = resolveSession(props.sessionId)
      if (!session) return undefined
      return props.compact
        ? ui.iconButton({
          key: "move-session-header",
          label: t("menu.moveSession"),
          icon: "folder",
          variant: "ghost",
          size: "small",
          onPress: view.Handler(() => void chooseProject(session)),
        })
        : ui.button({
          key: "move-session-header",
          text: t("menu.moveSession"),
          icon: "folder",
          variant: "ghost",
          size: "small",
          onPress: view.Handler(() => void chooseProject(session)),
        })
    },
  })

  locationPopoverContribution = ctx.AddPopover({
    id: "move-session-projects",
    title: t("menu.moveSession"),
    width: 300,
    render: (view, props) => {
      const session = resolveSession(props?.data?.sessionId)
      if (!session) {
        return ui.text(t("state.serverUnavailable"), { color: "text-weak", role: "status" })
      }
      const key = projectKey(session)
      if (!projectLists.has(key)) void loadProjects(session)
      return view.Memo(`move-session-project-list-${key}`, changed.Version(), () => {
        const current = projectLists.get(key)
        const targets = current?.status === "ready"
          ? projectTargets(current.projects, session)
          : []
        return ui.col({ w: "full", gap: 8, pad: 12 }, [
          current?.status === "loading"
            ? ui.row({ gap: 8, align: "center" }, [
              ui.loader({ label: t("menu.loadingProjects") }),
              ui.text(t("menu.loadingProjects"), { color: "text-weak", role: "status" }),
            ])
            : undefined,
          current?.status === "error"
            ? ui.col({ gap: 8 }, [
              ui.text(t("menu.projectsFailed"), { color: "status-danger", role: "alert" }),
              ui.button({
                text: t("action.refresh"),
                icon: "refresh-cw",
                variant: "neutral",
                size: "normal",
                onPress: view.Handler(() => loadProjects(session, true)),
              }),
            ])
            : undefined,
          current?.status === "ready" && targets.length === 0
            ? ui.text(t("menu.noProjects"), { color: "text-weak", role: "status" })
            : undefined,
          ...(current?.status === "ready"
            ? targets.map((target) => ui.button({
              key: `move-target-${target.directory}`,
              text: target.label,
              icon: "folder",
              variant: "ghost",
              size: "normal",
              disabled: movingSessions.has(key),
              onPress: view.Handler(() => moveToProject(session, target.directory)),
            }))
            : []),
        ])
      })
    },
  })

  ctx.AddSlot({
    id: "move-session-location-menu",
    at: "session.location.menu",
    render: (view, props) => {
      if (!props?.sessionId) return undefined
      const session = resolveSession(props.sessionId)
      if (!session) return undefined
      const key = projectKey(session)
      if (props.shown === false) {
        locationMenuOpen.delete(key)
      } else if (props.shown === true) {
        if (!locationMenuOpen.has(key)) {
          locationMenuOpen.add(key)
          void loadProjects(session, true)
        }
      } else if (!projectLists.has(key)) {
        void loadProjects(session)
      }
      const current = projectLists.get(key)
      return ui.flyoutRow({
        key: `move-session-location-${key}`,
        text: t("menu.moveSession"),
        icon: "folder",
        popover: "move-session-projects",
        props: { sessionId: session.id },
        alert: current?.status === "error",
      })
    },
  })

  ctx.AddSettingsPage({
    id: "toolkit",
    title: t("settings.title"),
    description: t("settings.description"),
    icon: "settings",
    render: (view) => view.Memo(
      "settings",
      changed.Version(),
      () => ui.col(
        { w: "full", gap: 16 },
        [
          ui.settingsList(
            { w: "full" },
            [
              ui.settingsRow(
                {
                  id: "provider-usage",
                  title: t("provider.title"),
                  description: t("settings.providersDescription"),
                },
                ui.button({
                  text: t("action.open"),
                  variant: "neutral",
                  size: "normal",
                  onPress: view.Handler(() => panelOpen(PANEL.providers)),
                }),
              ),
              ui.settingsRow(
                {
                  id: "storage",
                  title: t("storage.title"),
                  description: t("settings.storageDescription"),
                },
                ui.button({
                  text: t("action.open"),
                  variant: "neutral",
                  size: "normal",
                  onPress: view.Handler(() => panelOpen(PANEL.storage)),
                }),
              ),
              ui.settingsRow(
                {
                  id: "guided-import",
                  title: t("import.title"),
                  description: t("import.notReady"),
                },
                ui.button({
                  text: t("action.open"),
                  variant: "neutral",
                  size: "normal",
                  onPress: view.Handler(() => panelOpen(PANEL.import)),
                }),
              ),
            ],
          ),
          ui.text(t("settings.capabilityNote"), { color: "text-weak" }),
        ],
      ),
    ),
  })

  const connectServerEvents = (prefix, callback) => {
    try {
      const signal = server?.OnEvent?.(prefix, { server: "*" })
      const connection = signal?.Connect?.(callback)
      if (connection) connections.push(connection)
    } catch {
      // Event streams are optional; initial, periodic and manual refresh remain available.
    }
  }
  connectServerEvents("session.", (event) => {
    if (
      event?.type !== "session.idle"
      && event?.type !== "session.execution.succeeded"
    ) return
    const serverID = event.serverId
    if (typeof serverID !== "string" || !serverID.trim()) return
    const previous = providerEventTimers.get(serverID)
    if (previous !== undefined) clearTimeout(previous)
    providerEventTimers.set(serverID, setTimeout(() => {
      providerEventTimers.delete(serverID)
      void refreshProviders(true, serverID)
    }, 1_200))
  })
  connectServerEvents("credential.", (event) => {
    if (event?.type !== "credential.switched" && event?.type !== "credential.updated") return
    const serverID = event.serverId
    if (typeof serverID !== "string" || !serverID.trim()) return
    const timer = providerEventTimers.get(serverID)
    if (timer !== undefined) {
      clearTimeout(timer)
      providerEventTimers.delete(serverID)
    }
    void refreshProviders(true, serverID)
  })
  if (typeof setInterval === "function") {
    providerPollTimer = setInterval(() => {
      for (const [serverID, providers] of providersByServer) {
        if (providers.requested) void refreshProviders(true, serverID)
      }
    }, 120_000)
  }
  try {
    const connection = ctx.Disposing?.Connect?.(() => {
      stopped = true
      if (providerPollTimer !== undefined) clearInterval(providerPollTimer)
      for (const timer of providerEventTimers.values()) clearTimeout(timer)
      providerEventTimers.clear()
      for (const item of connections) item?.Disconnect?.()
    })
    if (connection) connections.push(connection)
  } catch {
    // The host disconnects signals when the window half is disposed.
  }
}

module.exports = plugin.defineWindow(setupWindow)
