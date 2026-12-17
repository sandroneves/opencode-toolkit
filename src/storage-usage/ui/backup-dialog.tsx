import { For, Show, createSignal } from "solid-js"
import { storageText } from "../../i18n"
import { COMPLETE_BACKUP_SELECTION, type BackupSelection } from "../backup"
import { formatStorageBytes } from "../format"
import type { CategoryId } from "../scan"
import type { StorageProps } from "./storage-settings"

const categories: readonly (keyof BackupSelection)[] = [
  "config", "data", "toolkitState", "pluginManifest", "toolOutput", "logs", "pluginCache", "secrets",
]
const hints: Partial<Record<keyof BackupSelection, CategoryId>> = {
  data: "database", toolOutput: "tool-output", logs: "log",
}

export function backupSummary(props: Pick<StorageProps, "backup" | "locale">) {
  const status = props.backup?.status()
  if (status?.running) {
    const progress = status.progress
    return progress
      ? storageText(props.locale, "storage.backup.running", { done: progress.doneFiles, total: progress.totalFiles })
      : storageText(props.locale, "storage.working")
  }
  if (props.backup?.busy()) return storageText(props.locale, "storage.working")
  const last = status?.lastResult
  if (!last) return undefined
  const key = last.cancelled ? "storage.backup.cancelled"
    : last.status === "complete" ? "storage.backup.success"
    : last.status === "partial" ? "storage.backup.partial"
    : "storage.backup.failed"
  return storageText(props.locale, "storage.backup.lastResult", {
    status: storageText(props.locale, key), bytes: formatStorageBytes(last.totalBytes),
  })
}

export function backupForm(backup: NonNullable<StorageProps["backup"]>) {
  const [custom, setCustom] = createSignal(false)
  const [selection, setSelection] = createSignal(COMPLETE_BACKUP_SELECTION)
  const [destination, setDestination] = createSignal("")
  const [ack, setAck] = createSignal(false)
  const locked = () => backup.busy() || !!backup.status()?.running
  const canEstimate = () => !locked() && !!destination().trim() && Object.values(selection()).some(Boolean)
    && (!selection().secrets || ack())
  const canStart = () => canEstimate() && backup.estimate()?.errors.length === 0
  return {
    custom, selection, destination, ack, locked, canEstimate, canStart,
    preset(value: string) {
      setCustom(value === "custom")
      if (value === "complete") setSelection(COMPLETE_BACKUP_SELECTION)
      setAck(false)
      backup.onResetEstimate()
    },
    toggle(id: keyof BackupSelection, checked: boolean) {
      setSelection((current) => ({ ...current, [id]: checked }))
      if (id === "secrets") setAck(false)
      backup.onResetEstimate()
    },
    edit(value: string) {
      setDestination(value)
      setAck(false)
      backup.onResetEstimate()
    },
    acknowledge(value: boolean) {
      setAck(value)
      backup.onResetEstimate()
    },
    estimate() {
      if (canEstimate()) backup.onEstimate(selection(), destination().trim())
    },
    start() {
      if (canStart()) backup.onStart(selection(), destination().trim())
    },
  }
}

