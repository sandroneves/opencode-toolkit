"use strict"

const ui = require("@opencode/ui")

const PANEL = Object.freeze({
  scheduled: "prompts",
  saved: "saved-prompts",
  meetings: "meetings",
  import: "guided-import",
})

const MEETING_SETTINGS_KEY = "meeting-capture.settings.v1"
const DEFAULT_MEETING_SETTINGS = Object.freeze({
  audioHelperPath: "",
  sttHelperPath: "",
  sttModel: "",
  retentionDays: 7,
  promptRefs: {},
  armed: false,
})

const COPY = Object.freeze({
  "prompt.scheduled.title": "Scheduled prompts",
  "prompt.scheduled.description": "Create, review, and control local scheduled prompts.",
  "prompt.saved.title": "Saved prompts",
  "prompt.saved.description": "Manage reusable prompt text stored by this Toolkit app.",
  "meetings.title": "Meetings",
  "import.title": "Guided import",
  "prompt.meetings.description": "Review local project context, meeting notes, and capture settings.",
  "prompt.import.description": "Preview, back up, verify, and import existing Toolkit data.",
  "prompt.loading": "Loading local data…",
  "prompt.retry": "Retry",
  "prompt.unavailable": "This app contract is unavailable. Activate the Toolkit app integration, then retry.",
  "prompt.unsupported": "Unsupported in standalone mode. Open the full Toolkit app integration to continue.",
  "prompt.failed": "Could not load or save this local data. Nothing was sent to the OpenCode server. Retry.",
  "prompt.empty": "Nothing here yet.",
  "prompt.search": "Search by title or prompt",
  "prompt.allTags": "All tags",
  "prompt.tags": "Tags",
  "prompt.new": "New",
  "prompt.edit": "Edit",
  "prompt.delete": "Delete",
  "prompt.save": "Save",
  "prompt.cancelEdit": "Cancel edit",
  "prompt.title": "Title",
  "prompt.body": "Prompt",
  "prompt.tagList": "Comma-separated tags",
  "prompt.create": "Create prompt",
  "prompt.update": "Save changes",
  "prompt.recordUse": "Record use",
  "prompt.noUse": "No usage recorded.",
  "prompt.usage": "Usage history",
  "prompt.saved.issues": "{{count}} saved prompt file(s) need attention.",
  "prompt.deleteConfirmTitle": "Delete this prompt?",
  "prompt.deleteConfirmBody": "This permanently removes the selected local prompt.",
  "prompt.confirm": "Delete",
  "prompt.scheduled.empty": "No scheduled prompts match these filters.",
  "prompt.server": "Server",
  "prompt.session": "Target session",
  "prompt.scheduleType": "Schedule type",
  "prompt.interval": "Interval (minutes)",
  "prompt.onceAt": "Run once at (ISO date/time)",
  "prompt.scheduleInterval": "Repeat interval",
  "prompt.scheduleOnce": "One time",
  "prompt.destination": "Destination",
  "prompt.destinationTarget": "Target session",
  "prompt.destinationTask": "Task session",
  "prompt.destinationNew": "New session",
  "prompt.busyPolicy": "Busy session behavior",
  "prompt.busyQueue": "Queue",
  "prompt.busyIdle": "Run only when idle",
  "prompt.savedReference": "Saved prompt",
  "prompt.embeddedPrompt": "Prompt text (legacy tasks)",
  "prompt.formInvalid": "Complete the required fields and choose a valid schedule.",
  "prompt.runNow": "Run now",
  "prompt.retryNow": "Retry now",
  "prompt.pause": "Pause",
  "prompt.resume": "Resume",
  "prompt.convert": "Convert legacy prompt",
  "prompt.history": "Run history",
  "prompt.showHistory": "Show history",
  "prompt.hideHistory": "Hide history",
  "prompt.status": "Status",
  "prompt.active": "Active",
  "prompt.paused": "Paused",
  "prompt.done": "Done",
  "prompt.tag": "Tag filter",
  "prompt.project": "Project",
  "prompt.projectKey": "Project key",
  "prompt.projectTitle": "Project title",
  "prompt.client": "Client",
  "prompt.context": "Project context",
  "prompt.saveProject": "Save project",
  "prompt.chooseProject": "Choose a project",
  "prompt.noProjects": "No projects yet. Enter a key and save a project.",
  "prompt.meetings": "Meetings",
  "prompt.chooseMeeting": "Choose a meeting",
  "prompt.noMeetings": "No meetings are stored for this project.",
  "prompt.meetingTitle": "Meeting title",
  "prompt.meetingNotes": "Meeting notes",
  "prompt.saveMeeting": "Save meeting",
  "prompt.meetingStatus": "Meeting status",
  "prompt.captureSettings": "Meeting capture settings",
  "prompt.audioHelper": "Audio helper path",
  "prompt.sttHelper": "Speech-to-text helper path",
  "prompt.sttModel": "Speech-to-text model",
  "prompt.retention": "Retention days",
  "prompt.saveSettings": "Save capture settings",
  "prompt.captureArmed": "Capture is armed in saved settings.",
  "prompt.captureDisarmed": "Capture is disarmed in saved settings.",
  "prompt.settingsUnavailable": "Native meeting settings storage is unavailable.",
  "prompt.import.source": "Selected source path",
  "prompt.import.database": "Selected database path",
  "prompt.import.backup": "Selected backup path",
  "prompt.import.preview": "Preview selection",
  "prompt.import.makeBackup": "Create backup",
  "prompt.import.verifyBackup": "Verify backup",
  "prompt.import.start": "Import selected data",
  "prompt.import.previewFirst": "Preview the selected source and database before creating or verifying a backup.",
  "prompt.import.backupFirst": "Create or select a backup, then verify it before import.",
  "prompt.import.previewReady": "Preview ready. Review the summary before continuing.",
  "prompt.import.backupReady": "Backup created. Verify it before import.",
  "prompt.import.backupValid": "Backup verified and ready.",
  "prompt.import.backupInvalid": "The selected backup could not be verified. Choose or create another backup.",
  "prompt.import.confirmTitle": "Import this selected data?",
  "prompt.import.confirmBody": "The verified backup will be used. Imported scheduled tasks stay paused and meeting capture remains disarmed.",
  "prompt.import.backupScope": "The backup contains a full copy of the selected OpenCode database and copies of the selected Toolkit prompt and meeting files; meeting files may contain transcripts. It may include data unrelated to Toolkit. Store it securely; only verified Toolkit records are imported.",
  "prompt.import.pendingRecoveryMatched": "An interrupted import for this exact source was found. Verify its backup and confirm to retry; if destination data changed, the app will stop without overwriting it.",
  "prompt.import.pendingRecoveryBlocked": "A previous import is pending for different source data. Select the original source and database to resume it; importing another source is blocked to avoid mixed or duplicate data. If the original source cannot be recovered, stop and seek maintainer help; there is no safe in-app reset.",
  "prompt.import.standaloneUnavailable": "Import from the standalone scheduled-prompts plugin is unavailable until its identity and data schema are verified. Only verified Toolkit data can be imported.",
  "prompt.import.cancel": "Cancel",
  "prompt.import.confirm": "Confirm import",
  "prompt.import.paused": "Imported scheduled tasks stay paused and meeting capture remains disarmed.",
  "prompt.import.complete": "Import completed. Only the summary is shown here.",
  "prompt.import.noPreviewCounts": "No supported item counts were returned.",
  "prompt.import.nothing": "Nothing has been read, imported, or written.",
  "prompt.import.pathsRequired": "Enter the source, database, and backup paths selected for this import.",
  "prompt.import.confirmUnavailable": "The host confirmation dialog is unavailable, so import is blocked.",
  "prompt.summary.prompts": "Prompts",
  "prompt.summary.meetings": "Meetings",
  "prompt.summary.projects": "Projects",
  "prompt.summary.tasks": "Scheduled tasks",
  "prompt.summary.files": "Files",
  "prompt.summary.items": "Items",
  "prompt.summary.meetingFiles": "Meeting files",
  "prompt.summary.meetingDirectories": "Meeting folders",
  "prompt.summary.bytes": "File bytes",
  "prompt.summary.ignoredPromptFiles": "Ignored prompt files",
  "prompt.summary.databaseRows": "Toolkit database records",
  "prompt.summary.meetingSettings": "Meeting settings",
  "prompt.summary.providerPreferences": "Provider preferences",
  "prompt.summary.copied": "Copied",
  "prompt.summary.identical": "Already identical",
  "prompt.meetings.dailyTitle": "Today's register",
  "prompt.meetings.dailyLoading": "Loading today's register…",
  "prompt.meetings.dailyEmpty": "No entries have been added to today's register.",
  "prompt.meetings.dailyFailed": "Could not load today's register.",
  "prompt.meetings.dailyStale": "The register could not be refreshed. Showing the last saved version.",
  "prompt.meetings.dailyPerson": "Person",
  "prompt.meetings.dailyBucket": "Register section",
  "prompt.meetings.dailyItem": "Register entry",
  "prompt.meetings.dailyAppend": "Add to today's register",
  "prompt.meetings.dailyAppending": "Adding entry…",
  "prompt.meetings.dailySaved": "Entry added to today's register.",
  "prompt.meetings.dailyRequired": "Enter a person's name and a register entry.",
  "prompt.meetings.dailyAppendFailed": "Could not add this entry. Your text is still here; retry when ready.",
  "prompt.meetings.bucket.done": "Done",
  "prompt.meetings.bucket.inProgress": "In progress",
  "prompt.meetings.bucket.attention": "Points to watch",
  "prompt.meetings.bucket.todo": "To do",
  "prompt.meetings.openCommitments": "Open commitments",
  "prompt.meetings.commitmentsEmpty": "No open commitments are listed.",
  "prompt.meetings.confirmSpeakers": "Confirm speakers",
  "prompt.meetings.confirmingSpeakers": "Confirming speakers…",
  "prompt.meetings.confirmed": "Confirmed",
  "prompt.meetings.provisional": "Provisional",
  "prompt.meetings.provisionalCount.one": "1 meeting needs speaker confirmation.",
  "prompt.meetings.provisionalCount.other": "{{count}} meetings need speaker confirmation.",
  "prompt.meetings.type.daily": "Daily register",
  "prompt.meetings.type.minutes": "Meeting minutes",
  "prompt.meetings.type.processDetail": "Process details",
  "prompt.meetings.general": "General",
  "prompt.meetings.timeline": "Meeting timeline",
  "prompt.meetings.timelineEmpty": "No meetings are recorded for this project yet.",
  "prompt.meetings.open": "Open meeting",
  "prompt.meetings.promptsLoading": "Loading saved prompts…",
  "prompt.meetings.promptsFailed": "Could not load saved prompts for these settings.",
  "prompt.meetings.promptsRetry": "Retry saved prompts",
  "prompt.meetings.promptNone": "Not selected",
  "prompt.meetings.prompt.daily": "Daily register prompt",
  "prompt.meetings.prompt.minutes": "Meeting minutes prompt",
  "prompt.meetings.prompt.processDetail": "Process detail prompt",
  "prompt.meetings.settingsSaved": "Meeting capture settings saved.",
  "prompt.scheduled.new": "New scheduled prompt",
  "prompt.scheduled.edit": "Edit scheduled prompt",
  "prompt.scheduled.noTasks": "No scheduled prompts yet.",
  "prompt.scheduled.noMatches": "No scheduled prompts match these filters.",
  "prompt.saved.empty": "No saved prompts yet.",
  "prompt.saved.noMatches": "No saved prompts match these filters.",
  "prompt.saved.choose": "Choose a saved prompt…",
  "prompt.saved.legacy": "Legacy embedded prompt",
  "prompt.variables.required": "Required",
  "prompt.variables.title": "Prompt values",
  "prompt.summary.filtered": "Shown",
  "prompt.saved.showBody": "Show full prompt",
  "prompt.saved.hideBody": "Hide full prompt",
  "prompt.saved.unavailable": "Saved prompt unavailable: {{id}}. Choose a replacement to repair this task.",
  "prompt.saved.unavailableOption": "Unavailable: {{id}}",
  "prompt.saved.repair": "Repair prompt",
  "history.queued": "Queued",
  "history.completed": "Completed",
  "history.failed": "Failed",
  "history.paused": "Paused",
  "history.skipped": "Skipped",
  "history.unknownStatus": "Status unavailable",
  "history.destination": "Chat: ",
  "history.prompt": "Saved prompt: {{prompt}}",
  "history.revision": "revision {{revision}}",
  "reason.already-running": "This prompt is already running.",
  "reason.accepted-by-session": "The chat accepted the prompt.",
  "reason.session-became-idle": "The chat became idle before the prompt ran.",
  "reason.activity-unverifiable": "Could not verify chat activity.",
  "reason.session-not-idle": "The chat is still active.",
  "reason.session-unavailable": "The chat is unavailable.",
  "reason.execution-error": "The prompt failed to run.",
  "reason.missed-while-offline": "This run was missed while the app was offline.",
  "reason.quota-exhausted": "Paused because the provider quota was exhausted.",
  "reason.prompt-ref-missing": "Paused because the saved prompt no longer exists.",
  "reason.prompt-variable-missing": "Paused because a required saved-prompt value is missing.",
  "reason.session-completed": "The chat finished the prompt.",
  "reason.unknown": "Run status unavailable.",
  "prompt.variables.invalid": "Enter a nonblank value for every required prompt field.",
})

