import { readFileSync } from "node:fs"
import { describe, expect, it, vi } from "vitest"
import { COMPLETE_BACKUP_SELECTION } from "../src/storage-usage/backup"
import { backupForm, backupSummary } from "../src/storage-usage/ui/backup-dialog"
import type { BackupEstimate, StorageProps } from "../src/storage-usage/ui/storage-settings"

const settings = readFileSync(new URL("../src/storage-usage/ui/storage-settings.tsx", import.meta.url), "utf8")
const dialog = readFileSync(new URL("../src/storage-usage/ui/backup-dialog.tsx", import.meta.url), "utf8")

describe("storage settings composition", () => {
  it("puts review after the collapsed inventory and outside cleanup policies", () => {
    expect(settings.match(/<props\.ui\.SettingsSection /g)).toHaveLength(3)
    expect(settings).toMatch(/storage\.title[\s\S]*<Disclosure title=\{t\("storage.inventory"\)[\s\S]*storage\.manualCleanup[\s\S]*storage\.policies[\s\S]*storage\.backup\.title/)
    expect(settings).toContain("if (!cleanup.busy() && !cleanup.result()) cleanup.onPreview()")
    expect(settings).toContain("props.dialogs.open((dialog) => <CleanupDialog {...props} close={dialog.close} />)")
    expect(settings).toContain("props.backup?.onResetEstimate()")
    expect(settings).toContain("props.dialogs.open((dialog) => <BackupDialog {...props} close={dialog.close} />)")
    expect(settings).not.toContain("variant=\"danger\"")
  })

  it("gates automatic deletion by mode and preview, not the independent run history", () => {
    expect(settings).toContain('<Disclosure title={t("storage.retention.title")}')
    expect(settings).toContain('if (time == null) return t(current?.mode === "auto"')
    expect(settings).toMatch(/<Show when=\{current\(\)\.enabled\}>[\s\S]*<Show when=\{current\(\)\.mode === "auto"\}>[\s\S]*disabled=\{!current\(\)\.previewSeen\[category\]\}/)
    expect(settings).toMatch(/<Show when=\{props.schedule\}>\s*<Disclosure title=\{t\("storage.schedule.history"\)\}>[\s\S]*storage\.schedule\.empty/)
  })
})

function setup() {
  let estimate: BackupEstimate | undefined
  const backup = {
    busy: vi.fn(() => false),
    error: () => false,
    estimate: () => estimate,
    status: vi.fn<NonNullable<StorageProps["backup"]>["status"]>(),
    onResetEstimate: vi.fn(() => { estimate = undefined }),
    onStart: vi.fn(),
    onEstimate: vi.fn(),
    onCancel: vi.fn(),
  }
  const resolve = (errors: string[] = []) => {
    estimate = { estimatedBytes: 1024, fileCount: 1, errors, warnings: [] }
  }
  return { backup, form: backupForm(backup), resolve }
}

describe("manual backup", () => {
  it("requires a nonempty destination and an up-to-date successful estimate", () => {
    const { backup, form, resolve } = setup()
    expect(form.custom()).toBe(false)
    form.edit("  ")
    form.estimate()
    expect(backup.onEstimate).not.toHaveBeenCalled()
    form.edit(" /folder ")
    form.estimate()
    expect(backup.onEstimate).toHaveBeenCalledWith(COMPLETE_BACKUP_SELECTION, "/folder")
    resolve(["destination-not-found"])
    form.start()
    expect(backup.onStart).not.toHaveBeenCalled()
    resolve()
    form.start()
    expect(backup.onStart).toHaveBeenCalledWith(COMPLETE_BACKUP_SELECTION, "/folder")
    form.edit("/other")
    expect(form.canStart()).toBe(false)
    resolve()
    form.preset("custom")
    expect(form.canStart()).toBe(false)
    resolve()
    form.toggle("logs", true)
    expect(form.canStart()).toBe(false)
  })

  it("requires fresh consent for secrets and restores safe defaults", () => {
    const { form, resolve } = setup()
    form.edit("/folder")
    form.preset("custom")
    form.toggle("secrets", true)
    resolve()
    expect(form.canStart()).toBe(false)
    form.acknowledge(true)
    resolve()
    expect(form.canStart()).toBe(true)
    form.edit("/other")
    expect(form.ack()).toBe(false)
    form.acknowledge(true)
    form.toggle("secrets", false)
    form.toggle("secrets", true)
    expect(form.ack()).toBe(false)
    form.preset("complete")
    expect(form.selection()).toEqual(COMPLETE_BACKUP_SELECTION)
    expect(form.selection().secrets).toBe(false)
  })

  it("blocks duplicate actions during requests and distinguishes dismissal from cancellation", () => {
    const { backup, form, resolve } = setup()
    form.edit("/folder")
    resolve()
    backup.busy.mockReturnValue(true)
    form.estimate()
    form.start()
    backup.busy.mockReturnValue(false)
    backup.status.mockReturnValue({
      running: true, progress: { doneFiles: 1, totalFiles: 3, doneBytes: 1, totalBytes: 10 },
    })
    form.start()
    form.estimate()
    expect(backup.onStart).not.toHaveBeenCalled()
    expect(backup.onEstimate).not.toHaveBeenCalled()
    expect(backupSummary({ backup, locale: "en" })).toContain("1/3")
    expect(dialog).toContain("onClick={props.close}")
    expect(dialog).toContain("disabled={backup.busy()} onClick={backup.onCancel}")
    expect(dialog).toContain("<Show when={form.custom()}")
  })

  it("localizes cancellation and does not expose raw server errors", () => {
    const { backup } = setup()
    const lastResult = { folder: "", status: "failed: internal path", cancelled: false, totalBytes: 0, fileCount: 0 }
    backup.status.mockReturnValue({ running: false, lastResult })
    expect(backupSummary({ backup, locale: "en" })).toContain("Failed")
    expect(backupSummary({ backup, locale: "en" })).not.toContain("internal path")
    backup.status.mockReturnValue({ running: false, lastResult: { ...lastResult, cancelled: true } })
    expect(backupSummary({ backup, locale: "pt-BR" })).toContain("Cancelado")
  })
})
