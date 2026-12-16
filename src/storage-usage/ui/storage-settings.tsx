import { For, Show, createEffect, createMemo, createSignal, onMount } from "solid-js"
import type { Ui } from "@opencode/plugin/gui"
import type { AppLocaleSource } from "../../provider-usage/format"
import { storageText } from "../../i18n"
import { formatStorageBytes } from "../format"
import type { CategoryId } from "../scan"
import type { StorageSnapshotResult } from "../rpc"
import type { StorageSettings } from "../settings"
import { normalizeStorageSettings, DEFAULT_STORAGE_SETTINGS } from "../settings"
import type { CleanupCategory, CleanupPreview } from "../cleanup"
import type { AuditRecord, StorageSchedule } from "../schedule"
import {
  COMPLETE_BACKUP_SELECTION,
  normalizeBackupSelection,
  type BackupProgress,
  type BackupSelection,
} from "../backup"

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

function formatTime(locale: string, timestamp: number): string {
  try {
    return new Intl.DateTimeFormat(locale === "" ? undefined : locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(timestamp))
  } catch {
    return new Date(timestamp).toLocaleString()
  }
}

export function StorageSettings(props: {
  ui: Ui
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
    result: () => { freedBytes: number; deleted: number; skipped: number } | undefined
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
    onEstimate: (selection: BackupSelection, destination: string) => void
    onStart: (selection: BackupSelection, destination: string) => void
    onCancel: () => void
  }
}) {
  const t = (key: Parameters<typeof storageText>[1], vars?: Record<string, string | number>) =>
    storageText(props.locale, key, vars)
  const cleanupLabel = (category: CleanupCategory) => t(`storage.cleanup.${category}` as Parameters<typeof storageText>[1])

  onMount(() => {
    if (!props.snapshot() && !props.error()) props.refresh()
  })

  const status = () => {
    if (props.refreshing()) return t("storage.loading")
    if (props.error()) return t("storage.error")
    const snapshot = props.snapshot()
    if (snapshot) return t("storage.scannedAt", { time: formatTime(props.locale, snapshot.scannedAt) })
    return t("storage.empty")
  }

  const meta = (key: StorageSnapshotResult["pluginKeys"][number]) => {
    const parts: string[] = [t("storage.generations", { count: key.generations.filter((g) => !g.rejected).length })]
    if (key.staging.length) parts.push(t("storage.staging", { count: key.staging.length }))
    if (key.empty) parts.push(t("storage.emptyKey"))
    if (key.loaded) parts.push(t("storage.loaded"))
    return parts.join(" · ")
  }

  const bytes = (value: number) => (
    <span style={{ "font-variant-numeric": "tabular-nums" }}>{formatStorageBytes(value)}</span>
  )

  // --- Cleanup state -------------------------------------------------------
  const [selectedCleanup, setSelectedCleanup] = createSignal<ReadonlySet<CleanupCategory>>(new Set())
  createEffect(() => {
    const preview = props.cleanup?.preview()
    if (preview && preview.items.length && selectedCleanup().size === 0) {
      const stagingPresent = preview.items.some((item) => item.category === "staging")
      setSelectedCleanup(new Set(stagingPresent ? ["staging"] : []))
    }
  })
  const cleanupGroups = createMemo(() => {
    const preview = props.cleanup?.preview()
    if (!preview) return []
    const groups = new Map<CleanupCategory, { count: number; bytes: number }>()
    for (const item of preview.items) {
      const group = groups.get(item.category) ?? { count: 0, bytes: 0 }
      group.count += 1
      group.bytes += item.bytes
      groups.set(item.category, group)
    }
    return [...groups.entries()].map(([category, { count, bytes: groupBytes }]) => ({ category, count, bytes: groupBytes }))
  })
  const selectedItems = createMemo(() => {
    const preview = props.cleanup?.preview()
    if (!preview) return []
    return preview.items.filter((item) => selectedCleanup().has(item.category))
  })
  const toggleCleanupCategory = (category: CleanupCategory, selected: boolean) => {
    setSelectedCleanup((current) => {
      const next = new Set(current)
      if (selected) next.add(category)
      else next.delete(category)
      return next
    })
  }
  const confirmAndDelete = async () => {
    const items = selectedItems()
    if (!items.length || !props.cleanup) return
    const total = items.reduce((sum, item) => sum + item.bytes, 0)
    const message = t("storage.cleanup.confirmMessage", { count: items.length, bytes: formatStorageBytes(total) })
    if (await props.cleanup.confirm(message)) props.cleanup.onExecute(items.map((item) => item.path))
  }

  // --- Retention settings ----------------------------------------------------
  const currentSettings = () => props.settings?.() ?? DEFAULT_STORAGE_SETTINGS
  const writeSetting = (patch: Partial<StorageSettings>) => {
    props.onSettingsWrite?.(normalizeStorageSettings({ ...currentSettings(), ...patch }))
  }
  const presetSelect = (
    label: string,
    value: number,
    options: readonly number[],
    onChange: (value: number) => void,
  ) => (
    <props.ui.Select
      label={label}
      value={String(value)}
      options={options.map((option) => ({ value: String(option), label: String(option) }))}
      onChange={(next: string) => onChange(Number(next))}
    />
  )

  // --- Schedule --------------------------------------------------------------
  const scheduleValue = () => props.schedule?.value()
  const writeSchedule = (patch: Partial<StorageSchedule>) => {
    const current = scheduleValue()
    if (!current || !props.schedule) return
    props.schedule.onWrite({ ...current, ...patch })
  }

  // --- Backup ------------------------------------------------------------------
  const [backupSelection, setBackupSelection] = createSignal<BackupSelection>(COMPLETE_BACKUP_SELECTION)
  const [backupPreset, setBackupPreset] = createSignal<"complete" | "custom">("complete")
  const [backupDestination, setBackupDestination] = createSignal("")
  const [secretsAck, setSecretsAck] = createSignal(false)
  const setBackupField = (key: keyof BackupSelection, value: boolean) => {
    setBackupSelection((current) => normalizeBackupSelection({ ...current, [key]: value }))
    setBackupPreset("custom")
  }
  const backupStatus = () => props.backup?.status()
  const backupHint = (category: CategoryId) => {
    const snapshot = props.snapshot()
    const found = snapshot?.categories.find((c) => c.id === category)
    return found && found.exists ? formatStorageBytes(found.bytes) : undefined
  }
  const backupCategoryRow = (
    id: keyof BackupSelection,
    labelKey: Parameters<typeof storageText>[1],
    hint?: string,
    description?: string,
  ) => (
    <props.ui.SettingsRow title={t(labelKey)} description={description ?? hint}>
      <props.ui.Switch
        label={t(labelKey)}
        hideLabel
        checked={backupSelection()[id]}
        onChange={(selected) => setBackupField(id, selected)}
      />
    </props.ui.SettingsRow>
  )

  return (
    <>
      <div style={{ display: "flex", "align-items": "center", gap: "8px", "margin-bottom": "16px" }}>
        <props.ui.Button size="small" variant="neutral" icon="refresh" disabled={props.refreshing()} onClick={props.refresh}>
          {t("storage.refresh")}
        </props.ui.Button>
        <Show when={props.refreshing()}>
          <props.ui.Loader size="small" />
        </Show>
        <span role="status">{status()}</span>
      </div>

      <Show when={props.snapshot()}>
        {(snapshot) => {
          const summary = summarizeStorage(snapshot())
          return (
            <>
              <props.ui.SettingsSection title={`${t("storage.plugins")} — ${formatStorageBytes(summary.pluginCacheBytes)}`}>
                <For each={snapshot().pluginKeys}>
                  {(key) => (
                    <props.ui.SettingsRow title={key.key} description={meta(key)}>
                      {bytes(key.bytes)}
                    </props.ui.SettingsRow>
                  )}
                </For>
                <Show when={snapshot().pluginKeys.length === 0}>
                  <props.ui.SettingsRow title={t("storage.empty")}>{bytes(0)}</props.ui.SettingsRow>
                </Show>
              </props.ui.SettingsSection>

              <props.ui.SettingsSection title={`${t("storage.data")} — ${formatStorageBytes(summary.dataBytes)}`}>
                <For each={snapshot().categories.filter((c) => DATA_CATEGORY_IDS.includes(c.id) && c.exists)}>
                  {(category) => (
                    <props.ui.SettingsRow title={t(`storage.category.${category.id}` as Parameters<typeof storageText>[1])}>
                      {bytes(category.bytes)}
                    </props.ui.SettingsRow>
                  )}
                </For>
              </props.ui.SettingsSection>

              <Show when={summary.otherCacheBytes > 0}>
                <props.ui.SettingsSection title={`${t("storage.otherCache")} — ${formatStorageBytes(summary.otherCacheBytes)}`}>
                  <For each={snapshot().categories.filter((c) => CACHE_CATEGORY_IDS.includes(c.id) && c.exists)}>
                    {(category) => (
                      <props.ui.SettingsRow title={t(`storage.category.${category.id}` as Parameters<typeof storageText>[1])}>
                        {bytes(category.bytes)}
                      </props.ui.SettingsRow>
                    )}
                  </For>
                </props.ui.SettingsSection>
              </Show>
            </>
          )
        }}
      </Show>

      <Show when={props.cleanup}>
        <props.ui.SettingsSection title={t("storage.cleanup.title")} footer={t("storage.cleanup.description")}>
          <props.ui.SettingsRow title={t("storage.cleanup.review")}>
            <props.ui.Button
              size="small"
              variant="neutral"
              disabled={props.cleanup!.busy()}
              onClick={() => props.cleanup!.onPreview()}
            >
              {t("storage.cleanup.review")}
            </props.ui.Button>
          </props.ui.SettingsRow>
          <For each={cleanupGroups()}>
            {(group) => (
              <props.ui.SettingsRow
                title={`${cleanupLabel(group.category)} — ${group.count} · ${formatStorageBytes(group.bytes)}`}
              >
                <props.ui.Switch
                  label={cleanupLabel(group.category)}
                  hideLabel
                  checked={selectedCleanup().has(group.category)}
                  onChange={(selected) => toggleCleanupCategory(group.category, selected)}
                />
              </props.ui.SettingsRow>
            )}
          </For>
          <Show when={props.cleanup!.preview()}>
            <props.ui.SettingsRow
              title={t("storage.cleanup.deleteSelected")}
              description={selectedItems().length ? undefined : t("storage.cleanup.noneSelected")}
            >
              <props.ui.Button
                size="small"
                variant="danger"
                disabled={props.cleanup!.busy() || selectedItems().length === 0}
                onClick={() => void confirmAndDelete()}
              >
                {t("storage.cleanup.deleteSelected")}
              </props.ui.Button>
            </props.ui.SettingsRow>
          </Show>
          <Show when={props.cleanup!.result()}>
            {(result) => (
              <props.ui.SettingsRow
                title={t("storage.cleanup.result", {
                  bytes: formatStorageBytes(result().freedBytes),
                  deleted: result().deleted,
                  skipped: result().skipped,
                })}
              />
            )}
          </Show>
        </props.ui.SettingsSection>

        <Show when={props.settings}>
          <props.ui.SettingsSection title={t("storage.retention.title")}>
            <props.ui.SettingsRow title={t("storage.retention.keepGenerations")}>
              {presetSelect(t("storage.retention.keepGenerations"), currentSettings().keepGenerations, [1, 2, 3, 5], (v) =>
                writeSetting({ keepGenerations: v }),
              )}
            </props.ui.SettingsRow>
            <props.ui.SettingsRow title={t("storage.retention.toolOutputDays")}>
              {presetSelect(t("storage.retention.toolOutputDays"), currentSettings().toolOutputDays, [7, 30, 90, 365], (v) =>
                writeSetting({ toolOutputDays: v }),
              )}
            </props.ui.SettingsRow>
            <props.ui.SettingsRow title={t("storage.retention.logDays")}>
              {presetSelect(t("storage.retention.logDays"), currentSettings().logDays, [7, 30, 90, 365], (v) =>
                writeSetting({ logDays: v }),
              )}
            </props.ui.SettingsRow>
            <props.ui.SettingsRow title={t("storage.retention.logCap")}>
              {presetSelect(t("storage.retention.logCap"), currentSettings().logCapMB, [50, 100, 500, 2000], (v) =>
                writeSetting({ logCapMB: v }),
              )}
            </props.ui.SettingsRow>
          </props.ui.SettingsSection>
        </Show>
      </Show>

      <Show when={props.schedule && scheduleValue()}>
        <props.ui.SettingsSection title={t("storage.schedule.title")}>
          <props.ui.SettingsRow title={t("storage.schedule.enabled")}>
            <props.ui.Switch
              label={t("storage.schedule.enabled")}
              hideLabel
              checked={scheduleValue()!.enabled}
              onChange={(selected) => writeSchedule({ enabled: selected })}
            />
          </props.ui.SettingsRow>
          <props.ui.SettingsRow title={t("storage.schedule.mode")}>
            <props.ui.Select
              label={t("storage.schedule.mode")}
              value={scheduleValue()!.mode}
              options={[
                { value: "report", label: t("storage.schedule.modeReport") },
                { value: "auto", label: t("storage.schedule.modeAuto") },
              ]}
              onChange={(mode: string) => writeSchedule({ mode: mode === "auto" ? "auto" : "report" })}
            />
          </props.ui.SettingsRow>
          <For each={CLEANUP_CATEGORIES}>
            {(category) => (
              <props.ui.SettingsRow
                title={cleanupLabel(category)}
                description={scheduleValue()!.previewSeen[category] ? undefined : t("storage.schedule.previewFirst")}
              >
                <props.ui.Switch
                  label={cleanupLabel(category)}
                  hideLabel
                  checked={scheduleValue()!.categories[category]}
                  disabled={!scheduleValue()!.previewSeen[category]}
                  onChange={(selected) =>
                    writeSchedule({ categories: { ...scheduleValue()!.categories, [category]: selected } })
                  }
                />
              </props.ui.SettingsRow>
            )}
          </For>
          <Show when={scheduleValue()!.enabled}>
            <props.ui.SettingsRow
              title={
                scheduleValue()!.lastRunAt === null
                  ? t("storage.schedule.nextRun", { time: "—" })
                  : t("storage.schedule.history")
              }
              description={
                scheduleValue()!.lastRunAt === null
                  ? undefined
                  : t("storage.schedule.nextRun", { time: formatTime(props.locale, scheduleValue()!.lastRunAt! + 7 * 24 * 60 * 60 * 1000) })
              }
            />
          </Show>
          <Show when={props.schedule!.runs().length > 0}>
            <props.ui.SettingsRow title={t("storage.schedule.history")} />
            <For each={props.schedule!.runs()}>
              {(run) => (
                <props.ui.SettingsRow
                  title={formatTime(props.locale, run.ranAt)}
                  description={`${run.outcome} · ${run.mode}`}
                >
                  {bytes(run.freedBytes)}
                </props.ui.SettingsRow>
              )}
            </For>
          </Show>
        </props.ui.SettingsSection>
      </Show>

      <Show when={props.backup}>
        <props.ui.SettingsSection title={t("storage.backup.title")} footer={t("storage.backup.restoreNote")}>
          <props.ui.SettingsRow title={t("storage.backup.preset")}>
            <props.ui.Select
              label={t("storage.backup.preset")}
              value={backupPreset()}
              options={[
                { value: "complete", label: t("storage.backup.complete") },
                { value: "custom", label: t("storage.backup.custom") },
              ]}
              onChange={(preset: string) => {
                setBackupPreset(preset === "complete" ? "complete" : "custom")
                if (preset === "complete") setBackupSelection(COMPLETE_BACKUP_SELECTION)
              }}
            />
          </props.ui.SettingsRow>
          {backupCategoryRow("config", "storage.backup.config")}
          {backupCategoryRow("data", "storage.backup.data", backupHint("database"))}
          {backupCategoryRow("toolkitState", "storage.backup.toolkitState")}
          {backupCategoryRow("pluginManifest", "storage.backup.pluginManifest")}
          {backupCategoryRow("toolOutput", "storage.backup.toolOutput", backupHint("tool-output"))}
          {backupCategoryRow("logs", "storage.backup.logs", backupHint("log"))}
          {backupCategoryRow(
            "pluginCache",
            "storage.backup.pluginCache",
            snapshotRefBytes(props),
          )}
          {backupCategoryRow("secrets", "storage.backup.secrets", undefined, t("storage.backup.secretsWarning"))}
          <Show when={backupSelection().secrets}>
            <props.ui.SettingsRow title={t("storage.backup.ack")}>
              <props.ui.Switch
                label={t("storage.backup.ack")}
                hideLabel
                checked={secretsAck()}
                onChange={(selected) => setSecretsAck(selected)}
              />
            </props.ui.SettingsRow>
          </Show>
          <props.ui.SettingsRow title={t("storage.backup.destination")} description={backupDestination() || undefined}>
            <span style={{ display: "flex", gap: "8px", "align-items": "center" }}>
              <input
                id="toolkit-storage-backup-destination"
                type="text"
                value={backupDestination()}
                aria-label={t("storage.backup.destination")}
                onInput={(event) => setBackupDestination(event.currentTarget.value)}
                style={{ "min-width": "220px" }}
              />
              <props.ui.Button
                size="small"
                variant="neutral"
                disabled={!backupDestination().trim() || backupStatus()?.running === true}
                onClick={() => props.backup!.onEstimate(backupSelection(), backupDestination().trim())}
              >
                {t("storage.backup.estimate")}
              </props.ui.Button>
            </span>
          </props.ui.SettingsRow>
          <Show when={props.backup!.estimate()}>
            {(estimate) => (
              <props.ui.SettingsRow
                title={t("storage.backup.estimated", {
                  bytes: formatStorageBytes(estimate().estimatedBytes),
                  count: estimate().fileCount,
                })}
                description={estimate().errors.length ? estimate().errors.join(" · ") : estimate().warnings.join(" · ") || undefined}
              />
            )}
          </Show>
          <props.ui.SettingsRow title={t("storage.backup.start")}>
            <span style={{ display: "flex", gap: "8px" }}>
              <Show
                when={backupStatus()?.running}
                fallback={
                  <props.ui.Button
                    size="small"
                    variant="contrast"
                    disabled={
                      !backupDestination().trim() ||
                      (backupSelection().secrets && !secretsAck()) ||
                      (props.backup!.estimate()?.errors.length ?? 0) > 0
                    }
                    onClick={() => props.backup!.onStart(backupSelection(), backupDestination().trim())}
                  >
                    {t("storage.backup.start")}
                  </props.ui.Button>
                }
              >
                <props.ui.Button size="small" variant="danger" onClick={() => props.backup!.onCancel()}>
                  {t("storage.backup.cancel")}
                </props.ui.Button>
              </Show>
            </span>
          </props.ui.SettingsRow>
          <Show when={backupStatus()?.running && backupStatus()?.progress}>
            <props.ui.SettingsRow
              title={t("storage.backup.running", {
                done: backupStatus()!.progress!.doneFiles,
                total: backupStatus()!.progress!.totalFiles,
              })}
            />
          </Show>
          <Show when={backupStatus()?.lastResult}>
            {(last) => (
              <props.ui.SettingsRow
                title={t("storage.backup.lastResult", { status: last().status, bytes: formatStorageBytes(last().totalBytes) })}
                description={last().folder || undefined}
              />
            )}
          </Show>
        </props.ui.SettingsSection>
      </Show>
    </>
  )
}

function snapshotRefBytes(props: { snapshot: () => StorageSnapshotResult | undefined }): string | undefined {
  const snapshot = props.snapshot()
  return snapshot ? formatStorageBytes(snapshot.pluginCacheBytes) : undefined
}