export function BackupDialog(props: StorageProps & { close: () => void }) {
  const backup = props.backup!
  const form = backupForm(backup)
  const t = (key: Parameters<typeof storageText>[1], vars?: Record<string, string | number>) =>
    storageText(props.locale, key, vars)
  const hint = (id: keyof BackupSelection) => {
    if (id === "secrets") return t("storage.backup.secretsWarning")
    const snapshot = props.snapshot()
    if (!snapshot) return undefined
    if (id === "pluginCache") return formatStorageBytes(snapshot.pluginCacheBytes)
    const entry = snapshot.categories.find((c) => c.id === hints[id])
    return entry?.exists ? formatStorageBytes(entry.bytes) : undefined
  }
  const running = () => backup.status()?.running
  const invalid = () => !!backup.estimate()?.errors.length
  return (
    <props.ui.Dialog
      title={t("storage.backup.title")}
      size="large"
      footer={
        <div style={{ display: "flex", "flex-wrap": "wrap", "align-items": "center", gap: "8px", width: "100%", "justify-content": "flex-end" }}>
          <Show when={running() ? undefined : backup.estimate()}>
            {(estimate) => (
              <div role="status" style={{ flex: "1 1 240px", "overflow-wrap": "anywhere" }}>
                {invalid() ? t("storage.backup.invalid") : t("storage.backup.estimated", {
                  bytes: formatStorageBytes(estimate().estimatedBytes), count: estimate().fileCount,
                })}
                <For each={estimate().warnings}>
                  {(warning) => (
                    <div>{t(warning === "database-not-found" ? "storage.backup.noDatabase" : "storage.backup.noSecrets")}</div>
                  )}
                </For>
              </div>
            )}
          </Show>
          <Show when={!running()} fallback={
            <props.ui.Button variant="danger" disabled={backup.busy()} onClick={backup.onCancel}>
              {t("storage.backup.cancel")}
            </props.ui.Button>
          }>
            <>
              <props.ui.Button variant="neutral" disabled={backup.busy()} onClick={props.close}>
                {t("storage.backup.cancel")}
              </props.ui.Button>
              <Show
                when={backup.estimate() && !invalid()}
                fallback={
                  <props.ui.Button variant="contrast" disabled={!form.canEstimate()} onClick={form.estimate}>
                    {t("storage.backup.estimate")}
                  </props.ui.Button>
                }
              >
                <props.ui.Button variant="contrast" disabled={!form.canStart()} onClick={form.start}>
                  {t("storage.backup.start")}
                </props.ui.Button>
              </Show>
            </>
          </Show>
        </div>
      }
    >
      <div style={{ display: "grid", gap: "16px", "overflow-wrap": "anywhere", "grid-template-columns": "minmax(0, 1fr)" }}>
        <Show when={backup.error()}><div role="alert">{t("storage.backup.retry")}</div></Show>
        <Show when={backupSummary(props)}>
          {(summary) => (
            <div role="status" style={{ "font-variant-numeric": "tabular-nums" }}>
              {summary()}
              <Show when={running() || backup.busy() ? undefined : backup.status()?.lastResult?.folder}>
                {(folder) => <div>{folder()}</div>}
              </Show>
            </div>
          )}
        </Show>
        <Show when={!running()}>
          <div>
            <div>{t("storage.backup.destination")}</div>
            <props.ui.TextInput
              size="large"
              autofocus
              label={t("storage.backup.destination")}
              value={form.destination()}
              onInput={form.edit}
              invalid={invalid()}
              disabled={form.locked()}
            />
          </div>
          <props.ui.SettingsRow title={t("storage.backup.preset")}>
            <props.ui.Select
              label={t("storage.backup.preset")}
              value={form.custom() ? "custom" : "complete"}
              disabled={form.locked()}
              options={[
                { value: "complete", label: t("storage.backup.complete") },
                { value: "custom", label: t("storage.backup.custom") },
              ]}
              onChange={form.preset}
            />
          </props.ui.SettingsRow>
          <Show when={form.custom()} fallback={<div>{t("storage.backup.description")}</div>}>
            <For each={categories}>
              {(id) => (
                <props.ui.Switch
                  label={t(`storage.backup.${id}`)}
                  description={hint(id)}
                  checked={form.selection()[id]}
                  disabled={form.locked()}
                  onChange={(checked) => form.toggle(id, checked)}
                />
              )}
            </For>
            <Show when={form.selection().secrets}>
              <props.ui.Switch
                label={t("storage.backup.ack")}
                checked={form.ack()}
                disabled={form.locked()}
                onChange={form.acknowledge}
              />
            </Show>
          </Show>
        </Show>
        <div style={{ color: "var(--v2-text-text-muted)" }}>{t("storage.backup.restoreNote")}</div>
      </div>
    </props.ui.Dialog>
  )
}
