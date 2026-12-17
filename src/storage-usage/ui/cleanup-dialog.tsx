import { For, Match, Show, Switch, createMemo, createSignal } from "solid-js"
import { storageText, type StorageKey } from "../../i18n"
import type { CleanupCategory, CleanupItem, CleanupOutcome } from "../cleanup"
import { formatStorageBytes } from "../format"
import { cleanupGroups, cleanupPage, cleanupReport, cleanupSelection, confirmSelection, pageSize } from "./cleanup-review"
import type { StorageProps } from "./storage-settings"

const reasons = new Map<string, StorageKey>([
  ["orphan-empty", "storage.cleanup.orphan-empty"],
  ["orphan-key", "storage.cleanup.orphan-key"],
  ["staging-aged", "storage.cleanup.staging-aged"],
  ["rejected-marker", "storage.cleanup.rejected-marker"],
  ["generation-surplus", "storage.cleanup.generation-surplus"],
  ["tool-output-aged", "storage.cleanup.expired"],
  ["log-aged", "storage.cleanup.expired"],
  ["log-over-cap", "storage.cleanup.log-over-cap"],
])

const row = { display: "flex", "align-items": "center", "flex-wrap": "wrap", gap: "8px" } as const
const statusColor = {
  success: "var(--v2-state-fg-success)",
  partial: "var(--v2-state-fg-warning)",
  failure: "var(--v2-state-fg-danger)",
}

function SizeMetric(props: { label: string; bytes: number; detail: string }) {
  return (
    <div style={{ display: "grid", gap: "4px" }}>
      <span>{props.label}</span>
      <div style={{ ...row, "align-items": "baseline", "justify-content": "space-between" }}>
        <strong style={{ "font-size": "1.75em" }}>{formatStorageBytes(props.bytes)}</strong>
        <span style={{ color: "var(--v2-text-text-muted)" }}>{props.detail}</span>
      </div>
    </div>
  )
}

