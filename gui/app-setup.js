"use strict"

const nativeClient = require("./native-client")
const storageHelper = require("./storage-helper")
const scheduledRuntime = require("./runtime/scheduled-prompts/main")

const TASKS_KEY = "scheduled-tasks.v1"
const MEETING_SETTINGS_KEY = "meeting-capture.settings.v1"
const PROVIDER_PREFERENCES_KEY = "provider-usage.excluded-providers.v1"
const IMPORT_MARKER_KEY = "legacy-import.v1"
const DEFAULT_MEETING_SETTINGS = Object.freeze({
  audioHelperPath: "",
  sttHelperPath: "",
  sttModel: "",
  retentionDays: 7,
  promptRefs: {},
  armed: false,
})
const MAX_HELPER_TIMEOUT_SECONDS = 300

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function failure(code) {
  const safeCode = typeof code === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(code)
    ? code
    : "unavailable"
  return Object.assign(new Error(`Toolkit local operation failed (${safeCode}).`), { code: safeCode })
}

function requiredObject(value, code = "invalid-input") {
  if (!isRecord(value)) throw failure(code)
  return value
}

function explicitPath(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 32_768 || value.includes("\0")) {
    throw failure("unsafe-path")
  }
  return value.trim()
}

function getStoreValue(store, name, initialValue) {
  try {
    if (typeof store?.Value !== "function") return undefined
    const value = store.Value(name, initialValue)
    return value && typeof value.Get === "function" && typeof value.Set === "function"
      ? value
      : undefined
  } catch {
    return undefined
  }
}

function getStoreMemory(store, name, initialValue) {
  try {
    if (typeof store?.Memory !== "function") return undefined
    const value = store.Memory(name, initialValue)
    return value && typeof value.Get === "function" && typeof value.Set === "function"
      ? value
      : undefined
  } catch {
    return undefined
  }
}

function readStore(value, fallback) {
  try {
    return value?.Get?.() ?? fallback
  } catch {
    throw failure("store-unavailable")
  }
}

function isDefaultMeetingSettings(value) {
  if (!isRecord(value)) return false
  if (isRecord(value.settings) && Object.keys(value).some((key) => key !== "settings")) return false
  const settings = isRecord(value.settings) ? value.settings : value
  if (!isRecord(settings)) return false
  const allowed = new Set([
    "audioHelperPath", "sttHelperPath", "sttModel", "retentionDays", "promptRefs", "armed",
  ])
  if (Object.keys(settings).some((key) => !allowed.has(key))) return false
  return settings.audioHelperPath === DEFAULT_MEETING_SETTINGS.audioHelperPath
    && settings.sttHelperPath === DEFAULT_MEETING_SETTINGS.sttHelperPath
    && settings.sttModel === DEFAULT_MEETING_SETTINGS.sttModel
    && settings.retentionDays === DEFAULT_MEETING_SETTINGS.retentionDays
    && settings.armed === false
    && isRecord(settings.promptRefs)
    && Object.keys(settings.promptRefs).length === 0
}

function isDefaultProviderPreferences(value) {
  return isRecord(value)
    && Array.isArray(value.excludedProviderIDs)
    && value.excludedProviderIDs.length === 0
    && Object.keys(value).every((key) => key === "excludedProviderIDs")
}

function importPaths(input) {
  const value = requiredObject(input)
  return Object.freeze({
    sourcePath: explicitPath(value.sourcePath),
    databasePath: explicitPath(value.databasePath),
    backupPath: explicitPath(value.backupPath),
  })
}

function samePaths(left, right) {
  return Boolean(left && right)
    && left.sourcePath === right.sourcePath
    && left.databasePath === right.databasePath
    && left.backupPath === right.backupPath
}

