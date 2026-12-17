import { For, Show, createMemo, onMount, type JSX } from "solid-js"
import type { Plugin, Ui } from "@opencode/plugin/gui"
import type { AppLocaleSource } from "../../provider-usage/format"
import { storageText } from "../../i18n"
import { formatStorageBytes } from "../format"
import type { CategoryId } from "../scan"
import type { StorageSnapshotResult } from "../rpc"
import { normalizeStorageSettings, type StorageSettings } from "../settings"
import type { CleanupCategory, CleanupPreview, CleanupResult } from "../cleanup"
import { nextScheduleRunAt, type AuditRecord, type StorageSchedule } from "../schedule"
import type { BackupProgress, BackupSelection } from "../backup"
import { BackupDialog, backupSummary } from "./backup-dialog"
import { CleanupDialog } from "./cleanup-dialog"

const DATA_CATEGORY_IDS: readonly CategoryId[] = [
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
]

const CACHE_CATEGORY_IDS: readonly CategoryId[] = ["cache-bin", "browser-exports", "models-manifest"]
const CLEANUP_CATEGORIES: readonly CleanupCategory[] = ["staging", "generations", "orphan-keys", "tool-output", "logs"]

export interface StorageSummary {
  pluginCacheBytes: number
  dataBytes: number
  otherCacheBytes: number
}

/** Sums snapshot categories into the three areas shown in the UI. */
export function summarizeStorage(snapshot: StorageSnapshotResult): StorageSummary {
  const sum = (ids: readonly CategoryId[]) =>
    snapshot.categories.filter((c) => ids.includes(c.id)).reduce((total, c) => total + c.bytes, 0)
  return {
    pluginCacheBytes: snapshot.pluginCacheBytes,
    dataBytes: sum(DATA_CATEGORY_IDS),
    otherCacheBytes: sum(CACHE_CATEGORY_IDS),
  }
}

export interface BackupLastResult {
  folder: string
  status: string
  cancelled: boolean
  totalBytes: number
  fileCount: number
}

export interface BackupEstimate {
  estimatedBytes: number
  fileCount: number
  errors: string[]
  warnings: string[]
}

type GuiContext = Parameters<Plugin.Setup>[0]
type StorageKey = Parameters<typeof storageText>[1]
export type StorageProps = {
  ui: Ui
  dialogs: GuiContext["dialogs"]
  locale: AppLocaleSource
  snapshot: () => StorageSnapshotResult | undefined
  error: () => boolean
  refreshing: () => boolean
  refresh: () => void
  settings?: () => StorageSettings | undefined
  onSettingsWrite?: (settings: StorageSettings) => void
  cleanup?: {
    preview: () => CleanupPreview | undefined
    busy: () => boolean
    executing: () => boolean
    error: () => boolean
    result: () => CleanupResult | undefined
    onDismissResult: () => void
    onPreview: () => void
    onExecute: (paths: string[]) => void
    confirm: (message: string) => Promise<boolean>
  }
  schedule?: {
    value: () => StorageSchedule | undefined
    runs: () => AuditRecord[]
    onWrite: (schedule: StorageSchedule) => void
  }
  backup?: {
    status: () => { running: boolean; progress?: BackupProgress; lastResult?: BackupLastResult } | undefined
    estimate: () => BackupEstimate | undefined
    busy: () => boolean
    error: () => boolean
    onResetEstimate: () => void
    onEstimate: (selection: BackupSelection, destination: string) => void
    onStart: (selection: BackupSelection, destination: string) => void
    onCancel: () => void
  }
}

function formatTime(locale: string, timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(locale || undefined, { dateStyle: "medium", timeStyle: "short" }).format(timestamp)
  } catch {
    return new Date(timestamp).toLocaleString()
  }
}

function Disclosure(props: { title: string; children: JSX.Element }) {
  return (
    <details style={{ padding: "12px 16px", "overflow-wrap": "anywhere" }}>
      <summary style={{ cursor: "pointer" }}>{props.title}</summary>
      {props.children}
    </details>
  )
}