function interpolate(message, args) {
  return message.replace(/\{\{([^}]+)\}\}/g, (_match, name) => {
    const value = args && args[name]
    return value === undefined || value === null ? "" : String(value)
  })
}

function promptExcerpt(body) {
  const compact = (typeof body === "string" ? body : "").replace(/\s+/g, " ").trim()
  const characters = Array.from(compact)
  return characters.length > 160 ? `${characters.slice(0, 159).join("").trimEnd()}…` : compact
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function listFrom(value, key) {
  if (Array.isArray(value)) return value
  return Array.isArray(value?.[key]) ? value[key] : []
}

function summaryCounts(value) {
  const source = isRecord(value?.summary)
    ? value.summary
    : isRecord(value?.counts)
      ? value.counts
      : value
  const names = [
    "prompts",
    "meetingFiles",
    "meetingDirectories",
    "bytes",
    "ignoredPromptFiles",
    "databaseRows",
    "copied",
    "identical",
  ]
  const result = []
  for (const name of names) {
    const count = source?.[name] ?? source?.[`${name}Imported`] ?? source?.[`${name}Count`]
    if (Number.isSafeInteger(count) && count >= 0) result.push([name, count])
  }
  const integratedState = value?.sources?.integratedState
  const scheduledTasks = integratedState?.scheduledTasks
  if (scheduledTasks?.status === "present"
      && Number.isSafeInteger(scheduledTasks.count) && scheduledTasks.count >= 0) {
    result.push(["tasks", scheduledTasks.count])
  } else if (scheduledTasks?.status === "missing") {
    result.push(["tasks", 0])
  }
  if (integratedState?.meetingSettings?.status === "present") {
    result.push(["meetingSettings", 1])
  } else if (integratedState?.meetingSettings?.status === "missing") {
    result.push(["meetingSettings", 0])
  }
  const providerUsage = integratedState?.providerUsage
  if (providerUsage?.status === "present"
      && Number.isSafeInteger(providerUsage.count) && providerUsage.count >= 0) {
    result.push(["providerPreferences", providerUsage.count])
  } else if (providerUsage?.status === "missing") {
    result.push(["providerPreferences", 0])
  }
  return result
}

function tagsFrom(value) {
  if (Array.isArray(value)) return value.filter((tag) => typeof tag === "string")
  if (typeof value !== "string") return []
  return value.split(",").map((tag) => tag.trim()).filter(Boolean)
}

const DAILY_BUCKETS = Object.freeze({
  done: { label: "prompt.meetings.bucket.done", markdown: "Feito" },
  inProgress: { label: "prompt.meetings.bucket.inProgress", markdown: "Em andamento" },
  attention: { label: "prompt.meetings.bucket.attention", markdown: "Pontos de atenção" },
  todo: { label: "prompt.meetings.bucket.todo", markdown: "À Fazer" },
})

/** @typedef {"done" | "inProgress" | "attention" | "todo"} DailyRegisterBucket */
/** @typedef {{ person: string, done: string[], inProgress: string[], attention: string[], todo: string[] }} DailyRegisterPerson */

function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

function parseDailyRegister(markdown, generalLabel = "General") {
  if (typeof markdown !== "string" || !markdown.trim()) return []
  /** @type {Map<string, DailyRegisterPerson>} */
  const people = new Map()
  /** @type {DailyRegisterPerson | undefined} */
  let currentPerson
  /** @type {DailyRegisterBucket | undefined} */
  let currentBucket
  const personFor = (name) => {
    const existing = people.get(name)
    if (existing) return existing
    const person = { person: name, done: [], inProgress: [], attention: [], todo: [] }
    people.set(name, person)
    return person
  }
  /** @type {Array<[DailyRegisterBucket, RegExp]>} */
  const bucketPatterns = [
    ["inProgress", /^(?:em andamento|in progress)\b\s*[:：]?\s*/i],
    ["attention", /^(?:pontos de atenção|pontos de atencao|attention|points to watch)\b\s*[:：]?\s*/i],
    ["done", /^(?:feito|done)\b\s*[:：]?\s*/i],
    ["todo", /^(?:à fazer|a fazer|to do)\b\s*[:：]?\s*/i],
  ]
  for (const rawLine of markdown.split(/\r?\n/).slice(0, 20_000)) {
    const line = rawLine.trim()
    if (!line) continue
    if (/^<!--[\s\S]*-->$/.test(line)) continue
    const heading = line.match(/^#{1,4}\s+(.+)$/)
    if (heading) {
      const title = heading[1].replace(/\*\*/g, "").replace(/`/g, "").trim()
      if (!bucketPatterns.some(([, pattern]) => pattern.test(title))) {
        if (title) currentPerson = personFor(title)
        currentBucket = undefined
        continue
      }
    }
    const unbulleted = line
      .replace(/^#{1,4}\s+/, "")
      .replace(/^[-*•]\s+/, "")
      .replace(/\*\*/g, "")
      .replace(/`/g, "")
      .trim()
    const bucket = bucketPatterns.find(([, pattern]) => pattern.test(unbulleted))
    if (bucket) {
      currentPerson ??= personFor(generalLabel)
      currentBucket = bucket[0]
      const rest = unbulleted.replace(bucket[1], "").trim()
      if (rest) currentPerson[currentBucket].push(rest)
      continue
    }
    const bullet = line.match(/^[-*•]\s+(.+)$/)
    const item = (bullet ? bullet[1] : line).replace(/\*\*/g, "").replace(/`/g, "").trim()
    if (currentPerson && currentBucket && item) currentPerson[currentBucket].push(item)
  }
  return [...people.values()].filter((person) =>
    person.done.length + person.inProgress.length + person.attention.length + person.todo.length > 0)
}

function registerPromptMeetingUi(ctx) {
  const getService = (name) => {
    try {
      return ctx.GetService(name)
    } catch {
      return undefined
    }
  }
  const i18n = getService("I18n")
  const contracts = getService("Contracts")
  const store = getService("Store")
  const dialog = getService("Dialog")
  const changed = ctx.CreateSignal()
  let scheduledRunEventsValue
  try {
    if (typeof store?.Memory === "function") {
      scheduledRunEventsValue = store.Memory("scheduled-run-event.v1", { sequence: 0 })
    }
  } catch {
    scheduledRunEventsValue = undefined
  }
  const t = (key, args) => {
    let translated
    try {
      translated = i18n?.T?.(key, args)
    } catch {
      translated = undefined
    }
    if (typeof translated === "string" && translated !== key) return translated
    return interpolate(COPY[key] || key, args)
  }

  const scheduledLive = (() => {
    try {
      return contracts?.Use?.("opencode-toolkit.scheduled-prompts")
    } catch {
      return undefined
    }
  })()
  /*
   * Expected app-owned contracts (called only through Contracts.Use, never
   * Server.RpcAsync): scheduled-prompts exposes list/sessions/savedPrompts,
   * add/update/pause/remove/runNow/convertLegacy. local-data exposes
    * prompts.{list,create,update,recordUse,delete}; meetings.{listProjects,
    * getProject,saveProject,listMeetings,getMeeting,saveMeeting,readDaily,
    * appendDaily}; and
   * import.{preview,backup,verify,import}. Prompt mutations use local drafts,
   * ids, and revisions; meeting methods use projectKey plus project/meeting
   * records. Import calls take the user's explicit sourcePath/databasePath/
   * backupPath; verify returns a valid/verified flag and preview/import return
   * aggregate summary counts only. The app provider validates paths and must
   * preserve imported tasks paused and capture disarmed. Meeting settings use
   * the declared native Store key below, not a server request.
   */
  const localDataLive = (() => {
    try {
      return contracts?.Use?.("opencode-toolkit.local-data")
    } catch {
      return undefined
    }
  })()
  for (const live of [scheduledLive, localDataLive]) {
    try {
      live?.Changed?.Connect?.(() => changed.Fire())
    } catch {
      // An absent contract signal does not make an otherwise active provider unusable.
    }
  }

  const editor = (initial = "") => {
    const value = ctx.CreateEditor(initial)
    try {
      value.Changed?.Connect?.(() => {
        if (importEditors.has(value)) {
          state.import.preview = undefined
          state.import.backupCreated = false
          state.import.backupValid = false
          state.import.result = undefined
          state.import.completed = false
          state.import.error = false
          state.import.pendingRecovery = undefined
        }
        if (dailyEditors.has(value)) {
          state.meetings.dailyAppendID = undefined
          state.meetings.dailyAppendError = false
          state.meetings.dailyEntryInvalid = false
          state.meetings.dailyEntrySaved = false
        }
        changed.Fire()
      })
    } catch {
      // Native editors remain editable even if a host signal is unavailable.
    }
    return value
  }

  const importEditors = new Set()
  const dailyEditors = new Set()
  const fields = {
    taskSearch: editor(),
    taskTitle: editor(),
    taskPrompt: editor(),
    taskTags: editor(),
    taskInterval: editor("60"),
    taskOnceAt: editor(),
    savedSearch: editor(),
    savedTitle: editor(),
    savedBody: editor(),
    savedTags: editor(),
    projectKey: editor(),
    projectTitle: editor(),
    projectClient: editor(),
    projectContext: editor(),
    meetingTitle: editor(),
    meetingNotes: editor(),
    audioHelperPath: editor(),
    sttHelperPath: editor(),
    sttModel: editor(),
    retentionDays: editor(String(DEFAULT_MEETING_SETTINGS.retentionDays)),
    dailyPerson: editor(),
    dailyItem: editor(),
    importSource: editor(),
    importDatabase: editor(),
    importBackup: editor(),
  }
  dailyEditors.add(fields.dailyPerson)
  dailyEditors.add(fields.dailyItem)
  for (const key of ["importSource", "importDatabase", "importBackup"]) importEditors.add(fields[key])

  const state = {
    scheduled: {
      loading: false,
      busy: false,
      error: false,
      tasks: [],
      sessions: [],
      savedPrompts: [],
      savedPromptsLoaded: false,
      serverID: "",
      sessionID: "",
      scheduleType: "interval",
      destination: "target",
      busyPolicy: "queue",
      promptID: "",
      promptVariables: {},
      variableEditors: new Map(),
      editing: undefined,
      tag: "",
      showHistory: {},
      validationReason: "",
    },
    saved: {
      loading: false,
      busy: false,
      error: false,
      prompts: [],
      issues: [],
      tag: "",
      editing: undefined,
      expandedBodies: {},
    },
    meetings: {
      loading: false,
      busy: false,
      error: false,
      projectLoading: false,
      projects: [],
      project: undefined,
      projectKey: "",
      meetings: [],
      meetingID: "",
      meeting: undefined,
      dailyLoading: false,
      dailyLoaded: false,
      dailyError: false,
      dailyStale: false,
      dailyEntries: [],
      dailyBucket: "todo",
      dailyAppendBusy: false,
      dailyAppendError: false,
      dailyEntryInvalid: false,
      dailyEntrySaved: false,
      dailyAppendID: undefined,
      savedPrompts: [],
      promptsLoading: false,
      promptsError: false,
      settings: { ...DEFAULT_MEETING_SETTINGS, promptRefs: {} },
      settingsAvailable: Boolean(store && typeof store.Value === "function"),
      settingsSaved: false,
    },
    import: {
      busy: false,
      error: false,
      preview: undefined,
      backupCreated: false,
      backupValid: false,
      result: undefined,
      completed: false,
      pendingRecovery: undefined,
    },
  }
  let projectLoadSequence = 0
  let dailyLoadSequence = 0
  let scheduledLoadInFlight
  let scheduledLoadRequested = false
  let scheduledReloadQueued = false
  try {
    scheduledRunEventsValue?.Changed?.Connect?.(() => queueScheduledReload())
  } catch {
    // The Store.Memory event is optional; manual and focus refreshes still work.
  }

  function activeContract(live) {
    try {
      if (!live || live.State?.() !== "active") return undefined
      const value = live.Get?.()
      return isRecord(value) ? value : undefined
    } catch {
      return undefined
    }
  }

  function hasMethods(target, methods) {
    return Boolean(target) && methods.every((name) => typeof target[name] === "function")
  }

  function serverOptions() {
    const servers = getService("Servers")
    let listed = []
    let current = ""
    try {
      listed = Array.isArray(servers?.List?.()) ? servers.List() : []
      current = servers?.Current?.() || listed.find((item) => item?.current)?.key || ""
    } catch {
      // A native server list can be absent in a standalone window.
    }
    if (!current) current = listed.find((item) => item?.isLocal)?.key || "local"
    return { listed, current }
  }

  function text(textValue, props = {}) {
    return ui.text(String(textValue), props)
  }

  function button(view, label, onPress, props = {}) {
    return ui.button({
      text: label,
      variant: "neutral",
      size: "normal",
      ...props,
      ...(onPress ? { onPress: view.Handler(onPress) } : {}),
    })
  }

  function field(view, labelKey, input, options = {}) {
    return ui.field({
      label: options.literalLabel ? String(labelKey) : t(labelKey),
      editor: input,
      size: "normal",
      ...(options.grow ? { grow: options.grow } : {}),
      ...(options.minW ? { minW: options.minW } : {}),
      ...(options.placeholder ? { placeholder: t(options.placeholder) } : {}),
      ...(options.multiline ? { multiline: true } : {}),
      ...(options.disabled ? { disabled: true } : {}),
      ...(options.invalid ? { invalid: true } : {}),
      ...(options.dir ? { dir: options.dir } : {}),
    })
  }

  function panelRoot(children) {
    return ui.col(
      { w: "full", h: "full", pad: 12, gap: 12, fill: "bg-base", scrollY: true },
      children.filter(Boolean),
    )
  }

  function header(title, description) {
    return ui.col({ gap: 4 }, [
      text(title, { color: "text-strong", weight: "semibold", role: "heading" }),
      text(description, { color: "text-weak" }),
    ])
  }

  function errorState(view, group, retry) {
    if (!group.error) return undefined
    return ui.col({ gap: 8 }, [
      text(t("prompt.failed"), { color: "status-danger", role: "alert" }),
      button(view, t("prompt.retry"), retry, { icon: "refresh-cw" }),
    ])
  }

  function loadingState() {
    return ui.row({ gap: 8, align: "center" }, [
      ui.loader({ label: t("prompt.loading") }),
      text(t("prompt.loading"), { color: "text-weak", role: "status" }),
    ])
  }

  function gate(view, live, retry) {
    let status = "inactive"
    try {
      status = live?.State?.() || "inactive"
    } catch {
      status = "failed"
    }
    const standalone = status === "inactive" || status === "pending"
    return panelRoot([
      text(
        standalone ? t("prompt.unsupported") : t("prompt.unavailable"),
        { color: status === "failed" ? "status-danger" : "text-weak", role: "status" },
      ),
      button(view, t("prompt.retry"), retry, { icon: "refresh-cw" }),
    ])
  }

  function setEditor(input, value) {
    if (input && typeof input.SetText === "function") input.SetText(typeof value === "string" ? value : "")
  }

  function select(view, label, value, options, onChange) {
    return ui.select({
      label,
      value,
      options,
      onChange: view.Handler((event) => onChange(typeof event?.value === "string" ? event.value : "")),
    })
  }

  function confirm(title, body, confirmLabel, destructive = false) {
    if (typeof dialog?.ConfirmAsync !== "function") return Promise.resolve(false)
    return dialog.ConfirmAsync({
      title,
      body,
      confirmLabel,
      cancelLabel: t("prompt.import.cancel"),
      destructive,
    })
  }

  function activeScheduled() {
    return activeContract(scheduledLive)
  }

  function activeLocalData() {
    return activeContract(localDataLive)
  }

  function scheduleDate(task) {
    const value = Number(task?.nextDueAt)
    return Number.isFinite(value) ? i18n?.Date?.(value, "dateTime") || new Date(value).toLocaleString() : "—"
  }

  async function loadScheduledOnce() {
    const runtime = activeScheduled()
    if (!hasMethods(runtime, ["list", "sessions", "savedPrompts", "add", "update", "pause", "remove", "runNow", "convertLegacy"])) {
      state.scheduled.error = false
      changed.Fire()
      return
    }
    state.scheduled.loading = true
    state.scheduled.error = false
    changed.Fire()
    try {
      const server = serverOptions()
      state.scheduled.serverID ||= server.current
      const [tasks, prompts, sessions] = await Promise.all([
        runtime.list(),
        runtime.savedPrompts(),
        runtime.sessions({ serverID: state.scheduled.serverID || server.current }),
      ])
      state.scheduled.tasks = Array.isArray(tasks) ? tasks : []
      state.scheduled.savedPrompts = Array.isArray(prompts) ? prompts : []
      state.scheduled.savedPromptsLoaded = true
      state.scheduled.sessions = Array.isArray(sessions) ? sessions : []
      if (!state.scheduled.sessionID && state.scheduled.sessions.length) {
        state.scheduled.sessionID = state.scheduled.sessions[0].id || ""
      }
    } catch {
      state.scheduled.error = true
    } finally {
      state.scheduled.loading = false
      changed.Fire()
    }
  }

  function loadScheduled() {
    if (scheduledLoadInFlight) {
      scheduledLoadRequested = true
      return scheduledLoadInFlight
    }
    const request = (async () => {
      do {
        scheduledLoadRequested = false
        await loadScheduledOnce()
      } while (scheduledLoadRequested)
    })()
    scheduledLoadInFlight = request
    return request.finally(() => {
      if (scheduledLoadInFlight === request) {
        scheduledLoadInFlight = undefined
        if (scheduledLoadRequested) {
          scheduledLoadRequested = false
          void loadScheduled()
        }
      }
    })
  }

  function queueScheduledReload() {
    if (scheduledReloadQueued) return
    scheduledReloadQueued = true
    Promise.resolve().then(() => {
      scheduledReloadQueued = false
      void loadScheduled()
    })
  }

  function savedScheduledPrompt(promptID) {
    return state.scheduled.savedPrompts.find((prompt) => prompt?.id === promptID)
  }

  function setScheduledVariableEditors(initial = {}) {
    const prompt = savedScheduledPrompt(state.scheduled.promptID)
    const names = Array.isArray(prompt?.variables)
      ? prompt.variables.filter((name) => typeof name === "string")
      : []
    const variables = {}
    const variableEditors = new Map()
    for (const name of names) {
      const value = typeof initial[name] === "string" ? initial[name] : ""
      const input = editor(value)
      variableEditors.set(name, input)
      variables[name] = value
    }
    state.scheduled.promptVariables = variables
    state.scheduled.variableEditors = variableEditors
  }

  function chooseScheduledPrompt(promptID) {
    if (promptID === state.scheduled.promptID) return
    state.scheduled.promptID = promptID
    setScheduledVariableEditors()
    state.scheduled.validation = false
    state.scheduled.validationReason = ""
    changed.Fire()
  }

  function scheduledRunStatus(status) {
    if (status === "queued" || status === "completed" || status === "failed" || status === "skipped") {
      return t(`history.${status}`)
    }
    if (status === "paused") return t("history.paused")
    return t("history.unknownStatus")
  }

  function scheduledRunReason(reason) {
    if (typeof reason !== "string" || !reason) return t("reason.unknown")
    const key = `reason.${reason}`
    const translated = t(key)
    return translated === key ? t("reason.unknown") : translated
  }

  function startScheduledEdit(task) {
    state.scheduled.editing = task
    setEditor(fields.taskTitle, task?.title || "")
    setEditor(fields.taskPrompt, task?.prompt || "")
    setEditor(fields.taskTags, (task?.tags || []).join(", "))
    setEditor(fields.taskInterval, String(task?.schedule?.minutes || 60))
    setEditor(fields.taskOnceAt, task?.schedule?.type === "once" && Number.isFinite(task.schedule.at)
      ? new Date(task.schedule.at).toISOString()
      : "")
    state.scheduled.serverID = task?.serverID || state.scheduled.serverID || serverOptions().current
    state.scheduled.sessionID = task?.targetSessionID || state.scheduled.sessionID
    state.scheduled.scheduleType = task?.schedule?.type || "interval"
    state.scheduled.destination = task?.destination || "target"
    state.scheduled.busyPolicy = task?.busyPolicy || "queue"
    state.scheduled.promptID = task?.promptRef?.promptId || ""
    state.scheduled.validation = false
    state.scheduled.validationReason = ""
    const initialVariables = isRecord(task?.promptRef?.variables)
      ? task.promptRef.variables
      : {}
    setScheduledVariableEditors(initialVariables)
    changed.Fire()
  }

  function clearScheduledEdit() {
    state.scheduled.editing = undefined
    state.scheduled.scheduleType = "interval"
    state.scheduled.destination = "target"
    state.scheduled.busyPolicy = "queue"
    state.scheduled.promptID = ""
    state.scheduled.promptVariables = {}
    state.scheduled.variableEditors = new Map()
    state.scheduled.validation = false
    state.scheduled.validationReason = ""
    setEditor(fields.taskTitle, "")
    setEditor(fields.taskPrompt, "")
    setEditor(fields.taskTags, "")
    setEditor(fields.taskInterval, "60")
    setEditor(fields.taskOnceAt, "")
    changed.Fire()
  }

  async function saveScheduled(view) {
    const runtime = activeScheduled()
    if (!hasMethods(runtime, ["add", "update"])) return
    const title = fields.taskTitle.Text().trim()
    const serverID = state.scheduled.serverID || serverOptions().current
    const targetSessionID = state.scheduled.sessionID
    const selectedPrompt = state.scheduled.promptID
      ? savedScheduledPrompt(state.scheduled.promptID)
      : undefined
    const legacyEmbedded = Boolean(
      state.scheduled.editing
      && !state.scheduled.editing.promptRef
      && state.scheduled.editing.prompt,
    )
    let promptRef
    let embeddedPrompt
    let schedule
    if (state.scheduled.scheduleType === "once") {
      const at = Date.parse(fields.taskOnceAt.Text())
      if (Number.isFinite(at) && at > Date.now()) schedule = { type: "once", at }
    } else {
      const minutes = Number(fields.taskInterval.Text())
      if (Number.isInteger(minutes) && minutes >= 1 && minutes <= 43200) {
        schedule = { type: "interval", minutes }
      }
    }
    if (state.scheduled.promptID) {
      if (!state.scheduled.savedPromptsLoaded || !selectedPrompt) {
        state.scheduled.validation = true
        state.scheduled.validationReason = "prompt.saved.unavailable"
        changed.Fire()
        return
      }
      const variables = {}
      for (const name of Array.isArray(selectedPrompt.variables) ? selectedPrompt.variables : []) {
        const value = state.scheduled.variableEditors.get(name)?.Text?.() ?? ""
        if (typeof value !== "string" || !value.trim()) {
          state.scheduled.validation = true
          state.scheduled.validationReason = "prompt.variables.invalid"
          changed.Fire()
          return
        }
        variables[name] = value
      }
      promptRef = {
        promptId: state.scheduled.promptID,
        ...(Object.keys(variables).length ? { variables } : {}),
      }
    } else if (legacyEmbedded) {
      embeddedPrompt = fields.taskPrompt.Text()
      if (!embeddedPrompt.trim()) {
        state.scheduled.validation = true
        state.scheduled.validationReason = "prompt.formInvalid"
        changed.Fire()
        return
      }
    } else {
      state.scheduled.validation = true
      state.scheduled.validationReason = "prompt.formInvalid"
      changed.Fire()
      return
    }
    if (!title || !serverID || !targetSessionID || !schedule) {
      state.scheduled.validation = true
      state.scheduled.validationReason = "prompt.formInvalid"
      changed.Fire()
      return
    }
    state.scheduled.validation = false
    state.scheduled.validationReason = ""
    state.scheduled.busy = true
    state.scheduled.error = false
    changed.Fire()
    try {
      const input = {
        ...(state.scheduled.editing ? { id: state.scheduled.editing.id } : {}),
        title,
        serverID,
        targetSessionID,
        destination: state.scheduled.destination,
        busyPolicy: state.scheduled.busyPolicy,
        schedule,
        tags: tagsFrom(fields.taskTags.Text()),
        ...(promptRef ? { promptRef } : { prompt: embeddedPrompt }),
      }
      if (state.scheduled.editing) await runtime.update(input)
      else await runtime.add(input)
      clearScheduledEdit()
      await loadScheduled()
    } catch {
      state.scheduled.error = true
    } finally {
      state.scheduled.busy = false
      changed.Fire()
    }
  }

  async function mutateTask(operation, task) {
    const runtime = activeScheduled()
    if (!runtime || typeof runtime[operation] !== "function") return
    state.scheduled.busy = true
    state.scheduled.error = false
    changed.Fire()
    try {
      if (operation === "remove") {
        const accepted = await confirm(
          t("prompt.deleteConfirmTitle"),
          t("prompt.deleteConfirmBody"),
          t("prompt.confirm"),
          true,
        )
        if (!accepted) return
        await runtime.remove({ id: task.id })
      } else if (operation === "pause") {
        await runtime.pause({ id: task.id, paused: task.status !== "paused" })
      } else if (operation === "runNow") {
        await runtime.runNow({ id: task.id })
      } else {
        await runtime.convertLegacy({ id: task.id })
      }
      await loadScheduled()
    } catch {
      state.scheduled.error = true
    } finally {
      state.scheduled.busy = false
      changed.Fire()
    }
  }

  function renderScheduled(view) {
    return view.Memo("scheduled-prompts-panel", changed.Version(), () => {
      const runtime = activeScheduled()
      if (!hasMethods(runtime, ["list", "sessions", "savedPrompts", "add", "update", "pause", "remove", "runNow", "convertLegacy"])) {
        return gate(view, scheduledLive, loadScheduled)
      }
      const tags = [...new Set(state.scheduled.tasks.flatMap((task) => task.tags || []))].sort()
      const query = fields.taskSearch.Text().trim().toLocaleLowerCase()
      const scheduledUnavailable = (state.scheduled.loading || state.scheduled.error)
        && state.scheduled.tasks.length === 0
      const visible = state.scheduled.tasks.filter((task) => {
        const prompt = savedScheduledPrompt(task.promptRef?.promptId)
        const matchesQuery = !query || `${task.title || ""} ${task.prompt || ""} ${prompt?.title || ""} ${task.promptRef?.promptId || ""}`.toLocaleLowerCase().includes(query)
        const matchesTag = !state.scheduled.tag || (task.tags || []).includes(state.scheduled.tag)
        return matchesQuery && matchesTag
      })
      const tasks = visible.map((task) => {
        const historyVisible = state.scheduled.showHistory[task.id] === true
        const history = Array.isArray(task.history) ? task.history.slice(-5).reverse() : []
        const savedPrompt = savedScheduledPrompt(task.promptRef?.promptId)
        const danglingPrompt = Boolean(task.promptRef?.promptId)
          && state.scheduled.savedPromptsLoaded
          && !savedPrompt
        const body = [
          ui.row({ gap: 8, align: "center", justify: "between", wrap: true }, [
            ui.col({ gap: 3, grow: 1, minW: 120 }, [
              text(task.title || "—", { color: "text-strong", weight: "medium" }),
              text(`${t("prompt.status")}: ${t(`prompt.${task.status || "active"}`)}`, { color: "text-weak" }),
            ]),
            text(scheduleDate(task), { color: "text-weak" }),
          ]),
          task.prompt
            ? text(task.prompt, { color: "text-weak" })
            : task.promptRef
              ? text(savedPrompt?.title || task.promptRef.promptId, { color: "text-weak" })
              : undefined,
          danglingPrompt
            ? text(t("prompt.saved.unavailable", { id: task.promptRef.promptId }), {
              color: "status-warning",
              role: "alert",
              wrap: true,
            })
            : undefined,
          (task.tags || []).length
            ? text((task.tags || []).join(" · "), { color: "text-weak" })
            : undefined,
          ui.row({ gap: 8, wrap: true }, [
            button(view, danglingPrompt ? t("prompt.saved.repair") : t("prompt.edit"), () => startScheduledEdit(task)),
            button(view, task.status === "paused" ? t("prompt.resume") : t("prompt.pause"), () => mutateTask("pause", task), {
              disabled: state.scheduled.busy || task.status === "done",
            }),
            button(view, task.history?.at(-1)?.status === "failed" ? t("prompt.retryNow") : t("prompt.runNow"), () => mutateTask("runNow", task), {
              disabled: state.scheduled.busy || task.status !== "active",
            }),
            ...(!task.promptRef && task.prompt
              ? [button(view, t("prompt.convert"), () => mutateTask("convertLegacy", task), { disabled: state.scheduled.busy })]
              : []),
            button(view, t("prompt.delete"), () => mutateTask("remove", task), {
              variant: "danger",
              disabled: state.scheduled.busy,
            }),
          ]),
          history.length
            ? ui.col({ gap: 6 }, [
              button(
                view,
                historyVisible ? t("prompt.hideHistory") : t("prompt.showHistory"),
                () => {
                  state.scheduled.showHistory[task.id] = !historyVisible
                  changed.Fire()
                },
                { pressed: historyVisible },
              ),
              ...(historyVisible
                ? [
                  text(t("prompt.history"), { color: "text-strong", weight: "medium" }),
                  ...history.map((run) => {
                    const runPrompt = savedScheduledPrompt(run.promptId)
                    const at = typeof run.at === "number"
                      ? i18n?.Date?.(run.at, "dateTime") || new Date(run.at).toLocaleString()
                      : "—"
                    return ui.col({ gap: 3 }, [
                      text(`${at} · ${scheduledRunStatus(run.status)}`, {
                        color: run.status === "failed" ? "status-warning" : "text-weak",
                      }),
                      text(scheduledRunReason(run.reason), { color: "text-weak", wrap: true }),
                      run.sessionID
                        ? text(`${t("history.destination")}${run.sessionID}`, { color: "text-weak", wrap: true })
                        : undefined,
                      run.promptId
                        ? text(
                          `${t("history.prompt", { prompt: runPrompt?.title || run.promptId })}${run.revision ? ` · ${t("history.revision", { revision: run.revision.slice(0, 12) })}` : ""}`,
                          { color: "text-weak", wrap: true },
                        )
                        : undefined,
                    ])
                  }),
                ]
                : []),
            ])
            : undefined,
        ]
        return ui.frame(
          { key: `scheduled-${task.id}`, pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" },
          body,
        )
      })

      return panelRoot([
        header(t("prompt.scheduled.title"), t("prompt.scheduled.description")),
        scheduledUnavailable
          ? undefined
          : ui.row({ gap: 8, wrap: true }, [
            ui.pill({
              text: `${t("prompt.summary.tasks")}: ${i18n?.Number?.(state.scheduled.tasks.length) || state.scheduled.tasks.length}`,
              tone: "accent",
            }),
            ui.pill({
              text: `${t("prompt.summary.filtered")}: ${i18n?.Number?.(visible.length) || visible.length}`,
              tone: "accent",
            }),
          ]),
        ui.row({ gap: 8, wrap: true }, [
          field(view, "prompt.search", fields.taskSearch, { placeholder: "prompt.search", grow: 1 }),
          select(view, t("prompt.tag"), state.scheduled.tag, [
            { value: "", label: t("prompt.allTags") },
            ...tags.map((tag) => ({ value: tag, label: tag })),
          ], (value) => {
            state.scheduled.tag = value
            changed.Fire()
          }),
          button(view, t("prompt.new"), clearScheduledEdit, { icon: "plus" }),
          button(view, t("prompt.retry"), loadScheduled, { icon: "refresh-cw", loading: state.scheduled.loading }),
        ]),
        errorState(view, state.scheduled, loadScheduled),
        state.scheduled.loading && state.scheduled.tasks.length === 0 ? loadingState() : undefined,
        state.scheduled.validation
          ? text(t(state.scheduled.validationReason || "prompt.formInvalid", {
            id: state.scheduled.promptID,
          }), { color: "status-danger", role: "alert", wrap: true })
          : undefined,
        ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
          text(
            t(state.scheduled.editing ? "prompt.scheduled.edit" : "prompt.scheduled.new"),
            { color: "text-strong", weight: "medium", role: "heading" },
          ),
          ui.row({ gap: 8, wrap: true }, [
            field(view, "prompt.title", fields.taskTitle, { grow: 1 }),
            field(view, "prompt.tags", fields.taskTags, { grow: 1 }),
          ]),
          ui.row({ gap: 8, wrap: true }, [
            select(view, t("prompt.server"), state.scheduled.serverID, serverOptions().listed.map((server) => ({
              value: server.key,
              label: server.name || server.key,
            })).concat(
              serverOptions().listed.some((server) => server.key === state.scheduled.serverID)
                ? []
                : [{ value: state.scheduled.serverID || serverOptions().current, label: state.scheduled.serverID || serverOptions().current }],
            ), (value) => {
              state.scheduled.serverID = value
              state.scheduled.sessionID = ""
              void loadScheduled()
              changed.Fire()
            }),
            select(view, t("prompt.session"), state.scheduled.sessionID, state.scheduled.sessions.map((session) => ({
              value: session.id,
              label: session.title || session.id,
            })), (value) => {
              state.scheduled.sessionID = value
              changed.Fire()
            }),
          ]),
          ui.row({ gap: 8, wrap: true }, [
            select(view, t("prompt.scheduleType"), state.scheduled.scheduleType, [
              { value: "interval", label: t("prompt.scheduleInterval") },
              { value: "once", label: t("prompt.scheduleOnce") },
            ], (value) => {
              state.scheduled.scheduleType = value
              changed.Fire()
            }),
            state.scheduled.scheduleType === "interval"
              ? field(view, "prompt.interval", fields.taskInterval)
              : field(view, "prompt.onceAt", fields.taskOnceAt),
            select(view, t("prompt.destination"), state.scheduled.destination, [
              { value: "target", label: t("prompt.destinationTarget") },
              { value: "task", label: t("prompt.destinationTask") },
              { value: "new", label: t("prompt.destinationNew") },
            ], (value) => {
              state.scheduled.destination = value
              changed.Fire()
            }),
            select(view, t("prompt.busyPolicy"), state.scheduled.busyPolicy, [
              { value: "queue", label: t("prompt.busyQueue") },
              { value: "idle-only", label: t("prompt.busyIdle") },
            ], (value) => {
              state.scheduled.busyPolicy = value
              changed.Fire()
            }),
          ]),
          select(view, t("prompt.savedReference"), state.scheduled.promptID, [
            ...(!state.scheduled.editing || (state.scheduled.editing && !state.scheduled.editing.promptRef && state.scheduled.editing.prompt)
              ? [{
                value: "",
                label: state.scheduled.editing ? t("prompt.saved.legacy") : t("prompt.saved.choose"),
              }]
              : []),
            ...(state.scheduled.promptID && !savedScheduledPrompt(state.scheduled.promptID)
              ? [{
                value: state.scheduled.promptID,
                label: t("prompt.saved.unavailableOption", { id: state.scheduled.promptID }),
              }]
              : []),
            ...state.scheduled.savedPrompts.map((prompt) => ({
              value: prompt.id,
              label: prompt.tags?.length
                ? `${prompt.title} · ${prompt.tags.join(", ")}`
                : prompt.title,
            })),
          ], chooseScheduledPrompt),
          state.scheduled.promptID && !savedScheduledPrompt(state.scheduled.promptID)
            ? text(t("prompt.saved.unavailable", { id: state.scheduled.promptID }), {
              color: "status-warning",
              role: "alert",
              wrap: true,
            })
            : undefined,
          state.scheduled.promptID && savedScheduledPrompt(state.scheduled.promptID)?.variables?.length
            ? ui.col({ gap: 8 }, [
              text(t("prompt.variables.title"), { color: "text-strong", weight: "medium" }),
              ...savedScheduledPrompt(state.scheduled.promptID).variables
                .filter((name) => typeof name === "string")
                .map((name) => field(
                  view,
                  `{{${name}}} · ${t("prompt.variables.required")}`,
                  state.scheduled.variableEditors.get(name),
                  { grow: 1, literalLabel: true },
                )),
            ])
            : undefined,
          !state.scheduled.promptID && state.scheduled.editing
            && !state.scheduled.editing.promptRef && state.scheduled.editing.prompt
            ? field(view, "prompt.body", fields.taskPrompt, { multiline: true })
            : undefined,
          ui.row({ gap: 8, wrap: true }, [
            button(view, state.scheduled.editing ? t("prompt.update") : t("prompt.create"), () => saveScheduled(view), {
              variant: "contrast",
              loading: state.scheduled.busy,
              disabled: state.scheduled.busy,
            }),
            state.scheduled.editing ? button(view, t("prompt.cancelEdit"), clearScheduledEdit) : undefined,
          ]),
        ]),
        visible.length
          ? ui.col({ gap: 8 }, tasks)
          : scheduledUnavailable
            ? undefined
          : text(
            state.scheduled.tasks.length ? t("prompt.scheduled.noMatches") : t("prompt.scheduled.noTasks"),
            { color: "text-weak", role: "status" },
          ),
      ])
    })
  }

  async function loadSavedPrompts() {
    const local = activeLocalData()
    if (!hasMethods(local?.prompts, ["list", "create", "update", "recordUse", "delete"])) {
      state.saved.error = false
      changed.Fire()
      return
    }
    state.saved.loading = true
    state.saved.error = false
    changed.Fire()
    try {
      const result = await local.prompts.list()
      state.saved.prompts = listFrom(result, "prompts")
      state.saved.issues = Array.isArray(result?.issues) ? result.issues : []
    } catch {
      state.saved.error = true
    } finally {
      state.saved.loading = false
      changed.Fire()
    }
  }

  function startSavedEdit(prompt) {
    state.saved.editing = prompt
    setEditor(fields.savedTitle, prompt?.title || "")
    setEditor(fields.savedBody, prompt?.body || "")
    setEditor(fields.savedTags, (prompt?.tags || []).join(", "))
    changed.Fire()
  }

  function clearSavedEdit() {
    state.saved.editing = undefined
    setEditor(fields.savedTitle, "")
    setEditor(fields.savedBody, "")
    setEditor(fields.savedTags, "")
    changed.Fire()
  }

  async function saveSavedPrompt() {
    const prompts = activeLocalData()?.prompts
    if (!hasMethods(prompts, ["create", "update"])) return
    const title = fields.savedTitle.Text().trim()
    const body = fields.savedBody.Text()
    if (!title || !body.trim()) {
      state.saved.error = true
      changed.Fire()
      return
    }
    state.saved.busy = true
    state.saved.error = false
    changed.Fire()
    try {
      const draft = { title, body, tags: tagsFrom(fields.savedTags.Text()) }
      if (state.saved.editing) {
        await prompts.update({
          id: state.saved.editing.id,
          revision: state.saved.editing.revision,
          draft,
        })
      } else {
        await prompts.create(draft)
      }
      clearSavedEdit()
      await loadSavedPrompts()
    } catch {
      state.saved.error = true
    } finally {
      state.saved.busy = false
      changed.Fire()
    }
  }

  async function mutateSaved(operation, prompt) {
    const prompts = activeLocalData()?.prompts
    if (!prompts || typeof prompts[operation] !== "function") return
    state.saved.busy = true
    state.saved.error = false
    changed.Fire()
    try {
      if (operation === "delete") {
        const accepted = await confirm(
          t("prompt.deleteConfirmTitle"),
          t("prompt.deleteConfirmBody"),
          t("prompt.confirm"),
          true,
        )
        if (!accepted) return
        await prompts.delete({ id: prompt.id, revision: prompt.revision })
      } else {
        await prompts.recordUse({ id: prompt.id })
      }
      await loadSavedPrompts()
    } catch {
      state.saved.error = true
    } finally {
      state.saved.busy = false
      changed.Fire()
    }
  }

  function renderSavedPrompts(view) {
    return view.Memo("saved-prompts-panel", changed.Version(), () => {
      const local = activeLocalData()
      if (!hasMethods(local?.prompts, ["list", "create", "update", "recordUse", "delete"])) {
        return gate(view, localDataLive, loadSavedPrompts)
      }
      const tags = [...new Set(state.saved.prompts.flatMap((prompt) => prompt.tags || []))].sort()
      const query = fields.savedSearch.Text().trim().toLocaleLowerCase()
      const savedUnavailable = (state.saved.loading || state.saved.error)
        && state.saved.prompts.length === 0
      const visible = state.saved.prompts.filter((prompt) => {
        const matchesQuery = !query || `${prompt.title || ""} ${prompt.body || ""}`.toLocaleLowerCase().includes(query)
        const matchesTag = !state.saved.tag || (prompt.tags || []).includes(state.saved.tag)
        return matchesQuery && matchesTag
      })
      return panelRoot([
        header(t("prompt.saved.title"), t("prompt.saved.description")),
        savedUnavailable
          ? undefined
          : ui.row({ gap: 8, wrap: true }, [
            ui.pill({
              text: `${t("prompt.summary.prompts")}: ${i18n?.Number?.(state.saved.prompts.length) || state.saved.prompts.length}`,
              tone: "accent",
            }),
            ui.pill({
              text: `${t("prompt.summary.filtered")}: ${i18n?.Number?.(visible.length) || visible.length}`,
              tone: "accent",
            }),
          ]),
        ui.row({ gap: 8, wrap: true }, [
          field(view, "prompt.search", fields.savedSearch, { grow: 1 }),
          select(view, t("prompt.tag"), state.saved.tag, [
            { value: "", label: t("prompt.allTags") },
            ...tags.map((tag) => ({ value: tag, label: tag })),
          ], (value) => {
            state.saved.tag = value
            changed.Fire()
          }),
          button(view, t("prompt.new"), clearSavedEdit, { icon: "plus" }),
          button(view, t("prompt.retry"), loadSavedPrompts, { icon: "refresh-cw", loading: state.saved.loading }),
        ]),
        errorState(view, state.saved, loadSavedPrompts),
        state.saved.loading && state.saved.prompts.length === 0 ? loadingState() : undefined,
        state.saved.issues.length ? text(t("prompt.saved.issues", { count: state.saved.issues.length }), { color: "status-warning", role: "status" }) : undefined,
        ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
          text(state.saved.editing ? t("prompt.edit") : t("prompt.new"), { color: "text-strong", weight: "medium" }),
          field(view, "prompt.title", fields.savedTitle),
          field(view, "prompt.tags", fields.savedTags),
          field(view, "prompt.body", fields.savedBody, { multiline: true }),
          ui.row({ gap: 8, wrap: true }, [
            button(view, state.saved.editing ? t("prompt.update") : t("prompt.create"), saveSavedPrompt, {
              variant: "contrast",
              loading: state.saved.busy,
              disabled: state.saved.busy,
            }),
            state.saved.editing ? button(view, t("prompt.cancelEdit"), clearSavedEdit) : undefined,
          ]),
        ]),
        visible.length
          ? ui.col({ gap: 8 }, visible.map((prompt) => ui.frame(
            { key: `saved-${prompt.id}`, pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" },
            [
              text(prompt.title || "—", { color: "text-strong", weight: "medium" }),
              (prompt.tags || []).length ? text(prompt.tags.join(" · "), { color: "text-weak" }) : undefined,
              text(promptExcerpt(prompt.body), { color: "text-weak", wrap: true }),
              button(
                view,
                t(state.saved.expandedBodies[prompt.id] ? "prompt.saved.hideBody" : "prompt.saved.showBody"),
                () => {
                  state.saved.expandedBodies[prompt.id] = !state.saved.expandedBodies[prompt.id]
                  changed.Fire()
                },
                { pressed: state.saved.expandedBodies[prompt.id] === true },
              ),
              state.saved.expandedBodies[prompt.id]
                ? text(prompt.body || "", { color: "text-weak", wrap: true })
                : undefined,
              ui.col({ gap: 4 }, [
                text(t("prompt.usage"), { color: "text-strong", weight: "medium" }),
                ...(prompt.useHistory?.length
                  ? prompt.useHistory.slice(-5).reverse().map((at) => text(
                    typeof at === "string" ? at : String(at),
                    { color: "text-weak" },
                  ))
                  : [text(t("prompt.noUse"), { color: "text-weak" })]),
              ]),
              ui.row({ gap: 8, wrap: true }, [
                button(view, t("prompt.edit"), () => startSavedEdit(prompt)),
                button(view, t("prompt.recordUse"), () => mutateSaved("recordUse", prompt), { disabled: state.saved.busy }),
                button(view, t("prompt.delete"), () => mutateSaved("delete", prompt), {
                  variant: "danger",
                  disabled: state.saved.busy,
                }),
              ]),
            ],
          )))
          : savedUnavailable
            ? undefined
            : text(
              state.saved.prompts.length ? t("prompt.saved.noMatches") : t("prompt.saved.empty"),
              { color: "text-weak", role: "status" },
            ),
      ])
    })
  }

  function normalizeMeetingSettings(value) {
    if (!isRecord(value)) return { ...DEFAULT_MEETING_SETTINGS, promptRefs: {} }
    const refs = isRecord(value.promptRefs) ? { ...value.promptRefs } : {}
    return {
      ...DEFAULT_MEETING_SETTINGS,
      ...value,
      promptRefs: {
        ...refs,
        daily: typeof refs.daily === "string" ? refs.daily : "",
        minutes: typeof refs.minutes === "string" ? refs.minutes : "",
        processDetail: typeof refs.processDetail === "string"
          ? refs.processDetail
          : typeof refs["process-detail"] === "string" ? refs["process-detail"] : "",
      },
      armed: value.armed === true,
    }
  }

  function getMeetingSettings() {
    try {
      const raw = meetingSettingsValue?.Get?.()
      return normalizeMeetingSettings(isRecord(raw?.settings) ? raw.settings : raw)
    } catch {
      state.meetings.settingsAvailable = false
      return { ...DEFAULT_MEETING_SETTINGS, promptRefs: {} }
    }
  }

  let meetingSettingsValue
  try {
    if (store && typeof store.Value === "function") {
      meetingSettingsValue = store.Value(MEETING_SETTINGS_KEY, {
        settings: { ...DEFAULT_MEETING_SETTINGS, promptRefs: {} },
      })
      state.meetings.settings = getMeetingSettings()
      meetingSettingsValue?.Changed?.Connect?.((value) => {
        const current = isRecord(value?.settings) ? value.settings : value
        if (isRecord(current)) {
          state.meetings.settings = normalizeMeetingSettings(current)
          setEditor(fields.audioHelperPath, state.meetings.settings.audioHelperPath)
          setEditor(fields.sttHelperPath, state.meetings.settings.sttHelperPath)
          setEditor(fields.sttModel, state.meetings.settings.sttModel)
          setEditor(fields.retentionDays, String(state.meetings.settings.retentionDays))
          changed.Fire()
        }
      })
    }
  } catch {
    state.meetings.settingsAvailable = false
  }
  setEditor(fields.audioHelperPath, state.meetings.settings.audioHelperPath)
  setEditor(fields.sttHelperPath, state.meetings.settings.sttHelperPath)
  setEditor(fields.sttModel, state.meetings.settings.sttModel)
  setEditor(fields.retentionDays, String(state.meetings.settings.retentionDays))

  async function loadMeetingProjects() {
    const meetings = activeLocalData()?.meetings
    if (!hasMethods(meetings, ["listProjects", "getProject", "saveProject", "listMeetings", "getMeeting", "saveMeeting"])) {
      state.meetings.error = false
      changed.Fire()
      return
    }
    state.meetings.loading = true
    state.meetings.error = false
    changed.Fire()
    try {
      const projects = listFrom(await meetings.listProjects({}), "projects")
      state.meetings.projects = projects
      await loadMeetingSavedPrompts()
      if (state.meetings.projectKey && projects.some((project) => project.key === state.meetings.projectKey)) {
        await loadProject(state.meetings.projectKey)
      } else if (projects.length) {
        await loadProject(projects[0].key)
      } else {
        state.meetings.project = undefined
        state.meetings.projectKey = ""
        state.meetings.meetings = []
        state.meetings.meetingID = ""
        state.meetings.meeting = undefined
        state.meetings.dailyEntries = []
        state.meetings.dailyLoaded = true
        state.meetings.dailyLoading = false
        state.meetings.dailyError = false
        state.meetings.dailyStale = false
        setEditor(fields.projectKey, "")
        setEditor(fields.projectTitle, "")
        setEditor(fields.projectClient, "")
        setEditor(fields.projectContext, "")
      }
    } catch {
      state.meetings.error = true
    } finally {
      state.meetings.loading = false
      changed.Fire()
    }
  }

  async function loadMeetingSavedPrompts() {
    const prompts = activeLocalData()?.prompts
    if (!hasMethods(prompts, ["list"])) {
      state.meetings.promptsError = true
      changed.Fire()
      return
    }
    state.meetings.promptsLoading = true
    state.meetings.promptsError = false
    changed.Fire()
    try {
      const result = await prompts.list()
      state.meetings.savedPrompts = listFrom(result, "prompts")
        .filter((prompt) => isRecord(prompt) && typeof prompt.id === "string" && typeof prompt.title === "string")
        .map((prompt) => ({ id: prompt.id, title: prompt.title }))
    } catch {
      state.meetings.promptsError = true
    } finally {
      state.meetings.promptsLoading = false
      changed.Fire()
    }
  }

  async function loadProject(projectKey) {
    const meetings = activeLocalData()?.meetings
    if (!hasMethods(meetings, ["getProject", "listMeetings"])) return
    const requestSequence = ++projectLoadSequence
    const changedProject = state.meetings.projectKey !== projectKey
    if (changedProject) {
      state.meetings.project = undefined
      state.meetings.meetings = []
      state.meetings.meetingID = ""
      state.meetings.meeting = undefined
      state.meetings.dailyEntries = []
      state.meetings.dailyLoaded = false
      state.meetings.dailyLoading = false
      state.meetings.dailyError = false
      state.meetings.dailyStale = false
      setEditor(fields.projectKey, projectKey)
      setEditor(fields.projectTitle, "")
      setEditor(fields.projectClient, "")
      setEditor(fields.projectContext, "")
      setEditor(fields.meetingTitle, "")
      setEditor(fields.meetingNotes, "")
    }
    state.meetings.projectKey = projectKey
    state.meetings.projectLoading = true
    state.meetings.error = false
    changed.Fire()
    const [projectResult, meetingResult] = await Promise.allSettled([
      meetings.getProject({ projectKey }),
      meetings.listMeetings({ projectKey }),
    ])
    if (requestSequence !== projectLoadSequence || projectKey !== state.meetings.projectKey) return
    if (projectResult.status === "fulfilled") {
      const project = projectResult.value?.project || projectResult.value
      state.meetings.project = isRecord(project) ? project : undefined
      if (state.meetings.project) {
        setEditor(fields.projectKey, state.meetings.project.key || projectKey)
        setEditor(fields.projectTitle, state.meetings.project.title || "")
        setEditor(fields.projectClient, state.meetings.project.client || "")
        setEditor(fields.projectContext, state.meetings.project.context || "")
      } else {
        setEditor(fields.projectKey, projectKey)
      }
    } else {
      state.meetings.error = true
    }
    if (meetingResult.status === "fulfilled") {
      state.meetings.meetings = listFrom(meetingResult.value, "meetings")
      state.meetings.meeting = undefined
      state.meetings.meetingID = ""
      setEditor(fields.meetingTitle, "")
      setEditor(fields.meetingNotes, "")
    } else {
      state.meetings.error = true
    }
    state.meetings.projectLoading = false
    changed.Fire()
    await loadDailyRegister(projectKey)
  }

  async function loadDailyRegister(projectKey = state.meetings.projectKey) {
    if (!projectKey || projectKey !== state.meetings.projectKey) return
    const requestSequence = ++dailyLoadSequence
    const meetings = activeLocalData()?.meetings
    if (!hasMethods(meetings, ["readDaily"])) {
      state.meetings.dailyError = true
      state.meetings.dailyStale = state.meetings.dailyLoaded
      changed.Fire()
      return
    }
    state.meetings.dailyLoading = true
    state.meetings.dailyError = false
    changed.Fire()
    try {
      const result = await meetings.readDaily({ projectKey, dateISO: todayISO() })
      const markdown = typeof result === "string" ? result : result?.markdown
      if (typeof markdown !== "string") throw new Error("invalid daily register")
      if (requestSequence !== dailyLoadSequence || projectKey !== state.meetings.projectKey) return
      state.meetings.dailyEntries = parseDailyRegister(markdown, t("prompt.meetings.general"))
      state.meetings.dailyLoaded = true
      state.meetings.dailyError = false
      state.meetings.dailyStale = false
    } catch {
      if (requestSequence === dailyLoadSequence && projectKey === state.meetings.projectKey) {
        state.meetings.dailyError = true
        state.meetings.dailyStale = state.meetings.dailyLoaded
      }
    } finally {
      if (requestSequence === dailyLoadSequence && projectKey === state.meetings.projectKey) {
        state.meetings.dailyLoading = false
        changed.Fire()
      }
    }
  }

  async function appendDailyRegisterEntry() {
    const meetings = activeLocalData()?.meetings
    if (
      !state.meetings.projectKey
      || !hasMethods(meetings, ["appendDaily"])
      || state.meetings.dailyAppendBusy
    ) return
    const person = fields.dailyPerson.Text().trim()
    const item = fields.dailyItem.Text().trim()
    const bucket = DAILY_BUCKETS[state.meetings.dailyBucket] || DAILY_BUCKETS.todo
    if (!person || !item) {
      state.meetings.dailyEntryInvalid = true
      state.meetings.dailyEntrySaved = false
      changed.Fire()
      return
    }
    state.meetings.dailyEntryInvalid = false
    state.meetings.dailyAppendError = false
    state.meetings.dailyAppendBusy = true
    state.meetings.dailyEntrySaved = false
    state.meetings.dailyAppendID ||= `native-daily-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    const projectKey = state.meetings.projectKey
    const dateISO = todayISO()
    const markdown = `# ${person}\n- ${bucket.markdown}: ${item}`
    changed.Fire()
    try {
      const result = await meetings.appendDaily({
        projectKey,
        dateISO,
        meetingId: state.meetings.dailyAppendID,
        markdown,
      })
      if (result?.ok === false) throw new Error("daily append failed")
      state.meetings.dailyAppendID = undefined
      if (projectKey === state.meetings.projectKey) {
        setEditor(fields.dailyPerson, "")
        setEditor(fields.dailyItem, "")
        await loadDailyRegister(projectKey)
        state.meetings.dailyEntrySaved = true
      }
    } catch {
      // Retain the user-entered text and id so retrying is safe/idempotent.
      state.meetings.dailyAppendError = true
    } finally {
      state.meetings.dailyAppendBusy = false
      changed.Fire()
    }
  }

  function updateMeetingPromptRef(key, value) {
    const refs = { ...state.meetings.settings.promptRefs, [key]: value }
    if (key === "processDetail") refs["process-detail"] = value
    state.meetings.settings = {
      ...state.meetings.settings,
      promptRefs: refs,
    }
    state.meetings.settingsSaved = false
    changed.Fire()
  }

  async function confirmProvisionalSpeakers() {
    const meetings = activeLocalData()?.meetings
    const meeting = state.meetings.meetings.find((item) => item?.speakersConfirmed !== true)
    if (
      !meeting
      || !state.meetings.projectKey
      || !hasMethods(meetings, ["saveMeeting"])
      || state.meetings.busy
    ) return
    state.meetings.busy = true
    state.meetings.error = false
    changed.Fire()
    try {
      const confirmed = {
        ...meeting,
        speakersConfirmed: true,
        status: "confirmed",
      }
      await meetings.saveMeeting({
        projectKey: state.meetings.projectKey,
        meeting: confirmed,
      })
      state.meetings.meetings = state.meetings.meetings.map((item) =>
        item.id === meeting.id ? confirmed : item)
      if (state.meetings.meetingID === meeting.id) state.meetings.meeting = confirmed
    } catch {
      state.meetings.error = true
    } finally {
      state.meetings.busy = false
      changed.Fire()
    }
  }

  function openMeeting(meetingId) {
    state.meetings.meetingID = meetingId
    changed.Fire()
    return loadMeeting(meetingId)
  }

  async function loadMeeting(meetingId) {
    const meetings = activeLocalData()?.meetings
    if (!hasMethods(meetings, ["getMeeting"])) return
    if (!meetingId) {
      state.meetings.meetingID = ""
      state.meetings.meeting = undefined
      changed.Fire()
      return
    }
    state.meetings.meetingID = meetingId
    state.meetings.busy = true
    state.meetings.error = false
    changed.Fire()
    try {
      const result = await meetings.getMeeting({
        projectKey: state.meetings.projectKey,
        meetingId,
      })
      const meeting = result?.meeting || result
      state.meetings.meeting = isRecord(meeting) ? meeting : undefined
      setEditor(fields.meetingTitle, meeting?.title || "")
      setEditor(fields.meetingNotes, meeting?.notes || meeting?.summary || "")
    } catch {
      state.meetings.error = true
    } finally {
      state.meetings.busy = false
      changed.Fire()
    }
  }

  async function saveProject() {
    const meetings = activeLocalData()?.meetings
    if (!hasMethods(meetings, ["saveProject"])) return
    const key = fields.projectKey.Text().trim()
    if (!key) {
      state.meetings.error = true
      changed.Fire()
      return
    }
    state.meetings.busy = true
    state.meetings.error = false
    changed.Fire()
    try {
      const project = {
        ...(state.meetings.project || {}),
        key,
        title: fields.projectTitle.Text().trim() || key,
        client: fields.projectClient.Text(),
        context: fields.projectContext.Text(),
        createdAt: state.meetings.project?.createdAt || Date.now(),
      }
      await meetings.saveProject({ project })
      await loadMeetingProjects()
    } catch {
      state.meetings.error = true
    } finally {
      state.meetings.busy = false
      changed.Fire()
    }
  }

  async function saveMeeting() {
    const meetings = activeLocalData()?.meetings
    if (!hasMethods(meetings, ["saveMeeting"]) || !state.meetings.meeting) return
    state.meetings.busy = true
    state.meetings.error = false
    changed.Fire()
    try {
      const meeting = {
        ...state.meetings.meeting,
        title: fields.meetingTitle.Text(),
        notes: fields.meetingNotes.Text(),
      }
      await meetings.saveMeeting({ projectKey: state.meetings.projectKey, meeting })
      state.meetings.meeting = meeting
    } catch {
      state.meetings.error = true
    } finally {
      state.meetings.busy = false
      changed.Fire()
    }
  }

  function saveMeetingSettings() {
    if (!state.meetings.settingsAvailable || !meetingSettingsValue || typeof meetingSettingsValue.Set !== "function") return
    state.meetings.busy = true
    state.meetings.error = false
    changed.Fire()
    try {
      const stored = getMeetingSettings()
      const old = normalizeMeetingSettings({
        ...stored,
        ...state.meetings.settings,
        promptRefs: {
          ...stored.promptRefs,
          ...state.meetings.settings.promptRefs,
        },
      })
      const retentionDays = Number(fields.retentionDays.Text())
      const promptRefs = { ...old.promptRefs }
      for (const key of ["daily", "minutes"]) {
        const value = typeof promptRefs[key] === "string" ? promptRefs[key] : ""
        if (value) promptRefs[key] = value
        else delete promptRefs[key]
      }
      const processDetail = typeof promptRefs.processDetail === "string" ? promptRefs.processDetail : ""
      delete promptRefs.processDetail
      if (processDetail) promptRefs["process-detail"] = processDetail
      else delete promptRefs["process-detail"]
      const settings = {
        ...old,
        audioHelperPath: fields.audioHelperPath.Text(),
        sttHelperPath: fields.sttHelperPath.Text(),
        sttModel: fields.sttModel.Text(),
        retentionDays: Number.isInteger(retentionDays) ? Math.max(0, Math.min(3650, retentionDays)) : old.retentionDays,
        promptRefs,
        // This window edits configuration only; it never arms capture.
        armed: old.armed === true,
      }
      meetingSettingsValue.Set({ settings })
      state.meetings.settings = normalizeMeetingSettings(settings)
      state.meetings.settingsSaved = true
    } catch {
      state.meetings.error = true
    } finally {
      state.meetings.busy = false
      changed.Fire()
    }
  }

  function renderMeetings(view) {
    return view.Memo("meeting-project-panel", changed.Version(), () => {
      const local = activeLocalData()
      const meetingsApi = local?.meetings
      if (!hasMethods(meetingsApi, [
        "listProjects",
        "getProject",
        "saveProject",
        "listMeetings",
        "getMeeting",
        "saveMeeting",
        "readDaily",
        "appendDaily",
      ])) {
        return gate(view, localDataLive, loadMeetingProjects)
      }
      const projectOptions = state.meetings.projects.map((project) => ({
        value: project.key,
        label: project.title || project.key,
      }))
      const meetingOptions = state.meetings.meetings.map((meeting) => ({
        value: meeting.id,
        label: meeting.title || meeting.id,
      }))
      const openCommitments = state.meetings.dailyEntries.flatMap((person) =>
        person.todo.map((item) => ({ person: person.person, item })))
      const provisionalMeetings = state.meetings.meetings.filter((meeting) => meeting?.speakersConfirmed !== true)
      const dateTime = (value) => {
        if (!Number.isFinite(value)) return "—"
        try {
          return i18n?.Date?.(value, "dateTime") || new Date(value).toLocaleString()
        } catch {
          return "—"
        }
      }
      const promptReference = (key, labelKey) => {
        const current = state.meetings.settings.promptRefs[key] || ""
        const options = [
          { value: "", label: t("prompt.meetings.promptNone") },
          ...state.meetings.savedPrompts.map((prompt) => ({ value: prompt.id, label: prompt.title })),
        ]
        if (current && !state.meetings.savedPrompts.some((prompt) => prompt.id === current)) {
          options.push({ value: current, label: current })
        }
        return select(view, t(labelKey), current, options, (value) => updateMeetingPromptRef(key, value))
      }
      const dailyEntries = state.meetings.dailyEntries.map((person) => ui.col({ gap: 6 }, [
        text(person.person, { color: "text-strong", weight: "medium" }),
        ...Object.entries(DAILY_BUCKETS)
          .filter(([key]) => person[key].length > 0)
          .map(([key, bucket]) => ui.col({ gap: 3 }, [
            text(t(bucket.label), { color: "text-weak", weight: "medium" }),
            ...person[key].map((item) => text(`• ${item}`, { wrap: true })),
          ])),
      ]))
      const timeline = state.meetings.meetings.map((meeting) => {
        const at = typeof meeting.startedAt === "number"
          ? meeting.startedAt
          : typeof meeting.createdAt === "number" ? meeting.createdAt : NaN
        const type = ["daily", "minutes", "process-detail"].includes(meeting.type)
          ? meeting.type
          : "minutes"
        const typeLabel = type === "process-detail"
          ? t("prompt.meetings.type.processDetail")
          : t(`prompt.meetings.type.${type}`)
        const confirmed = meeting.speakersConfirmed === true
        return ui.row({ gap: 8, align: "center", wrap: true }, [
          text(dateTime(at), { color: "text-weak", tabular: true }),
          text(meeting.title || meeting.id || "—", { color: "text-strong", weight: "medium", grow: 1, wrap: true }),
          text(typeLabel, { color: "text-weak" }),
          text(t(confirmed ? "prompt.meetings.confirmed" : "prompt.meetings.provisional"), {
            color: confirmed ? "status-success" : "status-warning",
            role: "status",
          }),
          button(view, t("prompt.meetings.open"), () => openMeeting(meeting.id), {
            disabled: state.meetings.busy || !meeting.id,
          }),
        ])
      })
      return panelRoot([
        header(t("meetings.title"), t("prompt.meetings.description")),
        ui.row({ gap: 8, wrap: true }, [
          select(view, t("prompt.project"), state.meetings.projectKey, [
            { value: "", label: t("prompt.chooseProject") },
            ...projectOptions,
          ], (value) => {
            if (value) void loadProject(value)
          }),
          button(view, t("prompt.retry"), loadMeetingProjects, { icon: "refresh-cw", loading: state.meetings.loading }),
        ]),
        errorState(view, state.meetings, loadMeetingProjects),
        state.meetings.loading && !state.meetings.projects.length ? loadingState() : undefined,
        !state.meetings.projects.length && !state.meetings.loading
          ? text(t("prompt.noProjects"), { color: "text-weak", role: "status" })
          : undefined,
        state.meetings.projectLoading ? loadingState() : undefined,
        ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
            text(t("prompt.project"), { color: "text-strong", weight: "medium" }),
            field(view, "prompt.projectKey", fields.projectKey),
            ui.row({ gap: 8, wrap: true }, [
              field(view, "prompt.projectTitle", fields.projectTitle, { grow: 1 }),
              field(view, "prompt.client", fields.projectClient, { grow: 1 }),
            ]),
            field(view, "prompt.context", fields.projectContext, { multiline: true }),
            button(view, t("prompt.saveProject"), saveProject, {
              variant: "contrast",
              loading: state.meetings.busy,
              disabled: state.meetings.busy,
            }),
          ]),
        state.meetings.projectKey
          ? ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
            text(t("prompt.meetings.dailyTitle"), { color: "text-strong", weight: "medium", role: "heading" }),
            state.meetings.dailyLoading
              ? ui.row({ gap: 8, align: "center" }, [
                ui.loader({ label: t("prompt.meetings.dailyLoading") }),
                text(t("prompt.meetings.dailyLoading"), { color: "text-weak", role: "status" }),
              ])
              : undefined,
            state.meetings.dailyStale
              ? text(t("prompt.meetings.dailyStale"), { color: "status-warning", role: "status" })
              : undefined,
            state.meetings.dailyError
              ? ui.row({ gap: 8, wrap: true }, [
                text(t("prompt.meetings.dailyFailed"), { color: "status-danger", role: "alert" }),
                button(view, t("prompt.retry"), () => loadDailyRegister(), { icon: "refresh-cw" }),
              ])
              : undefined,
            !state.meetings.dailyLoading && !state.meetings.dailyError && dailyEntries.length
              ? ui.col({ gap: 12 }, dailyEntries)
              : undefined,
            !state.meetings.dailyLoading && !state.meetings.dailyError && !dailyEntries.length
              ? text(t("prompt.meetings.dailyEmpty"), { color: "text-weak", role: "status" })
              : undefined,
            state.meetings.dailyAppendError
              ? text(t("prompt.meetings.dailyAppendFailed"), { color: "status-danger", role: "alert", wrap: true })
              : undefined,
            state.meetings.dailyEntryInvalid
              ? text(t("prompt.meetings.dailyRequired"), { color: "status-danger", role: "alert" })
              : undefined,
            state.meetings.dailyEntrySaved
              ? text(t("prompt.meetings.dailySaved"), { color: "status-success", role: "status" })
              : undefined,
            ui.row({ gap: 8, wrap: true }, [
              field(view, "prompt.meetings.dailyPerson", fields.dailyPerson, {
                grow: 1,
                disabled: state.meetings.dailyAppendBusy,
              }),
              select(view, t("prompt.meetings.dailyBucket"), state.meetings.dailyBucket,
                Object.entries(DAILY_BUCKETS).map(([value, bucket]) => ({
                  value,
                  label: t(bucket.label),
                })),
                (value) => {
                  if (Object.hasOwn(DAILY_BUCKETS, value)) state.meetings.dailyBucket = value
                  state.meetings.dailyAppendID = undefined
                  state.meetings.dailyEntrySaved = false
                  changed.Fire()
                }),
              field(view, "prompt.meetings.dailyItem", fields.dailyItem, {
                grow: 1,
                disabled: state.meetings.dailyAppendBusy,
              }),
              button(view, t(state.meetings.dailyAppendBusy
                ? "prompt.meetings.dailyAppending"
                : "prompt.meetings.dailyAppend"), appendDailyRegisterEntry, {
                variant: "contrast",
                loading: state.meetings.dailyAppendBusy,
                disabled: state.meetings.dailyAppendBusy,
              }),
            ]),
          ])
          : undefined,
        state.meetings.projectKey
          ? ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
            text(t("prompt.meetings.openCommitments"), { color: "text-strong", weight: "medium", role: "heading" }),
            openCommitments.length
              ? ui.col({ gap: 6 }, openCommitments.map(({ person, item }) => ui.row({ gap: 4, wrap: true }, [
                text(person, { color: "text-strong", weight: "medium" }),
                text("—"),
                text(item, { wrap: true }),
              ])))
              : text(t("prompt.meetings.commitmentsEmpty"), { color: "text-weak", role: "status" }),
          ])
          : undefined,
        state.meetings.projectKey && provisionalMeetings.length
          ? ui.row({ gap: 8, align: "center", wrap: true }, [
            text(t(
              `prompt.meetings.provisionalCount.${provisionalMeetings.length === 1 ? "one" : "other"}`,
              { count: i18n?.Number?.(provisionalMeetings.length) || provisionalMeetings.length },
            ), {
              color: "status-warning",
              role: "status",
              wrap: true,
            }),
            button(view, t(state.meetings.busy
              ? "prompt.meetings.confirmingSpeakers"
              : "prompt.meetings.confirmSpeakers"), confirmProvisionalSpeakers, {
              loading: state.meetings.busy,
              disabled: state.meetings.busy,
            }),
          ])
          : undefined,
        state.meetings.projectKey
          ? ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
            text(t("prompt.meetings.timeline"), { color: "text-strong", weight: "medium", role: "heading" }),
            timeline.length
              ? ui.col({ gap: 8 }, timeline)
              : text(t("prompt.meetings.timelineEmpty"), { color: "text-weak", role: "status" }),
          ])
          : undefined,
        state.meetings.meetings.length
          ? ui.col({ gap: 8 }, [
            select(view, t("prompt.meetings"), state.meetings.meetingID, [
              { value: "", label: t("prompt.chooseMeeting") },
              ...meetingOptions,
            ], (value) => {
              state.meetings.meetingID = value
              return loadMeeting(value)
            }),
            state.meetings.meeting
              ? ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
                text(t("prompt.meetingStatus") + `: ${state.meetings.meeting.status || "—"}`, { color: "text-weak" }),
                field(view, "prompt.meetingTitle", fields.meetingTitle),
                field(view, "prompt.meetingNotes", fields.meetingNotes, { multiline: true }),
                button(view, t("prompt.saveMeeting"), saveMeeting, {
                  variant: "contrast",
                  loading: state.meetings.busy,
                  disabled: state.meetings.busy,
                }),
              ])
              : undefined,
          ])
          : undefined,
        ui.divider(),
        text(t("prompt.captureSettings"), { color: "text-strong", weight: "medium", role: "heading" }),
        state.meetings.settingsAvailable
          ? ui.col({ gap: 8 }, [
            text(state.meetings.settings.armed ? t("prompt.captureArmed") : t("prompt.captureDisarmed"), {
              color: "text-weak",
              role: "status",
            }),
            field(view, "prompt.audioHelper", fields.audioHelperPath),
            field(view, "prompt.sttHelper", fields.sttHelperPath),
            ui.row({ gap: 8, wrap: true }, [
              field(view, "prompt.sttModel", fields.sttModel, { grow: 1 }),
              field(view, "prompt.retention", fields.retentionDays),
            ]),
            state.meetings.promptsLoading
              ? text(t("prompt.meetings.promptsLoading"), { color: "text-weak", role: "status" })
              : undefined,
            state.meetings.promptsError
              ? ui.row({ gap: 8, wrap: true }, [
                text(t("prompt.meetings.promptsFailed"), { color: "status-danger", role: "alert" }),
                button(view, t("prompt.meetings.promptsRetry"), loadMeetingSavedPrompts, { icon: "refresh-cw" }),
              ])
              : undefined,
            promptReference("daily", "prompt.meetings.prompt.daily"),
            promptReference("minutes", "prompt.meetings.prompt.minutes"),
            promptReference("processDetail", "prompt.meetings.prompt.processDetail"),
            button(view, t("prompt.saveSettings"), saveMeetingSettings, {
              variant: "neutral",
              loading: state.meetings.busy,
              disabled: state.meetings.busy,
            }),
            state.meetings.settingsSaved
              ? text(t("prompt.meetings.settingsSaved"), { color: "status-success", role: "status" })
              : undefined,
          ])
          : text(t("prompt.settingsUnavailable"), { color: "text-weak", role: "status" }),
      ])
    })
  }

  function selectedImportPaths() {
    return {
      sourcePath: fields.importSource.Text().trim(),
      databasePath: fields.importDatabase.Text().trim(),
      backupPath: fields.importBackup.Text().trim(),
    }
  }

  function validImportPaths(paths) {
    return Boolean(paths.sourcePath && paths.databasePath && paths.backupPath)
  }

  function importApi() {
    return activeLocalData()?.import
  }

  function refreshImportContract() {
    changed.Fire()
  }

  async function previewImport() {
    const importer = importApi()
    if (!hasMethods(importer, ["preview", "backup", "verify", "import"])) return
    const paths = selectedImportPaths()
    if (!validImportPaths(paths)) {
      state.import.error = true
      changed.Fire()
      return
    }
    state.import.busy = true
    state.import.error = false
    state.import.preview = undefined
    state.import.backupCreated = false
    state.import.backupValid = false
    state.import.result = undefined
    state.import.completed = false
    state.import.pendingRecovery = undefined
    changed.Fire()
    try {
      const result = await importer.preview(paths)
      if (result?.ok === false) throw new Error("preview failed")
      state.import.preview = summaryCounts(result)
      state.import.pendingRecovery = isRecord(result.pendingRecovery)
        ? result.pendingRecovery
        : undefined
    } catch {
      state.import.error = true
    } finally {
      state.import.busy = false
      changed.Fire()
    }
  }

  async function createImportBackup() {
    const importer = importApi()
    if (!hasMethods(importer, ["backup"])) return
    if (!state.import.preview) return
    state.import.busy = true
    state.import.error = false
    changed.Fire()
    try {
      const result = await importer.backup(selectedImportPaths())
      if (result?.ok === false) throw new Error("backup failed")
      state.import.backupCreated = true
      state.import.backupValid = false
    } catch {
      state.import.error = true
    } finally {
      state.import.busy = false
      changed.Fire()
    }
  }

  async function verifyImportBackup() {
    const importer = importApi()
    if (!hasMethods(importer, ["verify"])) return
    if (!state.import.preview) return
    state.import.busy = true
    state.import.error = false
    state.import.backupValid = false
    changed.Fire()
    try {
      const result = await importer.verify({
        backupPath: selectedImportPaths().backupPath,
        databasePath: selectedImportPaths().databasePath,
      })
      state.import.backupValid = result?.valid === true || result?.verified === true
      if (!state.import.backupValid) state.import.error = false
    } catch {
      state.import.error = true
    } finally {
      state.import.busy = false
      changed.Fire()
    }
  }

  async function startImport() {
    const importer = importApi()
    if (!hasMethods(importer, ["import"]) || !state.import.preview || !state.import.backupValid) return
    if (typeof dialog?.ConfirmAsync !== "function") {
      state.import.confirmUnavailable = true
      changed.Fire()
      return
    }
    state.import.confirmUnavailable = false
    state.import.busy = true
    state.import.error = false
    changed.Fire()
    try {
      const previewSummary = state.import.preview.map(([name, count]) =>
        `${t(`prompt.summary.${name}`)}: ${i18n?.Number?.(count) || count}`)
      const accepted = await confirm(
        t("prompt.import.confirmTitle"),
        [
          t("prompt.import.backupScope"),
          t("prompt.import.confirmBody"),
          ...previewSummary,
        ].join("\n\n"),
        t("prompt.import.confirm"),
        true,
      )
      if (!accepted) return
      const result = await importer.import({
        ...selectedImportPaths(),
        confirmed: true,
      })
      if (result?.ok === false) throw new Error("import failed")
      state.import.result = summaryCounts(result)
      state.import.completed = true
    } catch {
      state.import.error = true
    } finally {
      state.import.busy = false
      changed.Fire()
    }
  }

  function renderSummary(counts, emptyKey = "prompt.import.complete") {
    if (!Array.isArray(counts) || !counts.length) return text(t(emptyKey), { color: "text-weak" })
    return ui.row({ gap: 8, wrap: true }, counts.map(([name, count]) => ui.pill({
      text: `${t(`prompt.summary.${name}`)}: ${i18n?.Number?.(count) || count}`,
      tone: "accent",
    })))
  }

  function renderImport(view) {
    return view.Memo("guided-import-panel", changed.Version(), () => {
      const importer = importApi()
      if (!hasMethods(importer, ["preview", "backup", "verify", "import"])) {
        return gate(view, localDataLive, refreshImportContract)
      }
      const hasPaths = validImportPaths(selectedImportPaths())
      const canPreview = hasPaths && !state.import.busy
      const canBackup = Boolean(state.import.preview) && !state.import.busy
      const canVerify = Boolean(state.import.preview) && !state.import.busy
      const canImport = Boolean(state.import.preview && state.import.backupValid)
        && state.import.pendingRecovery?.sourceMatches !== false
        && !state.import.busy
      return panelRoot([
        header(t("import.title"), t("prompt.import.description")),
        !state.import.preview && !state.import.completed
          ? text(t("prompt.import.nothing"), { color: "text-weak", role: "status" })
          : undefined,
        text(t("prompt.import.pathsRequired"), { color: "text-weak" }),
        text(t("prompt.import.backupScope"), { color: "text-weak" }),
        text(t("prompt.import.standaloneUnavailable"), { color: "status-warning", role: "status" }),
        ui.col({ gap: 8 }, [
          field(view, "prompt.import.source", fields.importSource, { dir: "ltr" }),
          field(view, "prompt.import.database", fields.importDatabase, { dir: "ltr" }),
          field(view, "prompt.import.backup", fields.importBackup, { dir: "ltr" }),
        ]),
        ui.row({ gap: 8, wrap: true }, [
          button(view, t("prompt.import.preview"), previewImport, {
            variant: "contrast",
            loading: state.import.busy,
            disabled: !canPreview,
          }),
          button(view, t("prompt.import.makeBackup"), createImportBackup, {
            disabled: !canBackup,
          }),
          button(view, t("prompt.import.verifyBackup"), verifyImportBackup, {
            disabled: !canVerify,
          }),
          button(view, t("prompt.import.start"), startImport, {
            variant: "danger",
            loading: state.import.busy,
            disabled: !canImport || typeof dialog?.ConfirmAsync !== "function",
          }),
        ]),
        !state.import.preview ? text(t("prompt.import.previewFirst"), { color: "text-weak" }) : undefined,
        state.import.preview ? ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
          text(t("prompt.import.previewReady"), { color: "text-strong", role: "status" }),
          state.import.pendingRecovery?.sourceMatches === true
            ? text(t("prompt.import.pendingRecoveryMatched"), {
              color: "status-warning",
              role: "status",
              wrap: true,
            })
            : undefined,
          state.import.pendingRecovery?.sourceMatches === false
            ? text(t("prompt.import.pendingRecoveryBlocked"), {
              color: "status-danger",
              role: "alert",
              wrap: true,
            })
            : undefined,
          renderSummary(state.import.preview, "prompt.import.noPreviewCounts"),
          text(state.import.backupValid ? t("prompt.import.backupValid") : t("prompt.import.backupFirst"), {
            color: state.import.backupValid ? "status-success" : "text-weak",
            role: "status",
          }),
          state.import.backupCreated && !state.import.backupValid
            ? text(t("prompt.import.backupReady"), { color: "text-weak" })
            : undefined,
          !state.import.backupValid && !state.import.backupCreated
            ? text(t("prompt.import.backupInvalid"), { color: "status-warning" })
            : undefined,
        ]) : undefined,
        state.import.error ? text(t("prompt.failed"), { color: "status-danger", role: "alert" }) : undefined,
        state.import.confirmUnavailable
          ? text(t("prompt.import.confirmUnavailable"), { color: "status-danger", role: "alert" })
          : undefined,
        typeof dialog?.ConfirmAsync !== "function"
          ? text(t("prompt.import.confirmUnavailable"), { color: "status-warning", role: "status" })
          : undefined,
        state.import.completed && state.import.result
          ? ui.frame({ pad: 12, gap: 8, border: "border-weak", radius: 8, fill: "surface-1" }, [
            text(t("prompt.import.complete"), { color: "text-strong", role: "status" }),
            renderSummary(state.import.result),
            text(t("prompt.import.paused"), { color: "text-weak", role: "status" }),
          ])
          : undefined,
      ])
    })
  }

  function addPanel(id, title, description, icon, order, render, onFocus) {
    ctx.AddPanel({
      id,
      title: t(title),
      description: t(description),
      icon,
      order,
      render,
      ...(onFocus ? { onFocus } : {}),
    })
  }

  addPanel(
    PANEL.scheduled,
    "prompt.scheduled.title",
    "prompt.scheduled.description",
    "calendar",
    40,
    renderScheduled,
    loadScheduled,
  )
  addPanel(
    PANEL.saved,
    "prompt.saved.title",
    "prompt.saved.description",
    "bookmark",
    45,
    renderSavedPrompts,
    loadSavedPrompts,
  )
  addPanel(
    PANEL.meetings,
    "meetings.title",
    "prompt.meetings.description",
    "messages-square",
    50,
    renderMeetings,
    loadMeetingProjects,
  )
  addPanel(
    PANEL.import,
    "import.title",
    "prompt.import.description",
    "folder-input",
    60,
    renderImport,
    refreshImportContract,
  )

  return Object.freeze({ panels: Object.values(PANEL) })
}

module.exports = { registerPromptMeetingUi, copyKeys: Object.keys(COPY) }