function summaryOnly(result) {
  const counts = isRecord(result.counts) ? { ...result.counts } : {}
  const integratedState = result.sources?.integratedState
  const scheduledTasks = integratedState?.scheduledTasks
  if (scheduledTasks?.status === "present" && Number.isSafeInteger(scheduledTasks.count)) {
    counts.tasks = scheduledTasks.count
  } else if (scheduledTasks?.status === "missing") {
    counts.tasks = 0
  }
  const meetingSettings = integratedState?.meetingSettings
  if (meetingSettings?.status === "present") counts.meetingSettings = 1
  else if (meetingSettings?.status === "missing") counts.meetingSettings = 0
  const providerUsage = integratedState?.providerUsage
  if (providerUsage?.status === "present" && Number.isSafeInteger(providerUsage.count)) {
    counts.providerPreferences = providerUsage.count
  } else if (providerUsage?.status === "missing") {
    counts.providerPreferences = 0
  }
  return {
    ok: true,
    operation: "import",
    status: result.status,
    counts,
    ...(typeof result.fingerprint === "string" ? { fingerprint: result.fingerprint } : {}),
  }
}

function cloneStoreValue(value) {
  try {
    return JSON.parse(JSON.stringify(value))
  } catch {
    throw failure("store-unavailable")
  }
}

function importedStateRows(value, scheduledSource, settingsSource, providerSource) {
  const state = isRecord(value) ? value : {}
  const tasksRow = state[TASKS_KEY]
  const settingsRow = state[MEETING_SETTINGS_KEY]
  const providerRow = state["plugin.opencode-toolkit.providerUsage"]
  if (scheduledSource.status === "present"
      ? !isRecord(tasksRow) || !Array.isArray(tasksRow.tasks)
        || tasksRow.tasks.length !== scheduledSource.count
      : tasksRow !== undefined) {
    throw failure("invalid-import-state")
  }
  if (settingsSource.status === "present"
      ? !isRecord(settingsRow) || !isRecord(settingsRow.settings)
      : settingsRow !== undefined) {
    throw failure("invalid-import-state")
  }
  if (providerSource.status === "present"
      ? !isRecord(providerRow) || !Array.isArray(providerRow.excludedProviderIDs)
        || providerRow.excludedProviderIDs.length !== providerSource.count
      : providerRow !== undefined) {
    throw failure("invalid-import-state")
  }
  if ((tasksRow !== undefined && Object.keys(tasksRow).some((key) => key !== "tasks"))
      || (settingsRow !== undefined && Object.keys(settingsRow).some((key) => key !== "settings"))
      || (providerRow !== undefined && Object.keys(providerRow).some((key) => key !== "excludedProviderIDs"))) {
    throw failure("invalid-import-state")
  }
  for (const key of Object.keys(state)) {
    if (![TASKS_KEY, MEETING_SETTINGS_KEY, "plugin.opencode-toolkit.providerUsage"].includes(key)) {
      throw failure("invalid-import-state")
    }
  }
  return { state, tasksRow, settingsRow, providerRow }
}

function sameStoreValue(left, right) {
  try {
    const stableJSON = (value) => {
      if (Array.isArray(value)) return `[${value.map(stableJSON).join(",")}]`
      if (isRecord(value)) {
        return `{${Object.keys(value).sort()
          .map((key) => `${JSON.stringify(key)}:${stableJSON(value[key])}`).join(",")}}`
      }
      return JSON.stringify(value)
    }
    return stableJSON(left) === stableJSON(right)
  } catch {
    return false
  }
}