export function StorageSettings(props: StorageProps) {
  const t = (key: StorageKey, vars?: Record<string, string | number>) => storageText(props.locale, key, vars)
  onMount(() => {
    if (!props.snapshot() && !props.error() && !props.refreshing()) props.refresh()
  })

  const summary = createMemo(() => {
    const snapshot = props.snapshot()
    return snapshot && summarizeStorage(snapshot)
  })
  const scanStatus = () => {
    const snapshot = props.snapshot()
    if (props.refreshing()) return t("storage.loading")
    if (!snapshot) return t(props.error() ? "storage.scanFailed" : "storage.empty")
    const time = t("storage.scannedAt", { time: formatTime(props.locale, snapshot.scannedAt) })
    if (props.error()) return `${time} · ${t("storage.error")}`
    return snapshot.errors.length ? `${time} · ${t("storage.incomplete")}` : time
  }
  const meta = (key: StorageSnapshotResult["pluginKeys"][number]) => {
    const parts = [t("storage.generations", { count: key.generations.filter((g) => !g.rejected).length })]
    if (key.staging.length) parts.push(t("storage.staging", { count: key.staging.length }))
    if (key.empty) parts.push(t("storage.emptyKey"))
    if (key.loaded) parts.push(t("storage.loaded"))
    return parts.join(" · ")
  }
  const bytes = (value: number) => (
    <span style={{ "font-variant-numeric": "tabular-nums" }}>{formatStorageBytes(value)}</span>
  )
  const categoryRows = (ids: readonly CategoryId[]) => (
    <For each={props.snapshot()?.categories.filter((c) => ids.includes(c.id) && c.exists)}>
      {(category) => (
        <props.ui.SettingsRow title={t(`storage.category.${category.id}`)}>
          {bytes(category.bytes)}
        </props.ui.SettingsRow>
      )}
    </For>
  )

  const openCleanup = () => {
    const cleanup = props.cleanup
    if (!cleanup) return
    if (!cleanup.busy() && !cleanup.result()) cleanup.onPreview()
    props.dialogs.open((dialog) => <CleanupDialog {...props} close={dialog.close} />)
  }
  const openBackup = () => {
    props.backup?.onResetEstimate()
    props.dialogs.open((dialog) => <BackupDialog {...props} close={dialog.close} />)
  }
  const retention = (key: StorageKey, field: keyof Omit<StorageSettings, "version">, options: number[]) => (
    <props.ui.SettingsRow title={t(key)}>
      <props.ui.Select
        label={t(key)}
        value={String(props.settings?.()?.[field])}
        options={options.map((n) => ({ value: String(n), label: String(n) }))}
        onChange={(value) => {
          const current = props.settings?.()
          if (current) props.onSettingsWrite?.(normalizeStorageSettings({ ...current, [field]: Number(value) }))
        }}
      />
    </props.ui.SettingsRow>
  )
  const schedule = () => props.schedule?.value()
  const writeSchedule = (patch: Partial<StorageSchedule>) => {
    const current = schedule()
    if (current) props.schedule?.onWrite({ ...current, ...patch })
  }
  const nextRun = () => {
    const current = schedule()
    const time = current && nextScheduleRunAt(current)
    if (time == null) return t(current?.mode === "auto" ? "storage.schedule.modeAuto" : "storage.schedule.modeReport")
    return time <= Date.now() ? t("storage.schedule.due") : t("storage.schedule.nextRun", { time: formatTime(props.locale, time) })
  }

  return (
    <>
      <props.ui.SettingsSection title={t("storage.title")}>
        <props.ui.SettingsRow
          title={
            <Show when={summary()} fallback={t("storage.occupied")}>
              {(s) => <>{t("storage.occupied")} · {bytes(s().pluginCacheBytes + s().dataBytes + s().otherCacheBytes)}</>}
            </Show>
          }
          description={<span role="status">{scanStatus()}</span>}
        >
          <Show when={props.refreshing()}><props.ui.Loader size="small" /></Show>
          <props.ui.Button size="small" variant="neutral" icon="refresh" disabled={props.refreshing()} onClick={props.refresh}>
            {t("storage.refresh")}
          </props.ui.Button>
        </props.ui.SettingsRow>
        <Show when={summary()}>
          {(s) => (
            <Disclosure title={t("storage.inventory")}>
              <Disclosure title={`${t("storage.plugins")} · ${formatStorageBytes(s().pluginCacheBytes)}`}>
                <For each={props.snapshot()?.pluginKeys}>
                  {(key) => <props.ui.SettingsRow title={key.key} description={meta(key)}>{bytes(key.bytes)}</props.ui.SettingsRow>}
                </For>
              </Disclosure>
              <Disclosure title={`${t("storage.data")} · ${formatStorageBytes(s().dataBytes)}`}>
                {categoryRows(DATA_CATEGORY_IDS)}
              </Disclosure>
              <Disclosure title={`${t("storage.otherCache")} · ${formatStorageBytes(s().otherCacheBytes)}`}>
                {categoryRows(CACHE_CATEGORY_IDS)}
              </Disclosure>
            </Disclosure>
          )}
        </Show>
        <Show when={props.cleanup}>
          {(cleanup) => (
            <props.ui.SettingsRow title={t("storage.manualCleanup")} description={cleanup().busy() ? t("storage.working") : undefined}>
              <props.ui.Button size="small" variant="neutral" onClick={openCleanup}>
                {t(cleanup().result() ? "storage.viewResult" : cleanup().busy() ? "storage.viewProgress" : "storage.cleanup.review")}
              </props.ui.Button>
            </props.ui.SettingsRow>
          )}
        </Show>
      </props.ui.SettingsSection>

      <Show when={props.settings || props.schedule}>
          <props.ui.SettingsSection title={t("storage.policies")}>
            <Show when={props.settings?.()}>
              <Disclosure title={t("storage.retention.title")}>
                {retention("storage.retention.keepGenerations", "keepGenerations", [1, 2, 3, 5])}
                {retention("storage.retention.toolOutputDays", "toolOutputDays", [7, 30, 90, 365])}
                {retention("storage.retention.logDays", "logDays", [7, 30, 90, 365])}
                {retention("storage.retention.logCap", "logCapMB", [50, 100, 500, 2000])}
              </Disclosure>
            </Show>
            <Show when={schedule()}>
              {(current) => (
                <>
                  <props.ui.SettingsRow title={t("storage.schedule.enabled")} description={nextRun()}>
                    <props.ui.Switch
                      label={t("storage.schedule.enabled")}
                      hideLabel
                      checked={current().enabled}
                      onChange={(enabled) => writeSchedule({ enabled })}
                    />
                  </props.ui.SettingsRow>
                  <Show when={current().enabled}>
                    <props.ui.SettingsRow title={t("storage.schedule.mode")}>
                      <props.ui.Select
                        label={t("storage.schedule.mode")}
                        value={current().mode}
                        options={[
                          { value: "report", label: t("storage.schedule.modeReport") },
                          { value: "auto", label: t("storage.schedule.modeAuto") },
                        ]}
                        onChange={(mode) => writeSchedule({ mode: mode === "auto" ? "auto" : "report" })}
                      />
                    </props.ui.SettingsRow>
                    <Show when={current().mode === "auto"}>
                      <For each={CLEANUP_CATEGORIES}>
                        {(category) => (
                          <props.ui.SettingsRow
                            title={t(`storage.cleanup.${category}`)}
                            description={current().previewSeen[category] ? undefined : t("storage.schedule.previewFirst")}
                          >
                            <props.ui.Switch
                              label={t(`storage.cleanup.${category}`)}
                              hideLabel
                              checked={current().categories[category]}
                              disabled={!current().previewSeen[category]}
                              onChange={(selected) =>
                                writeSchedule({ categories: { ...current().categories, [category]: selected } })
                              }
                            />
                          </props.ui.SettingsRow>
                        )}
                      </For>
                    </Show>
                  </Show>
                </>
              )}
            </Show>
            <Show when={props.schedule}>
              <Disclosure title={t("storage.schedule.history")}>
                <For
                  each={props.schedule?.runs().slice().reverse()}
                  fallback={<props.ui.SettingsRow title={t("storage.schedule.empty")} />}
                >
                  {(run) => (
                    <props.ui.SettingsRow
                      title={formatTime(props.locale, run.ranAt)}
                      description={t(run.mode === "report" ? "storage.schedule.modeReport" : "storage.schedule.modeAuto")}
                    >
                      {bytes(run.freedBytes)}
                    </props.ui.SettingsRow>
                  )}
                </For>
              </Disclosure>
            </Show>
          </props.ui.SettingsSection>
      </Show>

      <Show when={props.backup}>
        {(backup) => (
          <props.ui.SettingsSection title={t("storage.backup.title")}>
            <props.ui.SettingsRow title={t("storage.backup.copy")} description={backupSummary(props)}>
              <props.ui.Button size="small" variant="neutral" onClick={openBackup}>
                {t(backup().status()?.running ? "storage.viewProgress" : "storage.backup.open")}
              </props.ui.Button>
            </props.ui.SettingsRow>
          </props.ui.SettingsSection>
        )}
      </Show>
    </>
  )
}
