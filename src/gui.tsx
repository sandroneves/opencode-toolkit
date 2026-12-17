import { Command, ComposerPill, MenuItem, Panel, Plugin, SettingsPage, Slot, Store, Style } from "@opencode/plugin/gui"
import type { Composer, ComposerPill as ComposerPillContribution, ComposerPillMenuProps, ComposerPillProps, ComposerPillView, MountedSession } from "@opencode/plugin/gui"
import type { MainContext } from "@opencode/plugin/gui/main"
import { Schema } from "effect"
import { For, Show, createSignal } from "solid-js"
import { createStore } from "solid-js/store"
import { catalogs, connectedAccountCountLabel, translate, translateText } from "./i18n"
import { buildProjectMenuTargets } from "./project-menu-targets"
import { moveSession } from "./session-move"
import { composeAsyncSetup, composeSetup, type AsyncSetup, type Setup } from "./setup"
import { ProviderUsage, type ProviderUsageAccount, type ProviderUsageResult } from "./provider-usage/rpc"
import { accountEmail, bestAccountID, compactAccountLabel, compactUsageWindowLabel, formatPercent, formatPlan, knownPercent, quotaPillAccessibleSummary, quotaPillSummary, quotaSummaryTone, supportsCredentialActivation, usageText } from "./provider-usage/format"
import { Dashboard } from "./provider-usage/ui/dashboard"
import { PanelTabs } from "./provider-usage/ui/panel"
import { ProviderUsageSettings, decodeFailoverModelValue, dedupeFailoverModelOptions, encodeFailoverModelValue, withPendingPresetProvider, type FailoverModelOption } from "./provider-usage/ui/settings"
import type { FailoverDestination, ProviderFailoverPolicy } from "./provider-usage/failover-policy"
import { StorageUsage, type StorageSnapshotResult } from "./storage-usage/rpc"
import { StorageSettings, type BackupEstimate, type BackupLastResult } from "./storage-usage/ui/storage-settings"
import type { StorageSettings as StorageSettingsValues } from "./storage-usage/settings"
import type { CleanupPreview } from "./storage-usage/cleanup"
import type { AuditRecord, StorageSchedule } from "./storage-usage/schedule"
import type { BackupProgress, BackupSelection } from "./storage-usage/backup"
import { storageText } from "./i18n"
import { defaultProviderFailoverPolicy } from "./provider-usage/failover-policy"
import { accountQuotaState, decideProviderFailover } from "./provider-usage/failover-decision"
import { UsageAnalytics } from "./provider-usage/ui/analytics-view"
import type { AnalyticsRange, AnalyticsStats } from "./provider-usage/analytics"
import { hasExplicitlyDeselectedAllProviders, selectVisiblePillAccounts, setProviderSelected } from "./provider-usage/preferences"
import { findResetEvents, parseResetSnapshot, resetLabel, resetSnapshot, type ResetSnapshot } from "./provider-usage/reset-events"
import { promptPanelLauncher } from "./ui/prompt-panel-launcher"
import quotaCss from "./provider-usage/ui/dashboard.css?inline"
import promptSurfacesCss from "./ui/prompt-surfaces.css?inline"
import chatgptIcon from "./provider-usage/chatgpt.svg?raw"
import quotaIcon from "./provider-usage/quota.svg?raw"
import { scheduledPromptsMain } from "./scheduled-prompts/main"
import { registerScheduledPromptsUi, scheduledPromptsPanelKey } from "./scheduled-prompts/ui/register"
import { reusablePromptsMain } from "./reusable-prompts/main"
import { registerReusablePromptsUi } from "./reusable-prompts/ui/register"
import { MeetingCapture, DEFAULT_MEETING_CAPTURE_SETTINGS, type MeetingCaptureApi, type MeetingCaptureSettings as MeetingCaptureSettingsValues } from "./meeting-capture/contract"
import { registerMeetingCaptureMain } from "./meeting-capture/main"
import { MeetingCaptureSettings } from "./meeting-capture/ui/settings"
import { MeetingProjectPanel } from "./meeting-capture/ui/panel"
import type { CaptureSettingsView, HelperHealthView, PanelProps as MeetingCapturePanelProps } from "./meeting-capture/ui/types"
import { ScheduledPrompts } from "./scheduled-prompts/contract"

const pluginIcons = { chatgpt: chatgptIcon, quota: quotaIcon }
const pluginStores = {
  providerUsage: Store.global(
    Schema.Struct({ excludedProviderIDs: Schema.Array(Schema.String) }),
    { excludedProviderIDs: [] },
  ),
}
type GuiContext = Parameters<Plugin.Setup<{ icons: typeof pluginIcons; stores: typeof pluginStores }>>[0]
const PILL_LABEL_MAX_WIDTH = 260
const PILL_VIEWPORT_RATIO = 0.78
const RESET_STORAGE_KEY = "codex-usage.reset-snapshot.v1"
const PROVIDER_USAGE_PANEL_ID = "provider-usage"

function providerUsagePanelKey(pluginID: string): string {
  return `${pluginID}:${PROVIDER_USAGE_PANEL_ID}`
}

function readResetSnapshot(): ResetSnapshot {
  try {
    return typeof localStorage === "undefined"
      ? {}
      : parseResetSnapshot(localStorage.getItem(RESET_STORAGE_KEY))
  } catch {
    return {}
  }
}

export function availableComposerWidth(viewportWidth?: number): number {
  return Math.min(PILL_LABEL_MAX_WIDTH, viewportWidth === undefined ? PILL_LABEL_MAX_WIDTH : viewportWidth * PILL_VIEWPORT_RATIO)
}