function createAppSetup(dependencies = {}) {
  const loadClient = dependencies.loadClient ?? (() => import("@opencode/client"))
  const createNativeClient = dependencies.createNativeClient ?? nativeClient.createNativeClient
  const helperSource = dependencies.helperSource ?? storageHelper.script
  const runtime = dependencies.scheduledRuntime ?? scheduledRuntime

  return function setupApp(ctx) {
    const getService = (name) => {
      try {
        return ctx?.GetService?.(name)
      } catch {
        return undefined
      }
    }

    const contracts = getService("Contracts")
    if (!contracts || typeof contracts.Provide !== "function") {
      throw failure("contracts-unavailable")
    }
    const store = getService("Store")
    const app = getService("App")
    const process = getService("Process")
    const server = getService("Server")
    const servers = getService("Servers")
    const tasksValue = getStoreValue(store, TASKS_KEY, { tasks: [] })
    const meetingSettingsValue = getStoreValue(store, MEETING_SETTINGS_KEY, {
      settings: { ...DEFAULT_MEETING_SETTINGS, promptRefs: {} },
    })
    const providerPreferencesValue = getStoreValue(store, PROVIDER_PREFERENCES_KEY, {
      excludedProviderIDs: [],
    })
    const importMarkerValue = getStoreValue(store, IMPORT_MARKER_KEY, { imports: [] })
    const scheduledRunEventsValue = getStoreMemory(store, "scheduled-run-event.v1", { sequence: 0 })
    const pendingRecoverySummary = () => {
      const marker = readStore(importMarkerValue, { imports: [] })
      if (!isRecord(marker) || !Array.isArray(marker.imports)) return undefined
      const pending = marker.imports.filter((item) =>
        isRecord(item) && item.status === "pending")
      if (pending.length !== 1) return undefined
      return {
        sourceMatches: typeof latestPreview?.result?.fingerprint === "string"
          && pending[0].fingerprint === latestPreview.result.fingerprint,
        counts: isRecord(pending[0].counts) ? pending[0].counts : {},
      }
    }

    let disposed = false
    let scheduler
    let schedulerPromise
    let latestPreview
    let verifiedBackup
    let importing = false
    let scheduledMutations = 0
    const nativeClients = new Map()
    const contributions = []
    let disposingConnection

    const assertActive = () => {
      if (disposed) throw failure("app-disposed")
    }

    const runHelper = async (operation, extra = {}) => {
      assertActive()
      if (!process || typeof process.RunAsync !== "function") throw failure("process-unavailable")
      if (typeof helperSource !== "string" || helperSource.length === 0) throw failure("helper-unavailable")
      let pluginDataDir
      try {
        pluginDataDir = app?.PluginDataDir?.()
      } catch {
        throw failure("app-data-unavailable")
      }
      if (typeof pluginDataDir !== "string" || !pluginDataDir.trim()) {
        throw failure("app-data-unavailable")
      }

      const request = { operation, pluginDataDir, ...extra }
      let output
      try {
        output = await process.RunAsync({
          program: "node",
          args: ["-e", helperSource],
          stdin: JSON.stringify(request),
          timeout: MAX_HELPER_TIMEOUT_SECONDS,
          encoding: "utf8",
        })
      } catch {
        throw failure("process-unavailable")
      }
      if (!output || output.ok !== true || output.timedOut === true
          || (output.code !== undefined && output.code !== 0)
          || (typeof output.stderr === "string" && output.stderr.length > 0)) {
        throw failure(output?.timedOut === true ? "process-timeout" : "process-failed")
      }

      let result
      try {
        result = JSON.parse(output.stdout)
      } catch {
        throw failure("invalid-helper-response")
      }
      if (!isRecord(result)) throw failure("invalid-helper-response")
      if (result.ok !== true) {
        throw failure(typeof result.code === "string" ? result.code : "operation-failed")
      }
      return result
    }

    const localData = Object.freeze({
      prompts: Object.freeze({
        list: () => runHelper("prompt-list"),
        create: async (input) => runHelper("prompt-create", { draft: requiredObject(input) }),
        update: async (input) => {
          const value = requiredObject(input)
          return runHelper("prompt-update", {
            id: value.id,
            revision: value.revision,
            draft: value.draft,
          })
        },
        recordUse: async (input) => runHelper("prompt-record-use", { id: requiredObject(input).id }),
        delete: async (input) => {
          const value = requiredObject(input)
          return runHelper("prompt-delete", { id: value.id, revision: value.revision })
        },
      }),
      meetings: Object.freeze({
        listProjects: () => runHelper("project-list"),
        getProject: async (input) => runHelper("project-get", { key: requiredObject(input).projectKey }),
        saveProject: async (input) => runHelper("project-save", { project: requiredObject(input).project }),
        listMeetings: async (input) => runHelper("meeting-list", { projectKey: requiredObject(input).projectKey }),
        getMeeting: async (input) => {
          const value = requiredObject(input)
          return runHelper("meeting-get", { projectKey: value.projectKey, id: value.meetingId })
        },
        saveMeeting: async (input) => {
          const value = requiredObject(input)
          const meeting = requiredObject(value.meeting)
          if (typeof value.projectKey !== "string" || meeting.projectKey !== value.projectKey) {
            throw failure("invalid-input")
          }
          return runHelper("meeting-save", { meeting })
        },
        readDaily: async (input) => {
          const value = requiredObject(input)
          return runHelper("daily-read", { projectKey: value.projectKey, dateISO: value.dateISO })
        },
        appendDaily: async (input) => {
          const value = requiredObject(input)
          return runHelper("daily-append", {
            projectKey: value.projectKey,
            dateISO: value.dateISO,
            meetingId: value.meetingId,
            markdown: value.markdown,
          })
        },
        writeArtifact: async (input) => {
          const value = requiredObject(input)
          return runHelper("artifact-write", {
            projectKey: value.projectKey,
            meetingId: value.meetingId,
            name: value.name,
            content: value.content,
          })
        },
      }),
      import: Object.freeze({
        preview: async (input) => {
          const paths = importPaths(input)
          latestPreview = undefined
          verifiedBackup = undefined
          const result = await runHelper("preview", {
            sourceRoot: paths.sourcePath,
            databasePath: paths.databasePath,
          })
          latestPreview = { paths, result }
          const pendingRecovery = pendingRecoverySummary()
          if (pendingRecovery) result.pendingRecovery = pendingRecovery
          return result
        },
        backup: async (input) => {
          const paths = importPaths(input)
          if (!latestPreview || !samePaths(latestPreview.paths, paths)) throw failure("preview-required")
          verifiedBackup = undefined
          const result = await runHelper("backup", {
            sourceRoot: paths.sourcePath,
            databasePath: paths.databasePath,
            backupRoot: paths.backupPath,
          })
          if (result.fingerprint !== latestPreview.result.fingerprint) throw failure("backup-mismatch")
          return result
        },
        verify: async (input) => {
          const value = requiredObject(input)
          if (!latestPreview) throw failure("preview-required")
          const backupPath = explicitPath(value.backupPath)
          const databasePath = explicitPath(value.databasePath)
          if (backupPath !== latestPreview.paths.backupPath
              || databasePath !== latestPreview.paths.databasePath) {
            verifiedBackup = undefined
            throw failure("preview-required")
          }
          verifiedBackup = undefined
          const result = await runHelper("verify-backup", {
            sourceRoot: latestPreview.paths.sourcePath,
            databasePath,
            backupRoot: backupPath,
          })
          if (result.fingerprint !== latestPreview.result.fingerprint
              || typeof result.backupFingerprint !== "string") {
            throw failure("backup-mismatch")
          }
          verifiedBackup = {
            paths: latestPreview.paths,
            fingerprint: result.fingerprint,
            backupFingerprint: result.backupFingerprint,
          }
          return { valid: true, verified: true, fingerprint: result.fingerprint }
        },
        import: async (input) => {
          const value = requiredObject(input)
          const paths = importPaths(value)
          if (value.confirmed !== true) throw failure("confirmation-required")
          if (!latestPreview || !samePaths(latestPreview.paths, paths)) throw failure("preview-required")
          if (!verifiedBackup || !samePaths(verifiedBackup.paths, paths)
              || verifiedBackup.fingerprint !== latestPreview.result.fingerprint) {
            throw failure("backup-required")
          }
          if (latestPreview.result.status === "conflicts"
              || (Number.isSafeInteger(latestPreview.result.conflicts) && latestPreview.result.conflicts > 0)) {
            throw failure("conflict")
          }
          const fingerprint = latestPreview.result.fingerprint
          if (typeof fingerprint !== "string" || !/^sha256:[0-9a-f]{64}$/i.test(fingerprint)) {
            throw failure("invalid-helper-response")
          }

          if (!importMarkerValue) throw failure("store-unavailable")
          const marker = readStore(importMarkerValue, { imports: [] })
          if (!isRecord(marker) || !Array.isArray(marker.imports)) throw failure("store-conflict")
          const pendingImports = marker.imports.filter((item) =>
            isRecord(item) && item.status === "pending")
          if (pendingImports.length > 1) throw failure("store-conflict")
          const pendingImport = pendingImports[0]
          if (pendingImport && (
            pendingImport.fingerprint !== fingerprint
            || !Number.isSafeInteger(pendingImport.startedAt)
            || pendingImport.startedAt < 0
          )) {
            throw failure(pendingImport.fingerprint === fingerprint ? "store-conflict" : "import-in-progress")
          }
          if (pendingImport && marker.imports.some((item) =>
            isRecord(item) && item.status === "complete" && item.fingerprint === fingerprint)) {
            throw failure("store-conflict")
          }
          const previous = marker.imports.find((item) =>
            isRecord(item) && item.fingerprint === fingerprint && item.status === "complete")
          if (previous) {
            return {
              ok: true,
              operation: "import",
              status: "already-imported",
              counts: isRecord(previous.counts) ? previous.counts : {},
              fingerprint,
            }
          }

          const sourceState = latestPreview.result.sources?.integratedState
          const scheduledSource = sourceState?.scheduledTasks
          const settingsSource = sourceState?.meetingSettings
          const providerSource = sourceState?.providerUsage
          if (!isRecord(sourceState) || sourceState.status !== "ready"
              || !isRecord(scheduledSource) || !isRecord(settingsSource) || !isRecord(providerSource)
              || !["present", "missing"].includes(scheduledSource.status)
              || !["present", "missing"].includes(settingsSource.status)
              || !["present", "missing"].includes(providerSource.status)) {
            throw failure("invalid-helper-response")
          }
          if (scheduledSource?.status === "present"
              && (!Number.isSafeInteger(scheduledSource.count) || scheduledSource.count < 0)) {
            throw failure("invalid-helper-response")
          }
          if (providerSource?.status === "present"
              && (!Number.isSafeInteger(providerSource.count) || providerSource.count < 0)) {
            throw failure("invalid-helper-response")
          }
          if (importing || scheduledMutations > 0) throw failure("import-in-progress")

          importing = true
          try {
            const importAt = pendingImport ? pendingImport.startedAt : Date.now()
            if (!Number.isSafeInteger(importAt) || importAt < 0) throw failure("store-conflict")
            const preflight = await runHelper("read-import-state", {
              sourceRoot: paths.sourcePath,
              databasePath: paths.databasePath,
            })
            if (preflight.fingerprint !== fingerprint) throw failure("backup-mismatch")
            const { state, tasksRow, settingsRow, providerRow } = importedStateRows(
              preflight.state,
              scheduledSource,
              settingsSource,
              providerSource,
            )

            let importScheduler
            let tasksAlreadyApplied = false
            let settingsAlreadyApplied = false
            let providerAlreadyApplied = false
            if (tasksRow !== undefined && tasksRow.tasks.length > 0) {
              if (!tasksValue) throw failure("store-unavailable")
              importScheduler = await ensureScheduler()
              if (typeof importScheduler.validateImportTasks !== "function") {
                throw failure("invalid-import-state")
              }
              const currentTasks = readStore(tasksValue, undefined)
              tasksAlreadyApplied = Boolean(
                pendingImport
                && isRecord(currentTasks)
                && currentTasks.legacyImportFingerprint === fingerprint
                && currentTasks.legacyImportAt === importAt
                && typeof importScheduler.matchesImportedTasks === "function"
                && importScheduler.matchesImportedTasks(currentTasks.tasks, tasksRow.tasks, importAt),
              )
              if (!tasksAlreadyApplied
                  && (!isRecord(currentTasks) || !Array.isArray(currentTasks.tasks)
                    || currentTasks.tasks.length > 0
                    || Object.keys(currentTasks).some((key) => key !== "tasks")
                    || importScheduler.list().length > 0)) {
                throw failure("store-conflict")
              }
              try {
                importScheduler.validateImportTasks(tasksRow.tasks, {
                  allowExisting: tasksAlreadyApplied,
                  now: importAt,
                })
              } catch {
                throw failure("invalid-import-state")
              }
            }

            let importedMeetingSettings
            if (settingsRow !== undefined) {
              if (!meetingSettingsValue) throw failure("store-unavailable")
              importedMeetingSettings = {
                settings: { ...settingsRow.settings, armed: false },
              }
              const currentSettings = readStore(meetingSettingsValue, undefined)
              settingsAlreadyApplied = Boolean(
                pendingImport
                && sameStoreValue(currentSettings, importedMeetingSettings),
              )
              if (!settingsAlreadyApplied && !isDefaultMeetingSettings(currentSettings)) {
                throw failure("store-conflict")
              }
            }

            const importedProviderPreferences = providerRow === undefined
              ? undefined
              : { excludedProviderIDs: providerRow.excludedProviderIDs }
            if (providerRow !== undefined) {
              if (!providerPreferencesValue) throw failure("store-unavailable")
              const currentPreferences = readStore(providerPreferencesValue, undefined)
              providerAlreadyApplied = Boolean(
                pendingImport
                && sameStoreValue(currentPreferences, importedProviderPreferences),
              )
              if (!providerAlreadyApplied && !isDefaultProviderPreferences(currentPreferences)) {
                throw failure("store-conflict")
              }
            }

            const tasksNeedImport = Boolean(
              tasksRow !== undefined && tasksRow.tasks.length > 0 && !tasksAlreadyApplied,
            )
            const settingsNeedImport = settingsRow !== undefined && !settingsAlreadyApplied
            const providerNeedImport = providerRow !== undefined && !providerAlreadyApplied
            const previous = {
              tasks: tasksNeedImport
                ? cloneStoreValue(readStore(tasksValue, undefined))
                : undefined,
              settings: settingsNeedImport
                ? cloneStoreValue(readStore(meetingSettingsValue, undefined))
                : undefined,
              providerPreferences: providerNeedImport
                ? cloneStoreValue(readStore(providerPreferencesValue, undefined))
                : undefined,
              marker: cloneStoreValue(marker),
            }
            let taskWriteAttempted = false
            let settingsWriteAttempted = false
            let providerWriteAttempted = false
            let markerWriteAttempted = false
            let writtenTaskStore
            let writtenSettings
            let writtenProviderPreferences
            let pendingMarker
            let phase = "journal-write"
            try {
              const pendingEntry = pendingImport || {
                fingerprint,
                status: "pending",
                startedAt: importAt,
                counts: isRecord(latestPreview.result.counts) ? { ...latestPreview.result.counts } : {},
              }
              pendingMarker = {
                ...marker,
                imports: [
                  ...marker.imports.filter((item) =>
                    !(isRecord(item) && item.fingerprint === fingerprint)),
                  pendingEntry,
                ].slice(-50),
              }
              if (!pendingImport) {
                markerWriteAttempted = true
                importMarkerValue.Set(pendingMarker)
              }

              phase = "store-write"
              if (tasksNeedImport) {
                if (!importScheduler) throw failure("store-unavailable")
                taskWriteAttempted = true
                importScheduler.importTasks(tasksRow.tasks, fingerprint, importAt)
                writtenTaskStore = cloneStoreValue(readStore(tasksValue, undefined))
              }
              if (settingsNeedImport) {
                if (!meetingSettingsValue) throw failure("store-unavailable")
                settingsWriteAttempted = true
                meetingSettingsValue.Set(importedMeetingSettings)
                writtenSettings = cloneStoreValue(readStore(meetingSettingsValue, undefined))
              }
              if (providerNeedImport) {
                if (!providerPreferencesValue) throw failure("store-unavailable")
                providerWriteAttempted = true
                providerPreferencesValue.Set(importedProviderPreferences)
                writtenProviderPreferences = cloneStoreValue(readStore(providerPreferencesValue, undefined))
              }

              phase = "file-copy"
              const result = await runHelper("import", {
                sourceRoot: paths.sourcePath,
                databasePath: paths.databasePath,
                backupRoot: paths.backupPath,
                backupFingerprint: verifiedBackup.backupFingerprint,
                confirmed: true,
              })
              assertActive()
              if (result.fingerprint !== fingerprint
                  || JSON.stringify(result.state) !== JSON.stringify(state)) {
                throw failure("backup-mismatch")
              }

              const counts = isRecord(result.counts) ? result.counts : {}
              phase = "marker-write"
              markerWriteAttempted = true
              const currentMarker = readStore(importMarkerValue, undefined)
              const currentPending = isRecord(currentMarker) && Array.isArray(currentMarker.imports)
                ? currentMarker.imports.find((item) =>
                  isRecord(item) && item.status === "pending" && item.fingerprint === fingerprint)
                : undefined
              if (!currentPending || !sameStoreValue(currentPending, pendingEntry)) {
                throw failure("store-conflict")
              }
              const nextMarker = {
                ...currentMarker,
                imports: [
                  ...currentMarker.imports.filter((item) =>
                    !(isRecord(item) && item.fingerprint === fingerprint)),
                  { fingerprint, status: "complete", importedAt: Date.now(), counts },
                ].slice(-50),
              }
              importMarkerValue.Set(nextMarker)
              return summaryOnly(result)
            } catch (error) {
              let rollbackFailed = false
              if (providerWriteAttempted) {
                try {
                  if (!writtenProviderPreferences
                      || !sameStoreValue(readStore(providerPreferencesValue, undefined), writtenProviderPreferences)) {
                    rollbackFailed = true
                  } else {
                    providerPreferencesValue.Set(previous.providerPreferences)
                  }
                } catch {
                  rollbackFailed = true
                }
              }
              if (settingsWriteAttempted) {
                try {
                  if (!writtenSettings
                      || !sameStoreValue(readStore(meetingSettingsValue, undefined), writtenSettings)) {
                    rollbackFailed = true
                  } else {
                    meetingSettingsValue.Set(previous.settings)
                  }
                } catch {
                  rollbackFailed = true
                }
              }
              if (taskWriteAttempted) {
                try {
                  const currentTasks = readStore(tasksValue, undefined)
                  if (!writtenTaskStore || !sameStoreValue(currentTasks, writtenTaskStore)) {
                    rollbackFailed = true
                  } else {
                    importScheduler.restoreImportStore(previous.tasks)
                  }
                } catch {
                  rollbackFailed = true
                }
              }
              if (phase === "journal-write" && markerWriteAttempted) {
                try {
                  const currentMarker = readStore(importMarkerValue, undefined)
                  if (sameStoreValue(currentMarker, pendingMarker)) {
                    importMarkerValue.Set(previous.marker)
                  } else if (!sameStoreValue(currentMarker, previous.marker)) {
                    rollbackFailed = true
                  }
                } catch {
                  rollbackFailed = true
                }
              }
              if (rollbackFailed) throw failure("import-recovery-required")
              if (phase === "store-write" || phase === "marker-write" || phase === "file-copy") {
                throw failure("store-write-failed")
              }
              throw error
            }
          } finally {
            importing = false
          }
        },
      }),
    })

    const requireKnownServer = (serverID) => {
      if (typeof serverID !== "string" || !serverID.trim() || serverID.length > 256) {
        throw Object.assign(new Error("server endpoint unavailable"), { code: "session-unavailable" })
      }
      let list
      try {
        list = servers?.List?.()
      } catch {
        list = undefined
      }
      if (!Array.isArray(list) || !list.some((item) => item?.key === serverID)) {
        throw Object.assign(new Error("server endpoint unavailable"), { code: "session-unavailable" })
      }
      return serverID
    }

    const scheduleMutation = async (method, input) => {
      assertActive()
      if (importing) throw failure("import-in-progress")
      scheduledMutations += 1
      try {
        const activeScheduler = await ensureScheduler()
        if (importing) throw failure("import-in-progress")
        return await activeScheduler[method](input)
      } finally {
        scheduledMutations -= 1
      }
    }

    const scheduledContract = Object.freeze({
      list: async () => (await ensureScheduler()).list(),
      sessions: async (input) => (await ensureScheduler()).sessions(requiredObject(input)),
      savedPrompts: async () => (await ensureScheduler()).savedPrompts(),
      add: async (input) => scheduleMutation("add", input),
      update: async (input) => scheduleMutation("update", input),
      convertLegacy: async (input) => scheduleMutation("convertLegacy", requiredObject(input)),
      remove: async (input) => scheduleMutation("remove", requiredObject(input)),
      pause: async (input) => scheduleMutation("pause", requiredObject(input)),
      runNow: async (input) => scheduleMutation("runNow", requiredObject(input)),
    })

    async function ensureScheduler() {
      assertActive()
      if (scheduler) return scheduler
      if (!schedulerPromise) {
        schedulerPromise = Promise.resolve().then(() => loadClient()).catch(() => {
          throw failure("client-unavailable")
        }).then((loaded) => {
          assertActive()
          const clientFactory = loaded?.OpenCode?.make
          if (typeof clientFactory !== "function") throw failure("client-unavailable")
          if (!tasksValue || !store || !server || !servers) throw failure("store-unavailable")

          const makeServerClient = (serverID) => {
            const id = requireKnownServer(serverID)
            if (nativeClients.has(id)) return nativeClients.get(id)
            const adapter = createNativeClient({ clientFactory, server, serverID: id })
            const client = Object.assign({}, adapter.client, {
              rpc(contract) {
                if (contract?.id !== "provider-usage.usage") throw failure("rpc-unavailable")
                return {
                  failoverPrepareScheduled: async (input) => {
                    const response = await adapter.callPluginRpc(
                      "provider-usage.usage",
                      "failoverPrepareScheduled",
                      input,
                    )
                    if (!response?.ok || !isRecord(response.json)) throw failure("rpc-unavailable")
                    return response.json
                  },
                }
              },
            })
            nativeClients.set(id, client)
            return client
          }
          const endpoints = new Proxy(new Map(), {
            get(target, property) {
              if (property === "get") return (id) => makeServerClient(id)
              const value = Reflect.get(target, property, target)
              return typeof value === "function" ? value.bind(target) : value
            },
          })
          const taskStoreAdapter = runtime.scheduledTaskStorage({
            get value() {
              const current = readStore(tasksValue, { tasks: [] })
              return isRecord(current) && Array.isArray(current.tasks) ? current : { tasks: [] }
            },
            set(value) {
              if (!tasksValue) throw failure("store-unavailable")
              tasksValue.Set(value)
            },
          })
          const promptLibrary = {
            list: () => localData.prompts.list(),
            create: async (draft) => {
              const result = await localData.prompts.create(draft)
              if (!isRecord(result?.prompt)) throw failure("invalid-helper-response")
              return result.prompt
            },
          }
          scheduler = runtime.createScheduledPromptsMain({
            storage: taskStoreAdapter,
            endpoints,
            quotaGuard: runtime.createScheduledQuotaGuard(makeServerClient),
            promptLibrary,
            onRun: () => {
              if (!scheduledRunEventsValue) return
              try {
                const current = scheduledRunEventsValue.Get()
                const sequence = isRecord(current) && Number.isSafeInteger(current.sequence)
                  ? current.sequence
                  : 0
                scheduledRunEventsValue.Set({
                  sequence: sequence < Number.MAX_SAFE_INTEGER ? sequence + 1 : 1,
                })
              } catch {
                // The app/window bridge is best-effort; durable task history is authoritative.
              }
            },
            ...(dependencies.timers ? { timers: dependencies.timers } : {}),
            ...(dependencies.now ? { now: dependencies.now } : {}),
          })
          return scheduler
        }).finally(() => {
          schedulerPromise = undefined
        })
      }
      return schedulerPromise
    }

    contributions.push(contracts.Provide("opencode-toolkit.scheduled-prompts", scheduledContract))
    contributions.push(contracts.Provide("opencode-toolkit.local-data", localData))

    const dispose = () => {
      if (disposed) return
      disposed = true
      scheduler?.dispose()
      for (const contribution of contributions) {
        try {
          contribution?.Withdraw?.()
        } catch {
          // The host also withdraws app contributions when the half disposes.
        }
      }
      try {
        disposingConnection?.Disconnect?.()
      } catch {
        // The host owns signal cleanup when the app half goes away.
      }
    }
    try {
      disposingConnection = ctx?.Disposing?.Connect?.(dispose)
    } catch {
      disposingConnection = undefined
    }

    // Start the timer only after the lazy client is ready. A failed startup
    // remains retryable through the immediately available scheduled contract.
    void ensureScheduler().catch(() => {})
  }
}

function setupApp(ctx) {
  return createAppSetup()(ctx)
}

Object.assign(setupApp, { createAppSetup })
module.exports = setupApp