export function CleanupDialog(props: StorageProps & { close: () => void }) {
  const cleanup = props.cleanup
  if (!cleanup) return null
  const t = (key: StorageKey, vars?: Record<string, string | number>) => storageText(props.locale, key, vars)
  const [confirming, setConfirming] = createSignal(false)
  const [confirmError, setConfirmError] = createSignal(false)
  const report = createMemo(() => {
    const result = cleanup.result()
    return result && cleanupReport(result)
  })
  const review = createMemo(() => {
    const preview = cleanup.preview()
    if (!preview || cleanup.busy() || cleanup.executing() || cleanup.error() || confirmError() || report()) return
    // A replacement preview must never inherit consent, even for the same categories.
    const groups = cleanupGroups(preview)
    const [selected, select] = createSignal<ReadonlySet<CleanupCategory>>(new Set())
    const selection = createMemo(() => cleanupSelection(groups, selected()))
    const toggle = (category: CleanupCategory, checked: boolean) => {
      const next = new Set(selected())
      if (checked) next.add(category)
      else next.delete(category)
      select(next)
    }
    return { preview, groups, selected, select, selection, toggle }
  })
  const confirmAndDelete = async () => {
    if (confirming()) return
    setConfirming(true)
    try {
      await confirmSelection(props.locale, () => review()?.selection(), cleanup)
    } catch {
      setConfirmError(true)
    } finally {
      setConfirming(false)
    }
  }

  function Items(list: { title: string; items: (CleanupItem | CleanupOutcome)[] }) {
    const [open, setOpen] = createSignal(false)
    const [page, setPage] = createSignal(0)
    const pages = () => Math.ceil(list.items.length / pageSize)
    return (
      <details style={{ flex: "1 1 0", "min-width": "0" }} onToggle={event => setOpen(event.currentTarget.open)}>
        <summary style={{ cursor: "pointer" }}>{list.title}</summary>
        <Show when={open()}>
          <Show when={pages() > 1}>
            <div style={{ ...row, "margin-top": "8px" }}>
              <props.ui.Button variant="neutral" size="small" disabled={!page()} onClick={() => setPage(p => p - 1)}>
                {t("storage.cleanup.previous")}
              </props.ui.Button>
              <span role="status">{page() + 1} / {pages()}</span>
              <props.ui.Button variant="neutral" size="small" disabled={page() + 1 >= pages()} onClick={() => setPage(p => p + 1)}>
                {t("storage.cleanup.next")}
              </props.ui.Button>
            </div>
          </Show>
          <For each={cleanupPage(list.items, page())}>
            {item => (
              <details style={{ "margin-top": "8px", "padding-inline-start": "12px" }}>
                <summary style={{ cursor: "pointer" }}>
                  <bdi>{item.path.split(/[\\/]/).pop()}</bdi>
                  {" · "}
                  {"reason" in item
                    ? `${t(reasons.get(item.reason) ?? `storage.cleanup.${item.category}`)} · ${formatStorageBytes(item.bytes)}`
                    : `${t(`storage.cleanup.${item.category}`)} · ${formatStorageBytes(item.bytesFreed)}`}
                </summary>
                <bdi>{item.path}</bdi>
              </details>
            )}
          </For>
        </Show>
      </details>
    )
  }

  return (
    <props.ui.Dialog
      size="large"
      title={t("storage.cleanup.review")}
      footer={
        <div style={{ ...row, width: "100%", "justify-content": "flex-end" }}>
          <Show when={review()} keyed>
            {current => (
              <>
                <Show when={current.groups.length}>
                  <span role="status" style={{ flex: "1 1 auto", "font-variant-numeric": "tabular-nums" }}>
                    {t("storage.cleanup.selected", {
                      count: current.selection().count, bytes: formatStorageBytes(current.selection().bytes),
                    })}
                  </span>
                </Show>
                <props.ui.Button variant="neutral" disabled={confirming()} onClick={props.close}>
                  {t("storage.cleanup.close")}
                </props.ui.Button>
                <Show when={current.groups.length}>
                  <props.ui.Button variant="danger" disabled={confirming() || !current.selection().count} onClick={() => void confirmAndDelete()}>
                    {t("storage.cleanup.deleteSelected")}
                  </props.ui.Button>
                </Show>
              </>
            )}
          </Show>
          <Show when={report()}>
            <props.ui.Button variant="contrast" onClick={() => { props.close(); cleanup.onDismissResult() }}>
              {t("storage.cleanup.done")}
            </props.ui.Button>
          </Show>
        </div>
      }
    >
      <div style={{ display: "grid", "grid-template-columns": "minmax(0, 1fr)", gap: "12px", "overflow-wrap": "anywhere", "font-variant-numeric": "tabular-nums" }}>
        <Switch>
          <Match when={report()} keyed>
            {result => (
              <>
                <div role="status">
                  <h3 style={{ color: statusColor[result.status], margin: "0 0 12px" }}>
                    {t(`storage.cleanup.${result.status}`)}
                  </h3>
                  <SizeMetric label={t("storage.cleanup.freed")} bytes={result.bytes}
                    detail={t("storage.cleanup.summary", { deleted: result.deleted, skipped: result.skipped, failed: result.failed })} />
                </div>
                <For each={result.groups}>
                  {group => <Items title={`${t(`storage.cleanup.${group.status}`)} · ${group.items.length}`} items={group.items} />}
                </For>
              </>
            )}
          </Match>
          <Match when={cleanup.busy() || cleanup.executing()}>
            <div role="status" style={row}>
              <props.ui.Loader size="small" />
              {t(cleanup.executing() ? "storage.cleanup.executing" : "storage.cleanup.loading")}
            </div>
          </Match>
          <Match when={cleanup.error() || confirmError() || !review()}>
            <div role="alert">{t("storage.cleanup.error")}</div>
            <div>
              <props.ui.Button variant="neutral" onClick={() => { setConfirmError(false); cleanup.onPreview() }}>
                {t("storage.cleanup.retry")}
              </props.ui.Button>
            </div>
          </Match>
          <Match when={review()} keyed>
            {current => (
              <Show when={current.groups.length} fallback={<div role="status">{t("storage.cleanup.empty")}</div>}>
                <SizeMetric label={t("storage.cleanup.eligible")} bytes={current.preview.totalBytes}
                  detail={t("storage.cleanup.count", { count: current.preview.items.length })} />
                <div aria-hidden="true" style={{ background: "var(--v2-border-border-muted)", height: "8px", "border-radius": "8px", overflow: "hidden" }}>
                  <div style={{ background: "var(--v2-text-text-accent)", height: "100%", width: `${100 * current.selection().bytes / (current.preview.totalBytes || 1)}%` }} />
                </div>
                <div style={row}>
                  <props.ui.Button variant="neutral" disabled={confirming() || current.selected().size === current.groups.length}
                    onClick={() => current.select(new Set(current.groups.map(group => group.category)))}>
                    {t("storage.cleanup.all")}
                  </props.ui.Button>
                  <props.ui.Button variant="neutral" disabled={confirming() || !current.selected().size} onClick={() => current.select(new Set())}>
                    {t("storage.cleanup.none")}
                  </props.ui.Button>
                </div>
                <For each={current.groups}>
                  {group => (
                    <div style={{ ...row, "align-items": "flex-start", "border-top": "1px solid var(--v2-border-border-muted)", "padding-top": "12px" }}>
                      <Items title={`${t(`storage.cleanup.${group.category}`)} · ${group.items.length}`} items={group.items} />
                      <strong>{formatStorageBytes(group.bytes)}</strong>
                      <props.ui.Switch label={t(`storage.cleanup.${group.category}`)} hideLabel checked={current.selected().has(group.category)}
                        disabled={confirming()} onChange={checked => current.toggle(group.category, checked)} />
                    </div>
                  )}
                </For>
                <Show when={!current.selection().count}>{t("storage.cleanup.noneSelected")}</Show>
              </Show>
            )}
          </Match>
        </Switch>
      </div>
    </props.ui.Dialog>
  )
}