const toolkitGuiSetup: Setup<GuiContext> = (ctx) => {
    const t = (key: Parameters<typeof translate>[1]) => translate(ctx.locale.locale(), key)
    const [usage, setUsage] = createSignal<ProviderUsageResult>()
    const [usageError, setUsageError] = createSignal<string>()
    const [refreshing, setRefreshing] = createSignal(false)
    const [switching, setSwitching] = createSignal<string>()
    const [now, setNow] = createSignal(Math.floor(Date.now() / 1000))
    const [viewportWidth, setViewportWidth] = createSignal<number | undefined>(
      typeof window === "undefined" ? undefined : window.innerWidth,
    )
    const [analyticsRefreshVersion, setAnalyticsRefreshVersion] = createSignal(0)
    const [failoverPolicies, setFailoverPolicies] = createSignal<ProviderFailoverPolicy[]>([])
    const [failoverModels, setFailoverModels] = createSignal<FailoverModelOption[]>([])
    const [failoverBusy, setFailoverBusy] = createSignal(false)
    // Owned here, outside the Settings page component, so choosing "preset"
    // without a destination yet survives the host remounting the settings
    // page when the destination Select is opened/focused.
    const [pendingPresetProviders, setPendingPresetProviders] = createSignal<ReadonlySet<string>>(new Set())
    const setPendingPresetProvider = (providerID: string, pending: boolean) => {
      setPendingPresetProviders((current) => withPendingPresetProvider(current, providerID, pending))
    }
    const autoFailoverApplied = new Set<string>()
    let autoFailoverInFlight = false
    let failoverPoliciesLoaded = false
    let failoverPoliciesLoadPromise: Promise<void> | undefined
    let stopped = false
    let inflight: Promise<void> | undefined
    let pendingFresh = false
    let eventRefresh: ReturnType<typeof setTimeout> | undefined
    const eventController = new AbortController()
    const updateViewportWidth = () => setViewportWidth(window.innerWidth)
    const refresh = (fresh = false): Promise<void> => {
      if (stopped) return Promise.resolve()
      if (inflight) {
        if (fresh) pendingFresh = true
        return inflight
      }
      setRefreshing(true)
      setNow(Math.floor(Date.now() / 1000))
      inflight = (async () => {
        try {
          const result = await ctx.client.rpc(ProviderUsage).read({ fresh }) as ProviderUsageResult
          if (stopped) return
           if (!result.ok) {
             setUsageError(result.error ? usageTranslate(ctx.locale.locale(), result.error) : usageTranslate(ctx.locale.locale(), "Não foi possível carregar as cotas"))
           } else {
             const previous = readResetSnapshot()
             const resets = findResetEvents(previous, result.accounts)
             try {
               if (typeof localStorage !== "undefined") {
                 localStorage.setItem(RESET_STORAGE_KEY, JSON.stringify(resetSnapshot(result.accounts, previous)))
               }
             } catch {
               // Quota refresh remains available when browser storage is unavailable.
             }
             for (const reset of resets) {
               const account = result.accounts.find((item) => item.id === reset.accountID)
               const email = account ? accountEmail(account) || account.label : "Conta ChatGPT"
               ctx.toast.show({
                 title: `${usageTranslate(ctx.locale.locale(), resetLabel(reset.window))} ${usageTranslate(ctx.locale.locale(), "reiniciada")}`,
                 description: email,
                 variant: "success",
               })
             }
             setUsage(result)
             setUsageError(undefined)
             if (!stopped) void tryAutoFailover(result.accounts)
          }
        } catch {
          if (!stopped) setUsageError(usageTranslate(ctx.locale.locale(), "Não foi possível carregar as cotas"))
        } finally {
          inflight = undefined
          if (!stopped) setRefreshing(false)
          if (pendingFresh && !stopped) {
            pendingFresh = false
            void refresh(true)
          }
        }
      })()
      return inflight
    }
    const refreshAll = () => {
      setAnalyticsRefreshVersion((value) => value + 1)
      void refresh(true)
    }
    const [storageSnapshot, setStorageSnapshot] = createSignal<StorageSnapshotResult>()
    const [storageError, setStorageError] = createSignal(false)
    const [storageRefreshing, setStorageRefreshing] = createSignal(false)
    const loadStorage = (fresh = false) => {
      if (stopped || storageRefreshing()) return
      setStorageRefreshing(true)
      void (async () => {
        try {
          const result = await ctx.client.rpc(StorageUsage).scan({ fresh }) as unknown as StorageSnapshotResult
          if (!stopped) {
            setStorageSnapshot(result)
            setStorageError(false)
          }
        } catch {
          if (!stopped) setStorageError(true)
        } finally {
          if (!stopped) setStorageRefreshing(false)
        }
      })()
    }
    const [storageSettings, setStorageSettings] = createSignal<StorageSettingsValues>()
    const [cleanupPreviewState, setCleanupPreviewState] = createSignal<CleanupPreview>()
    const [cleanupBusy, setCleanupBusy] = createSignal(false)
    const [cleanupResult, setCleanupResult] = createSignal<{ freedBytes: number; deleted: number; skipped: number }>()
    const [scheduleState, setScheduleState] = createSignal<StorageSchedule>()
    const [auditRuns, setAuditRuns] = createSignal<AuditRecord[]>([])
    const [backupEstimateState, setBackupEstimateState] = createSignal<BackupEstimate>()
    const [backupStatusState, setBackupStatusState] = createSignal<
      { running: boolean; progress?: BackupProgress; lastResult?: BackupLastResult } | undefined
    >()
    const loadStorageSettings = async () => {
      try {
        const result = await ctx.client.rpc(StorageUsage).settingsRead({}) as unknown as StorageSettingsValues
        if (!stopped) setStorageSettings(result)
      } catch {}
    }
    const writeStorageSettings = (settings: StorageSettingsValues) => {
      setStorageSettings(settings)
      void (async () => {
        try {
          const result = await ctx.client.rpc(StorageUsage).settingsWrite({ settings }) as unknown as StorageSettingsValues
          if (!stopped) setStorageSettings(result)
        } catch {}
      })()
    }
    const loadSchedule = async () => {
      try {
        const [schedule, history] = await Promise.all([
          ctx.client.rpc(StorageUsage).scheduleRead({}) as unknown as Promise<StorageSchedule>,
          ctx.client.rpc(StorageUsage).scheduleHistory({}) as unknown as Promise<{ runs: AuditRecord[] }>,
        ])
        if (!stopped) {
          setScheduleState(schedule)
          setAuditRuns(history.runs)
        }
      } catch {}
    }
    const writeSchedule = (schedule: StorageSchedule) => {
      setScheduleState(schedule)
      void (async () => {
        try {
          const result = await ctx.client.rpc(StorageUsage).scheduleWrite({ schedule }) as unknown as StorageSchedule
          if (!stopped) setScheduleState(result)
        } catch {}
      })()
    }
    const loadCleanupPreview = () => {
      if (stopped || cleanupBusy()) return
      setCleanupBusy(true)
      setCleanupResult(undefined)
      void (async () => {
        try {
          const result = await ctx.client.rpc(StorageUsage).cleanupPreview({}) as unknown as CleanupPreview
          if (!stopped) setCleanupPreviewState(result)
          void loadSchedule()
        } catch {
          if (!stopped) ctx.toast.show({ title: storageText(ctx.locale.locale(), "storage.cleanup.title"), variant: "error" })
        } finally {
          if (!stopped) setCleanupBusy(false)
        }
      })()
    }
    const executeCleanupPaths = (paths: string[]) => {
      if (stopped || cleanupBusy()) return
      setCleanupBusy(true)
      void (async () => {
        try {
          const result = await ctx.client.rpc(StorageUsage).cleanupExecute({ paths }) as unknown as {
            outcomes: { status: string }[]
            totalFreedBytes: number
          }
          if (!stopped) {
            setCleanupResult({
              freedBytes: result.totalFreedBytes,
              deleted: result.outcomes.filter((o) => o.status === "deleted").length,
              skipped: result.outcomes.filter((o) => o.status !== "deleted").length,
            })
            setCleanupPreviewState(undefined)
            loadStorage(true)
          }
        } catch {
          if (!stopped) ctx.toast.show({ title: storageText(ctx.locale.locale(), "storage.cleanup.title"), variant: "error" })
        } finally {
          if (!stopped) setCleanupBusy(false)
        }
      })()
    }
    const pollBackupStatus = () => {
      if (stopped) return
      void (async () => {
        try {
          const status = await ctx.client.rpc(StorageUsage).backupStatus({}) as unknown as {
            running: boolean
            progress?: BackupProgress
            lastResult?: BackupLastResult
          }
          if (stopped) return
          setBackupStatusState(status)
          if (status.running) setTimeout(pollBackupStatus, 1500)
        } catch {}
      })()
    }
    const loadBackupEstimate = (selection: BackupSelection, destination: string) => {
      void (async () => {
        try {
          const result = await ctx.client.rpc(StorageUsage).backupEstimate({ selection, destination }) as unknown as BackupEstimate
          if (!stopped) setBackupEstimateState(result)
        } catch {}
      })()
    }
    const startBackup = (selection: BackupSelection, destination: string) => {
      void (async () => {
        try {
          const result = await ctx.client.rpc(StorageUsage).backupStart({ selection, destination }) as unknown as {
            started: boolean
            error?: string
          }
          if (stopped) return
          if (result.started) pollBackupStatus()
          else if (result.error) ctx.toast.show({ title: result.error, variant: "error" })
        } catch {}
      })()
    }
    const cancelBackup = () => {
      void (async () => {
        try {
          await ctx.client.rpc(StorageUsage).backupCancel({})
          pollBackupStatus()
        } catch {}
      })()
    }
    void loadStorageSettings()
    void loadSchedule()

    // --- Meeting capture (Update 015): settings + project panel wiring ---
    // Presentational components carry pt-BR literals (designer lane debt:
    // localization wiring is a follow-up); data flows through the
    // meeting-capture main IPC contract, saved-prompt choices through the
    // scheduled-prompts contract's savedPrompts() listing.
    const mcIpc = (() => {
      try {
        return ctx.main(MeetingCapture) as unknown as MeetingCaptureApi
      } catch {
        return undefined
      }
    })()
    const [mcSettings, setMcSettings] = createSignal<MeetingCaptureSettingsValues>()
    const [mcState, setMcState] = createSignal<any>()
    const [mcLoading, setMcLoading] = createSignal(true)
    const [mcError, setMcError] = createSignal<string>()
    const [mcSavedPrompts, setMcSavedPrompts] = createSignal<{ id: string; title: string }[]>([])
    const [mcPanelData, setMcPanelData] = createSignal<any>()
    const [mcPanelLoading, setMcPanelLoading] = createSignal(false)
    const mcFail = (error: unknown) => {
      if (!stopped) setMcError(error instanceof Error ? error.message : String(error))
    }
    const loadMcPanel = async (projectKey: string) => {
      if (!mcIpc || stopped) return
      setMcPanelLoading(true)
      try {
        const panel = await mcIpc.getProjectPanel({ projectKey }) as any
        if (!stopped) setMcPanelData(panel)
      } catch (error) {
        mcFail(error)
      } finally {
        if (!stopped) setMcPanelLoading(false)
      }
    }
    const loadMc = async () => {
      if (!mcIpc) {
        if (!stopped) setMcLoading(false)
        return
      }
      try {
        const [settings, state, projectsResult] = await Promise.all([
          mcIpc.getSettings(),
          mcIpc.getState(),
          mcIpc.listProjects() as Promise<any>,
        ])
        if (stopped) return
        setMcSettings(settings)
        setMcState(state)
        const projects = Array.isArray(projectsResult?.projects) ? projectsResult.projects : []
        if (projects.length > 0 && typeof projects[0]?.key === "string") {
          void loadMcPanel(projects[0].key)
        }
      } catch (error) {
        mcFail(error)
      } finally {
        if (!stopped) setMcLoading(false)
      }
      try {
        const scheduledIpc = ctx.main(ScheduledPrompts) as unknown as { savedPrompts?: () => Promise<any> }
        const summaries = await scheduledIpc.savedPrompts?.()
        if (!stopped && Array.isArray(summaries)) {
          setMcSavedPrompts(summaries.filter((s: any) => s && typeof s.id === "string").map((s: any) => ({ id: s.id, title: s.title ?? s.id })))
        }
      } catch {}
    }
    const mcUnsubscribe = (mcIpc as any)?.on?.("state", (event: any) => {
      if (!stopped) setMcState(event)
    })
    void loadMc()
    const mcRefresh = async () => {
      await loadMc()
      const key = mcPanelData()?.projectKey
      if (key) await loadMcPanel(key)
    }
    const mcCall = async (fn: () => Promise<unknown>) => {
      try {
        await fn()
        await mcRefresh()
      } catch (error) {
        mcFail(error)
      }
    }
    const mcSettingsView = (): CaptureSettingsView => {
      const s = mcSettings() ?? DEFAULT_MEETING_CAPTURE_SETTINGS
      const raw = mcState()?.state as string | undefined
      return {
        armed: s.armed,
        state:
          raw === "processing" ? "processing"
          : raw === "recording" || raw === "paused" ? "recording"
          : raw === "armed" ? "armed"
          : "idle",
        helperPaths: { audio: s.audioHelperPath, stt: s.sttHelperPath },
        sttModel: s.sttModel,
        retentionDays: s.retentionDays,
        providerNotice:
          "A geração de artefatos usa o provedor/modelo da sessão configurada no OpenCode e envia o texto da transcrição a esse provedor. Áudio e frames permanecem somente neste computador.",
        promptRefs: {
          daily: s.promptRefs.daily ?? "",
          minutes: s.promptRefs.minutes ?? "",
          processDetail: s.promptRefs["process-detail"] ?? "",
        },
      }
    }
    const mcHelpersView = (): HelperHealthView[] => {
      const health = mcState()?.health
      const out: HelperHealthView[] = []
      if (health?.audioHelper) out.push({ name: "Captura de áudio", path: health.audioHelper.path ?? "", ok: Boolean(health.audioHelper.ok), reason: health.audioHelper.reason })
      if (health?.sttHelper) out.push({ name: "Transcrição (STT)", path: health.sttHelper.path ?? "", ok: Boolean(health.sttHelper.ok), reason: health.sttHelper.reason })
      return out
    }
    const mcSaveSettings = (next: CaptureSettingsView) => {
      void mcCall(async () => {
        if (!mcIpc) throw new Error("meeting-capture unavailable")
        const saved = await mcIpc.saveSettings({
          settings: {
            audioHelperPath: next.helperPaths.audio,
            sttHelperPath: next.helperPaths.stt,
            sttModel: next.sttModel,
            retentionDays: next.retentionDays,
            armed: next.armed,
            promptRefs: {
              daily: next.promptRefs.daily || undefined,
              minutes: next.promptRefs.minutes || undefined,
              "process-detail": next.promptRefs.processDetail || undefined,
            },
          },
        })
        if (!stopped) setMcSettings(saved)
      })
    }
    const mcConfirmSpeakers = () => {
      const panel = mcPanelData()
      const target = (Array.isArray(panel?.meetings) ? panel.meetings : []).find((m: any) => !m.speakersConfirmed)
      if (!panel?.projectKey || !target?.id) return
      void mcCall(async () => {
        await mcIpc?.confirmSpeakers({ projectKey: panel.projectKey, meetingId: target.id, corrections: {} })
      })
    }
    const mcSaveContext = (context: string) => {
      const panel = mcPanelData()
      const project = panel?.project ?? {}
      if (!panel?.projectKey) return
      void mcCall(async () => {
        await mcIpc?.saveProject({
          project: {
            key: panel.projectKey,
            title: project.title ?? "Projeto",
            client: project.client ?? "",
            context,
            createdAt: project.createdAt ?? Date.now(),
          },
        })
      })
    }
    const mcPanelProps = (): MeetingCapturePanelProps => {
      const panel = mcPanelData()
      const project = panel?.project ?? {}
      const meetings = Array.isArray(panel?.meetings) ? panel.meetings : []
      const today = Array.isArray(panel?.dailyEntries) ? panel.dailyEntries : []
      return {
        projectTitle: project.title ?? "Projeto",
        client: project.client ?? "",
        context: project.context ?? "",
        today,
        openCommitments: today.flatMap((person: any) =>
          (Array.isArray(person?.todo) ? person.todo : []).map((item: string) => ({ person: person.person ?? "", item, daysOpen: 0 })),
        ),
        timeline: meetings.map((m: any) => ({
          id: m.id,
          at: typeof m.startedAt === "number" ? m.startedAt : typeof m.createdAt === "number" ? m.createdAt : 0,
          title: m.title ?? m.id,
          typeLabel: m.type ?? "",
          confirmed: Boolean(m.speakersConfirmed),
        })),
        provisionalCount: meetings.filter((m: any) => !m.speakersConfirmed).length,
        loading: mcPanelLoading(),
        error: typeof panel?.reason === "string" ? panel.reason : undefined,
        onConfirmSpeakers: mcConfirmSpeakers,
        onOpenMeeting: (id: string) =>
          ctx.toast.show({ title: id, description: "Artefatos ficam na pasta do projeto (userData/opencode-toolkit/meetings)." }),
        onSaveContext: mcSaveContext,
      }
    }

    const activate = async (account: ProviderUsageAccount) => {
      if (switching()) return
      setSwitching(account.id)
      try {
        const result = await ctx.client.rpc(ProviderUsage).activate({ credentialID: account.id }) as { ok: boolean; error?: string }
        if (!result.ok) throw new Error(result.error ?? "Não foi possível trocar a conta")
        await refresh(true)
        ctx.toast.show({
          title: usageTranslate(ctx.locale.locale(), "Conta do provedor alterada"),
          description: accountEmail(account) || account.label,
          variant: "success",
        })
      } catch {
        ctx.toast.show({ title: usageTranslate(ctx.locale.locale(), "Não foi possível trocar a conta"), variant: "error" })
      } finally {
        if (!stopped) setSwitching(undefined)
      }
    }
    const stale = (account: ProviderUsageAccount) =>
      Boolean(usageError()) || Boolean(account.fetchedAt && now() - account.fetchedAt > 300)
    const bestID = () => bestAccountID((usage()?.accounts ?? []).filter((account) => !account.providerID || account.providerID === "openai"))
    const failoverPolicyFor = (providerID: string | undefined): ProviderFailoverPolicy | undefined => {
      const normalized = providerID?.trim().toLowerCase()
      if (!normalized) return undefined
      return failoverPolicies().find((policy) => policy.providerID.trim().toLowerCase() === normalized)
        ?? defaultProviderFailoverPolicy(normalized)
    }
    const loadFailoverPolicies = async (): Promise<void> => {
      try {
        const result = await ctx.client.rpc(ProviderUsage).failoverRead({}) as unknown as {
          ok: boolean
          policies?: ProviderFailoverPolicy[]
          error?: string
        }
        if (stopped || !result.ok) return
        setFailoverPolicies(Array.isArray(result.policies) ? result.policies : [])
      } catch {
        // Failover settings fall back to per-provider defaults in the UI.
      }
    }
    const loadFailoverPoliciesOnce = (): Promise<void> => {
      if (failoverPoliciesLoaded) return Promise.resolve()
      failoverPoliciesLoadPromise ??= loadFailoverPolicies().then(() => {
        if (!stopped) failoverPoliciesLoaded = true
      })
      return failoverPoliciesLoadPromise
    }
    const saveFailoverPolicy = async (policy: ProviderFailoverPolicy): Promise<void> => {
      if (failoverBusy()) return
      setFailoverBusy(true)
      try {
        const result = await ctx.client.rpc(ProviderUsage).failoverWrite({ policy }) as unknown as {
          ok: boolean
          policies?: ProviderFailoverPolicy[]
          error?: string
        }
        if (!result.ok) throw new Error(result.error ?? "save failed")
        if (stopped) return
        failoverPoliciesLoaded = true
        if (Array.isArray(result.policies)) {
          setFailoverPolicies(result.policies)
        } else {
          setFailoverPolicies((current) => {
            const next = current.filter((item) => item.providerID !== policy.providerID)
            next.push(policy)
            return next
          })
        }
      } catch {
        if (!stopped) {
          ctx.toast.show({
            title: usageTranslate(ctx.locale.locale(), "Não foi possível salvar a configuração de falha de cota."),
            variant: "error",
          })
        }
      } finally {
        if (!stopped) setFailoverBusy(false)
      }
    }
    const currentModelClient = () => ctx.sessions.current()?.server.client ?? ctx.client
    let failoverModelsInflight: Promise<FailoverModelOption[]> | undefined
    let failoverModelsLoaded = false
    let failoverModelsClient: typeof ctx.client | undefined
    const loadFailoverModels = (client: typeof ctx.client, force = false): Promise<FailoverModelOption[]> => {
      // Only reuse the cache for the client it was loaded from, and never
      // cache an empty/failed catalog: the first client tried at setup may
      // be a fallback with no chat models, which must not block a retry
      // from the current session's client.
      if (!force && failoverModelsLoaded && failoverModelsClient === client) return Promise.resolve(failoverModels())
      if (failoverModelsInflight) return failoverModelsInflight
      failoverModelsInflight = (async () => {
        try {
          const output = await client.model.list({ types: ["chat"] })
          const rows = Array.isArray(output.data) ? output.data : []
          const models = dedupeFailoverModelOptions(rows
            .filter((model) => model.enabled && model.providerID && model.id)
            .map((model) => ({
              providerID: String(model.providerID),
              modelID: model.id,
              name: model.name?.trim() || model.id,
            }))
            .sort((a, b) => a.providerID.localeCompare(b.providerID) || a.name.localeCompare(b.name) || a.modelID.localeCompare(b.modelID))
            .map((model): FailoverModelOption => ({
              providerID: model.providerID,
              modelID: model.modelID,
              label: `${model.providerID} · ${model.name}`,
            })))
          if (!stopped) {
            setFailoverModels(models)
            failoverModelsLoaded = models.length > 0
            if (models.length > 0) failoverModelsClient = client
          }
          return models
        } catch {
          if (!stopped) {
            setFailoverModels([])
            failoverModelsLoaded = false
          }
          return []
        } finally {
          failoverModelsInflight = undefined
        }
      })()
      return failoverModelsInflight
    }
    const failoverDestinationAvailable = (policy: ProviderFailoverPolicy | undefined): boolean => {
      if (!policy?.destination) return false
      return failoverModels().some(
        (model) => model.providerID === policy.destination!.providerID && model.modelID === policy.destination!.modelID,
      )
    }
    const modelLabelFor = (destination: FailoverDestination, models: readonly FailoverModelOption[]): string =>
      models.find((model) => model.providerID === destination.providerID && model.modelID === destination.modelID)?.label
      ?? `${destination.providerID} · ${destination.modelID}`
    const applyFailoverModel = (
      composer: Composer,
      destination: FailoverDestination,
      models: readonly FailoverModelOption[],
      providerLabel: string,
    ): boolean => {
      const label = modelLabelFor(destination, models)
      const applied = composer.setModel({
        providerID: destination.providerID,
        modelID: destination.modelID,
        ...(destination.variant ? { variant: destination.variant } : {}),
      })
      if (!applied) {
        ctx.toast.show({
          title: usageTranslate(ctx.locale.locale(), "Não foi possível aplicar o modelo selecionado."),
          variant: "error",
        })
        return false
      }
      ctx.toast.show({
        title: usageTranslate(ctx.locale.locale(), "Modelo da sessão alterado para {model}", { model: label }),
        description: usageTranslate(ctx.locale.locale(), "Cota da conta ativa esgotada em {provider}.", { provider: providerLabel }),
        variant: "success",
      })
      return true
    }
    const pruneAutoFailoverEpisodes = (accounts: readonly ProviderUsageAccount[]): void => {
      for (const episodeKey of [...autoFailoverApplied]) {
        const [providerID, sourceAccountID] = episodeKey.split("\0")
        if (!providerID || !sourceAccountID) {
          autoFailoverApplied.delete(episodeKey)
          continue
        }
        const source = accounts.find(
          (account) => account.id === sourceAccountID && account.providerID?.trim().toLowerCase() === providerID,
        )
        if (!source || accountQuotaState(source, now()) !== "exhausted") {
          autoFailoverApplied.delete(episodeKey)
        }
      }
    }
    const tryAutoFailover = async (accounts: readonly ProviderUsageAccount[]): Promise<void> => {
      if (stopped || autoFailoverInFlight || failoverBusy()) return
      await loadFailoverPoliciesOnce()
      if (stopped || autoFailoverInFlight || refreshing() || failoverBusy()) return
      pruneAutoFailoverEpisodes(accounts)
      const policies = failoverPolicies()
      if (policies.length === 0) return
      autoFailoverInFlight = true
      try {
        for (const policy of policies) {
          if (stopped) return
          const decision = decideProviderFailover({
            policy,
            accounts,
            destinationAvailable: policy.destination && failoverDestinationAvailable(policy) ? true : undefined,
            nowSec: now(),
          })
          const sourceAccount = accounts.find(
            (account) => account.active && account.providerID?.trim().toLowerCase() === decision.providerID,
          )
          if (decision.action === "same-account") {
            if (decision.supported !== false || !policy.accountSwitchEnabled || !sourceAccount) continue
            if (!supportsCredentialActivation(sourceAccount)) continue
            const candidate = accounts.find((account) => account.id === decision.accountID)
            if (!candidate) continue
            const episodeKey = `${decision.providerID}\0${sourceAccount.id}\0${candidate.id}`
            if (autoFailoverApplied.has(episodeKey)) continue
            autoFailoverApplied.add(episodeKey)
            await activate(candidate)
            break
          }
          if (decision.action !== "preset" && decision.action !== "ask") continue
          if (!sourceAccount) continue
          const session = ctx.sessions.current()
          const screen = ctx.screen.current()
          const composer = screen?.composer
          const visit = session?.visit
          if (!session || !screen || !composer || !visit) continue
          if (composer.model()?.providerID?.trim().toLowerCase() !== decision.providerID) continue
          const routeStillMatches = () => {
            const current = ctx.sessions.current()
            return current?.key === session.key && current.visit === visit
          }
          const composerStillRouted = () =>
            routeStillMatches() && composer.model()?.providerID?.trim().toLowerCase() === decision.providerID
          const providerLabel = sourceAccount.providerName || sourceAccount.providerID || decision.providerID
          if (decision.action === "preset") {
            const destination = decision.destination
            const episodeKey = `${decision.providerID}\0${sourceAccount.id}\0${session.key}\0${destination.providerID}\0${destination.modelID}`
            if (autoFailoverApplied.has(episodeKey)) continue
            autoFailoverApplied.add(episodeKey)
            const models = await loadFailoverModels(session.server.client, true)
            if (stopped) return
            if (!composerStillRouted()) continue
            const destinationAvailableNow = models.some(
              (model) => model.providerID === destination.providerID && model.modelID === destination.modelID,
            )
            if (!destinationAvailableNow) {
              ctx.toast.show({
                title: usageTranslate(ctx.locale.locale(), "Não foi possível aplicar o modelo selecionado."),
                variant: "error",
              })
              continue
            }
            applyFailoverModel(composer, destination, models, providerLabel)
            continue
          }
          const episodeKey = `${decision.providerID}\0${sourceAccount.id}\0${session.key}`
          if (autoFailoverApplied.has(episodeKey)) continue
          autoFailoverApplied.add(episodeKey)
          const models = await loadFailoverModels(session.server.client, true)
          if (stopped) return
          if (!composerStillRouted()) continue
          if (models.length === 0) {
            ctx.toast.show({
              title: usageTranslate(ctx.locale.locale(), "Nenhum modelo de chat disponível para continuar."),
              variant: "error",
            })
            continue
          }
          const selection = await ctx.dialogs.select({
            title: usageTranslate(ctx.locale.locale(), "Escolha outro modelo"),
            placeholder: usageTranslate(ctx.locale.locale(), "Escolha um modelo…"),
            options: models.map((model) => ({
              title: model.label,
              description: model.modelID,
              value: encodeFailoverModelValue(model),
            })),
          })
          if (!selection || stopped) continue
          const destination = decodeFailoverModelValue(selection)
          if (!destination) continue
          if (!composerStillRouted()) continue
          applyFailoverModel(composer, destination, models, providerLabel)
        }
      } finally {
        autoFailoverInFlight = false
      }
    }
    const failoverActionFor = (account: ProviderUsageAccount): { label: string } | undefined => {
      if (!account.active || !account.limitReached) return undefined
      const policy = failoverPolicyFor(account.providerID)
      const decision = decideProviderFailover({
        policy,
        accounts: usage()?.accounts ?? [],
        sourceAccountID: account.id,
        destinationAvailable: failoverDestinationAvailable(policy),
        nowSec: now(),
      })
      if (decision.action === "preset" || decision.action === "ask") {
        return { label: usageTranslate(ctx.locale.locale(), "Continuar com outro modelo…") }
      }
      if (decision.action === "same-account") {
        return { label: usageTranslate(ctx.locale.locale(), "Trocar de conta") }
      }
      return undefined
    }
    const prepareFailover = async (account: ProviderUsageAccount): Promise<void> => {
      const session = ctx.sessions.current()
      const screen = ctx.screen.current()
      const composer = screen?.composer
      const visit = session?.visit
      if (!session || !screen || !composer || !visit) {
        ctx.toast.show({
          title: usageTranslate(ctx.locale.locale(), "Recuperação indisponível: abra uma conversa para continuar com outro modelo."),
          variant: "error",
        })
        return
      }
      const routeStillMatches = () => {
        const current = ctx.sessions.current()
        return current?.id === session.id && current.visit === visit
      }
      const providerLabel = account.providerName || account.providerID || "OpenAI"
      const askForModel = async (models: readonly FailoverModelOption[]): Promise<void> => {
        if (models.length === 0) {
          ctx.toast.show({
            title: usageTranslate(ctx.locale.locale(), "Nenhum modelo de chat disponível para continuar."),
            variant: "error",
          })
          return
        }
        const selection = await ctx.dialogs.select({
          title: usageTranslate(ctx.locale.locale(), "Escolha outro modelo"),
          placeholder: usageTranslate(ctx.locale.locale(), "Escolha um modelo…"),
          options: models.map((model) => ({
            title: model.label,
            description: model.modelID,
            value: encodeFailoverModelValue(model),
          })),
        })
        if (!selection || stopped) return
        const destination = decodeFailoverModelValue(selection)
        if (!destination) return
        if (!routeStillMatches()) return
        applyFailoverModel(composer, destination, models, providerLabel)
      }
      const models = await loadFailoverModels(session.server.client, true)
      if (stopped) return
      const policy = failoverPolicyFor(account.providerID)
      const presetDestination = policy?.destination
      const destinationAvailable = presetDestination !== undefined && models.some(
        (model) => model.providerID === presetDestination.providerID && model.modelID === presetDestination.modelID,
      )
      const decision = decideProviderFailover({
        policy,
        accounts: usage()?.accounts ?? [],
        sourceAccountID: account.id,
        destinationAvailable,
        nowSec: now(),
      })
      if (decision.action === "preset" && decision.destination) {
        const label = modelLabelFor(decision.destination, models)
        const confirmed = await ctx.dialogs.confirm({
          title: usageTranslate(ctx.locale.locale(), "Usar {model} como modelo desta sessão?", { model: label }),
          description: usageTranslate(ctx.locale.locale(), "O modelo muda somente após sua confirmação e vale para os próximos prompts desta sessão. Nada é reenviado automaticamente."),
          confirm: usageTranslate(ctx.locale.locale(), "Usar este modelo"),
        })
        if (!confirmed || stopped) return
        if (!routeStillMatches()) return
        applyFailoverModel(composer, decision.destination, models, providerLabel)
        return
      }
      if (decision.action === "ask" || decision.action === "preset") {
        await askForModel(models)
        return
      }
      if (decision.action === "same-account") {
        const candidate = (usage()?.accounts ?? []).find((item) => item.id === decision.accountID)
        if (candidate && supportsCredentialActivation(candidate)) {
          await activate(candidate)
          return
        }
        ctx.toast.show({
          title: usageTranslate(ctx.locale.locale(), "Troque de conta manualmente em Cotas"),
          description: usageTranslate(ctx.locale.locale(), "A troca automática de conta isolada não está disponível neste host. Na lista de cotas, use Usar em outra conta deste provedor."),
        })
        return
      }
      ctx.toast.show({
        title: usageTranslate(ctx.locale.locale(), "Limite atingido"),
        description: usageTranslate(ctx.locale.locale(), "Nenhuma recuperação automática está configurada para este provedor."),
      })
    }
    const renderProviderUsage = (idPrefix: string, closePopover?: () => void) => (
      <PanelTabs
        idPrefix={idPrefix}
        ui={ctx.ui}
        locale={ctx.locale.locale()}
        refresh={refreshAll}
        refreshing={refreshing}
        usage={() => (
          <UsageAnalytics
            idPrefix={`${idPrefix}-analytics`}
            ui={ctx.ui}
            locale={ctx.locale.locale()}
            icon={ctx.icons.quota}
            refreshVersion={analyticsRefreshVersion}
            load={async (range: AnalyticsRange, sessionID?: string) =>
              await ctx.client.rpc(ProviderUsage).analytics({
                range,
                ...(sessionID ? { sessionID } : {}),
              }) as AnalyticsStats}
          />
        )}
        quota={() => (
          <Dashboard
            ui={ctx.ui}
            locale={ctx.locale.locale()}
            icon={ctx.icons.quota}
            providerIcon={ctx.icons.chatgpt}
            data={usage}
            error={usageError}
            refreshing={refreshing}
            switching={switching}
            now={now}
            stale={stale}
            bestID={bestID}
            activate={(selectedAccount) => void activate(selectedAccount)}
            refresh={refreshAll}
            failoverAction={failoverActionFor}
            onFailoverRecovery={(selectedAccount) => void prepareFailover(selectedAccount)}
            openUsage={() => {
              closePopover?.()
              void ctx.system.openExternal("https://chatgpt.com/codex/settings/usage")
            }}
            openConnections={() => {
              closePopover?.()
              ctx.layout.settings("providers")
            }}
          />
        )}
      />
    )
    ctx.add(Style, quotaCss)
    ctx.add(SettingsPage, {
      id: "toolkit",
      title: "Toolkit",
      render: () => {
        return (
          <>
          <ProviderUsageSettings
            ui={ctx.ui}
            locale={ctx.locale.locale()}
            data={usage}
            error={usageError}
            refreshing={refreshing}
            preferences={() => ctx.stores.providerUsage.value}
            setProviderSelected={(providerID, selected) => {
              ctx.stores.providerUsage.update((draft) => {
                const next = setProviderSelected(draft, providerID, selected)
                draft.excludedProviderIDs = [...next.excludedProviderIDs]
              })
            }}
            refresh={refreshAll}
            failoverPolicies={failoverPolicies}
            failoverModels={failoverModels}
            onFailoverPolicyChange={(policy) => void saveFailoverPolicy(policy)}
            failoverBusy={failoverBusy}
            pendingPresetProviders={pendingPresetProviders}
            onPendingPresetProviderChange={setPendingPresetProvider}
            onFailoverModelsRequested={() => void loadFailoverModels(currentModelClient())}
          />
          <StorageSettings
            ui={ctx.ui}
            locale={ctx.locale.locale()}
            snapshot={storageSnapshot}
            error={storageError}
            refreshing={storageRefreshing}
            refresh={() => loadStorage(true)}
            settings={storageSettings}
            onSettingsWrite={writeStorageSettings}
            cleanup={{
              preview: cleanupPreviewState,
              busy: cleanupBusy,
              result: cleanupResult,
              onPreview: loadCleanupPreview,
              onExecute: executeCleanupPaths,
              confirm: (message) =>
                ctx.dialogs.confirm({
                  title: message,
                  confirm: storageText(ctx.locale.locale(), "storage.cleanup.deleteSelected"),
                  danger: true,
                }),
            }}
            schedule={{ value: scheduleState, runs: auditRuns, onWrite: writeSchedule }}
            backup={{
              status: backupStatusState,
              estimate: backupEstimateState,
              onEstimate: loadBackupEstimate,
              onStart: startBackup,
              onCancel: cancelBackup,
            }}
          />
          <MeetingCaptureSettings
            settings={mcSettingsView()}
            helpers={mcHelpersView()}
            savedPrompts={mcSavedPrompts()}
            loading={mcLoading()}
            error={mcError()}
            onToggleArmed={() => {
              const next = !(mcSettings()?.armed ?? false)
              void mcCall(async () => {
                await mcIpc?.setArmed({ armed: next })
                await mcIpc?.saveSettings({ settings: { ...(mcSettings() ?? DEFAULT_MEETING_CAPTURE_SETTINGS), armed: next } })
              })
            }}
            onPauseToggle={() => void mcCall(async () => { await mcIpc?.pauseToggle() })}
            onStop={() => void mcCall(async () => { await mcIpc?.stop() })}
            onDiscard={() => void mcCall(async () => { await mcIpc?.discard() })}
            onSave={mcSaveSettings}
          />
          </>
        )
      },
    })
    ctx.add(ComposerPill, {
      id: "provider-usage",
      order: 20,
      show: (_input: ComposerPillProps): ComposerPillView | undefined => {
        const accounts = usage()?.accounts ?? []
        const preferences = ctx.stores.providerUsage.value
        const active = selectVisiblePillAccounts(accounts, preferences)
        if (hasExplicitlyDeselectedAllProviders(accounts, preferences)) return undefined
        if (active.length === 0) {
          if (!usage() && !usageError()) return undefined
          return {
            label: usage()
              ? accounts.length
                ? usageTranslate(ctx.locale.locale(), "Cotas por provedor")
                : usageTranslate(ctx.locale.locale(), "Nenhuma conta de provedor vinculada")
              : usageTranslate(ctx.locale.locale(), "Cotas indisponíveis"),
             icon: ctx.icons.quota,
            tone: "warning",
            title: usageTranslate(ctx.locale.locale(), "Cotas por provedor"),
          }
        }
        const summary = quotaPillSummary(active, availableComposerWidth(viewportWidth()), ctx.locale.locale())
        const tones = active.map(quotaSummaryTone)
        const tone = tones.includes("danger")
          ? "danger"
          : tones.some((item) => item === "warning" || item === "muted")
            ? "warning"
            : "success"
        return {
          label: summary,
          icon: ctx.icons.quota,
          tone,
          title: `${usageTranslate(ctx.locale.locale(), "Cotas por provedor")} — ${quotaPillAccessibleSummary(active, ctx.locale.locale())}`,
        }
      },
      menu: (input: ComposerPillMenuProps) => renderProviderUsage("provider-usage-popover", input.close),
    } satisfies ComposerPillContribution)
    const providerUsagePanelTab = {
      id: PROVIDER_USAGE_PANEL_ID,
      get title() {
        return t("menu.providerUsage")
      },
      label: () => (
        <div
          style={{
            display: "flex",
            "align-items": "center",
            gap: "4px",
            width: "100%",
            "justify-content": "flex-start",
            "text-align": "left",
          }}
        >
          <ctx.ui.Icon name={ctx.icons.quota} size="small" />
          <span>{t("menu.providerUsage")}</span>
        </div>
      ),
      fallback: false,
    }
    ctx.add(Panel, {
      id: PROVIDER_USAGE_PANEL_ID,
      region: "side",
      wide: true,
      list: () => [providerUsagePanelTab],
      render: () => (
        <div class="codex-provider-usage-side-panel">
          {renderProviderUsage("provider-usage-side-panel")}
        </div>
      ),
    })
    const meetingCapturePanelTab = {
      id: "meeting-capture",
      get title() {
        return "Reuniões"
      },
      label: () => (
        <div
          style={{
            display: "flex",
            "align-items": "center",
            gap: "4px",
            width: "100%",
            "justify-content": "flex-start",
            "text-align": "left",
          }}
        >
          <span>Reuniões</span>
        </div>
      ),
      fallback: false,
    }
    ctx.add(Panel, {
      id: "meeting-capture",
      region: "side",
      wide: true,
      list: () => [meetingCapturePanelTab],
      render: () => {
        const panel = mcPanelProps()
        return (
          <MeetingProjectPanel
            projectTitle={panel.projectTitle}
            client={panel.client}
            context={panel.context}
            today={panel.today}
            openCommitments={panel.openCommitments}
            timeline={panel.timeline}
            provisionalCount={panel.provisionalCount}
            loading={panel.loading}
            error={panel.error}
            stale={panel.stale}
            onConfirmSpeakers={panel.onConfirmSpeakers}
            onOpenMeeting={panel.onOpenMeeting}
            onSaveContext={panel.onSaveContext}
          />
        )
      },
    })
    ctx.add(MenuItem, () => {
      const accountCount = usage()?.accounts.length
      return promptPanelLauncher(ctx, {
        id: "provider-usage-open-panel",
        panelKey: providerUsagePanelKey(ctx.id),
        icon: ctx.icons.quota,
        keybind: `${ctx.id}.provider-usage-open`,
        title: () => t("menu.providerUsage"),
        description: accountCount === undefined
          ? undefined
          : () => connectedAccountCountLabel(ctx.locale.locale(), accountCount),
      })
    })
    ctx.add(Slot, {
      at: "window.bottom",
      order: 20,
      render: () => <BottomQuotaStrip accounts={() => usage()?.accounts ?? []} locale={ctx.locale.locale()} />,
    })
    const usageTicker = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 15_000)
    const usageRefresh = setInterval(() => void refresh(), 120_000)
    if (typeof window !== "undefined") window.addEventListener("resize", updateViewportWidth)
    void refresh()
    void loadFailoverPoliciesOnce()
    void loadFailoverModels(currentModelClient())
    void (async () => {
      try {
        const stream = ctx.client.event.subscribe({
          types: ["session.idle", "session.execution.succeeded", "credential.switched", "credential.updated"],
          signal: eventController.signal,
        })
        for await (const event of stream) {
          if (stopped) break
          if (eventRefresh) clearTimeout(eventRefresh)
          if (event.type === "session.idle" || event.type === "session.execution.succeeded") {
            eventRefresh = setTimeout(() => void refresh(true), 1_200)
          } else {
            void refresh(true)
          }
        }
      } catch {
        // Event subscriptions are optional; the periodic refresh remains active.
      }
    })()

    type ProjectList = Awaited<ReturnType<typeof ctx.client.project.list>>
    type ProjectMenuState =
      | { status: "loading" }
      | { status: "error" }
      | { status: "ready"; projects: ProjectList }

    const [projectLists, setProjectLists] = createStore<Record<string, ProjectMenuState>>({})

    const moveToProject = async (session: MountedSession, directory: string) => {
      const moving = ctx.toast.show({
        variant: "loading",
        title: t("status.moving"),
        persistent: true,
      })

      try {
        await moveSession(session.server.client, session.id, directory)
        ctx.toast.show({ variant: "success", title: t("status.moved") })
      } catch {
        ctx.toast.show({ variant: "error", title: t("status.failed") })
      } finally {
        moving.dismiss()
      }
    }

    const chooseProject = async (session: MountedSession) => {
      let projects: ProjectList
      try {
        projects = await session.server.client.project.list()
      } catch {
        ctx.toast.show({ variant: "error", title: t("menu.projectsFailed") })
        return
      }

      const targets = buildProjectMenuTargets(projects, session.project?.worktree)
      if (targets.length === 0) {
        ctx.toast.show({ variant: "error", title: t("menu.noProjects") })
        return
      }

      const directory = await ctx.dialogs.select({
        title: t("menu.moveSession"),
        placeholder: t("dialog.searchProjects"),
        options: targets.map((target) => ({
          title: target.label,
          description: target.directory,
          value: target.directory,
        })),
      })
      if (directory) await moveToProject(session, directory)
    }

    ctx.add(Command, {
      id: "provider-usage-open",
      get title() {
        return t("menu.providerUsage")
      },
      bind: "ctrl+alt+q",
      section: "session",
      hidden: true,
      run: () => {
        const session = ctx.sessions.current()
        if (session) ctx.layout.open(providerUsagePanelKey(ctx.id), session)
        else ctx.toast.show({ title: t("status.noActiveSession"), variant: "default" })
      },
    })

    ctx.add(Command, {
      id: "move-session",
      get title() {
        return t("menu.moveSession")
      },
      get enabled() {
        return ctx.sessions.current() !== undefined
      },
      section: "session",
      bind: "mod+shift+m",
      run: () => {
        const session = ctx.sessions.current()
        if (session) void chooseProject(session)
      },
    })

    ctx.add(Slot, {
      at: "session.header",
      render: (input) => (
        <Show when={input.active}>
          <ctx.ui.Menu
            label={t("menu.sessionActions")}
            trigger={input.compact ? "icon" : "button"}
            icon="menu"
            items={[
              {
                label: t("menu.moveSession"),
                icon: "folder",
                keys: ctx.keybinds.keybind(`${ctx.id}.move-session`),
                onSelect: () => void chooseProject(input.session),
              },
              {
                label: t("menu.providerUsage"),
                icon: ctx.icons.quota,
                keys: ctx.keybinds.keybind(`${ctx.id}.provider-usage-open`),
                onSelect: () => ctx.layout.open(providerUsagePanelKey(ctx.id), input.session),
              },
              {
                label: t("menu.scheduledPrompts"),
                icon: "clock",
                onSelect: () => ctx.layout.open(scheduledPromptsPanelKey(ctx.id), input.session),
              },
              {
                label: t("menu.reusablePrompts"),
                icon: "file-document",
                onSelect: () => {
                  ctx.commands.run(`${ctx.id}.reusable-prompts-open`)
                },
              },
            ]}
          />
        </Show>
      ),
    })

    ctx.add(Slot, {
      at: "session.location.menu",
      render: (input) => {
        const state = () => projectLists[input.session.server.id]
        const targets = () => {
          const current = state()
          if (current?.status !== "ready") return []

          return buildProjectMenuTargets(
            current.projects,
            input.session.project?.worktree,
          )
        }

        return (
          <ctx.ui.MenuSub
            label={t("menu.moveSession")}
            icon="folder"
            onOpenChange={(open) => {
              if (!open) return

              const session = input.session
              setProjectLists(session.server.id, { status: "loading" })
              void session.server.client.project.list()
                .then((projects) => {
                  setProjectLists(session.server.id, { status: "ready", projects })
                })
                .catch(() => {
                  setProjectLists(session.server.id, { status: "error" })
                })
            }}
          >
            <Show when={state()?.status === "loading"}>
              <ctx.ui.MenuItem
                label={t("menu.loadingProjects")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <Show when={state()?.status === "error"}>
              <ctx.ui.MenuItem
                label={t("menu.projectsFailed")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <Show when={state()?.status === "ready" && targets().length === 0}>
              <ctx.ui.MenuItem
                label={t("menu.noProjects")}
                disabled
                onSelect={() => {}}
              />
            </Show>
            <For each={targets()}>
              {(target) => (
                <ctx.ui.MenuItem
                  label={target.label}
                  icon="folder"
                  onSelect={() => void moveToProject(input.session, target.directory)}
                />
              )}
            </For>
          </ctx.ui.MenuSub>
        )
      },
    })

    return () => {
      stopped = true
      try { mcUnsubscribe?.() } catch {}
      eventController.abort()
      clearInterval(usageTicker)
      clearInterval(usageRefresh)
      if (eventRefresh) clearTimeout(eventRefresh)
      if (typeof window !== "undefined") window.removeEventListener("resize", updateViewportWidth)
    }
}

function usageTranslate(locale: string, message: string, vars?: Record<string, string | number>): string {
  return usageText(locale, message, vars)
}

function summaryWindows(account: ProviderUsageAccount, locale: string): Array<{ label: string; remaining?: number; text?: string }> {
  if (account.windows?.length) {
    return account.windows.slice(0, 2).map((window, index) => ({
      label: compactUsageWindowLabel(window, index, locale),
      remaining: window.remainingPercent,
      text: window.text,
    }))
  }
  return [
    ...(account.primary ? [{ label: compactUsageWindowLabel(account.primary, 0, locale), remaining: knownPercent(account.primary) }] : []),
    ...(account.secondary ? [{ label: compactUsageWindowLabel(account.secondary, 1, locale), remaining: knownPercent(account.secondary) }] : []),
  ]
}

function bottomPriority(account: ProviderUsageAccount, locale: string): number {
  const known = summaryWindows(account, locale).map((window) => window.remaining).filter((value): value is number => value !== undefined)
  return known.length ? Math.min(...known) : Number.POSITIVE_INFINITY
}

function BottomQuotaStrip(props: { accounts: () => ProviderUsageAccount[]; locale: string }) {
  const accounts = () => [...props.accounts()].sort((a, b) => bottomPriority(a, props.locale) - bottomPriority(b, props.locale))
  return (
    <div class="codex-bottom-strip" aria-label={usageTranslate(props.locale, "Cotas por provedor")}>
      <Show when={accounts().length > 0} fallback={<span class="codex-bottom-empty">{usageTranslate(props.locale, "Cotas por provedor indisponíveis")}</span>}>
        <For each={accounts()}>
          {(account) => (
            <span class={`codex-bottom-provider codex-bottom-provider-${quotaSummaryTone(account)}`}>
              <strong>{account.providerName || account.providerID || "OpenAI"}</strong>
              <span>{compactAccountLabel(account)}</span>
              <Show when={summaryWindows(account, props.locale).length > 0} fallback={<span class="codex-bottom-usage">{usageTranslate(props.locale, "Cota indisponível")}</span>}>
                <For each={summaryWindows(account, props.locale)}>
                  {(window) => <span class="codex-bottom-usage">{window.label} {window.text ? usageTranslate(props.locale, window.text) : formatPercent(window.remaining)}</span>}
                </For>
              </Show>
              <Show when={account.planType}>
                <span class="codex-bottom-plan">{formatPlan(account.planType)}</span>
              </Show>
            </span>
          )}
        </For>
      </Show>
    </div>
  )
}

const scheduledPromptsGuiSetup: Setup<GuiContext> = (ctx) => {
  ctx.add(Style, promptSurfacesCss)
  return registerScheduledPromptsUi(ctx, (locale, key, variables) => translateText(locale, key, variables))
}

const reusablePromptsGuiSetup: Setup<GuiContext> = (ctx) =>
  registerReusablePromptsUi(ctx, (locale, key, variables) => translateText(locale, key, variables))

export const guiSetups: Setup<GuiContext>[] = [toolkitGuiSetup, scheduledPromptsGuiSetup, reusablePromptsGuiSetup]
export const guiMainSetups: AsyncSetup<MainContext>[] = [scheduledPromptsMain, reusablePromptsMain, async (ctx) => { registerMeetingCaptureMain(ctx) }]

export default Plugin.define({
  i18n: catalogs,
  stores: pluginStores,
  icons: pluginIcons,
  setup: composeSetup(guiSetups),
  main: composeAsyncSetup(guiMainSetups),
})
