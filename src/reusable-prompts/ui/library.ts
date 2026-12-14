import { createMemo, createSignal, onCleanup, onMount } from "solid-js"
import { createStore, reconcile, unwrap } from "solid-js/store"
import type { ReusablePromptsApi } from "../contract"
import type { PromptDraft, PromptLibrarySnapshot, PromptRecord } from "../types"
import { filterPrompts, listPromptTags } from "./filter"

export type PromptLibraryApi = Omit<ReusablePromptsApi, "recordUse">
export type PromptManagerTranslator = (key: string, variables?: Record<string, string | number>) => string

export function createReusablePromptChanges() {
  const listeners = new Set<() => void>()
  const [busy, setBusy] = createSignal(false)
  return {
    busy,
    acquire() {
      if (busy()) return undefined
      setBusy(true)
      return () => setBusy(false)
    },
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    recordChanged() {
      for (const listener of [...listeners]) listener()
    },
  }
}

export type ReusablePromptChanges = ReturnType<typeof createReusablePromptChanges>

export const allPromptTagsOption = "all"
export const promptTagOption = (tag: string) => tag ? `tag:${tag}` : allPromptTagsOption
export const promptTagFromOption = (option: string) => option.startsWith("tag:") ? option.slice(4) : ""

const issueTranslationKeys = {
  "invalid-file": "reusable.error.invalidFile",
  "unreadable-file": "reusable.error.unreadableFile",
  "unsafe-file": "reusable.error.unsafeFile",
} satisfies Record<PromptLibrarySnapshot["issues"][number]["code"], string>

export function promptIssueKey(code: keyof typeof issueTranslationKeys) {
  return issueTranslationKeys[code]
}

type EditorState = { mode: "new" } | { mode: "edit"; prompt: PromptRecord }

export function createReusablePromptLibrary(props: {
  api: PromptLibraryApi
  t: PromptManagerTranslator
  changes?: ReusablePromptChanges
  confirm?: (message: string) => boolean | Promise<boolean>
}) {
  const changes = props.changes ?? createReusablePromptChanges()
  const [snapshot, setSnapshot] = createStore<PromptLibrarySnapshot>({ prompts: [], issues: [] })
  const [loaded, setLoaded] = createSignal(false)
  const [loading, setLoading] = createSignal(true)
  const [loadFailed, setLoadFailed] = createSignal(false)
  const [query, setQuery] = createSignal("")
  const [activeTag, setActiveTag] = createSignal("")
  const [editor, setEditor] = createSignal<EditorState>()
  const [saving, setSaving] = createSignal(false)
  const [formError, setFormError] = createSignal("")
  const [actionError, setActionError] = createSignal("")
  const [pendingDelete, setPendingDelete] = createSignal<PromptRecord>()
  const [deletingID, setDeletingID] = createSignal("")
  let requestID = 0
  let disposed = false
  let restoreEditorFocus: (() => void) | undefined

  const filteredPrompts = createMemo(() => filterPrompts(snapshot.prompts, query(), activeTag()))
  const tags = createMemo(() => listPromptTags(snapshot.prompts))
  const actionBlocked = () => loading() || loadFailed() || changes.busy() || Boolean(pendingDelete())

  const refresh = async (background = false) => {
    const request = ++requestID
    if (!background || !loaded()) setLoading(true)
    if (!background) setActionError("")
    try {
      const result = await props.api.list()
      if (request !== requestID) return
      // Keep record identity so an in-place refresh doesn't close disclosures.
      setSnapshot(reconcile(result))
      setLoaded(true)
      setLoadFailed(false)
    } catch {
      if (request === requestID) setLoadFailed(true)
    } finally {
      if (request === requestID) setLoading(false)
    }
  }

  onMount(() => {
    const unsubscribe = changes.subscribe(() => { void refresh(true) })
    onCleanup(() => {
      disposed = true
      requestID++
      unsubscribe()
    })
    void refresh()
  })

  const openEditor = (state: EditorState, trigger?: HTMLElement) => {
    if (actionBlocked() || editor()) return
    const scroll: Array<{ element: HTMLElement; top: number }> = []
    for (let element = trigger?.parentElement; element; element = element.parentElement) {
      if (element.scrollTop) scroll.push({ element, top: element.scrollTop })
    }
    restoreEditorFocus = () => {
      if (disposed) return
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
      else trigger?.ownerDocument.querySelector<HTMLElement>(".reusable-prompt-picker-search input")?.focus({ preventScroll: true })
      for (const { element, top } of scroll) if (element.isConnected) element.scrollTop = top
    }
    setFormError("")
    setActionError("")
    setEditor(state)
  }

  const closeEditor = () => {
    setEditor(undefined)
    setFormError("")
    const restore = restoreEditorFocus
    restoreEditorFocus = undefined
    if (restore) queueMicrotask(restore)
  }

  const save = async (draft: PromptDraft) => {
    const current = editor()
    if (!current || actionBlocked()) return
    const release = changes.acquire()
    if (!release) return
    setSaving(true)
    setFormError("")
    try {
      const saved = current.mode === "edit"
        ? await props.api.update({ id: current.prompt.id, revision: current.prompt.revision, draft })
        : await props.api.create(draft)
      if (!disposed) {
        setSnapshot("prompts", reconcile([...unwrap(snapshot.prompts).filter((item) => item.id !== saved.id), saved]))
        closeEditor()
      }
      changes.recordChanged()
    } catch {
      if (!disposed) setFormError(props.t("reusable.error.saveFailed"))
    } finally {
      setSaving(false)
      release()
    }
  }

  const remove = async (prompt: PromptRecord) => {
    await props.api.delete({ id: prompt.id, revision: prompt.revision })
    if (!disposed) setSnapshot("prompts", reconcile(unwrap(snapshot.prompts).filter((item) => item.id !== prompt.id)))
    changes.recordChanged()
  }

  const deletePrompt = async (prompt: PromptRecord, confirm: () => boolean | Promise<boolean>) => {
    const release = changes.acquire()
    if (!release) return
    setPendingDelete(undefined)
    setDeletingID(prompt.id)
    try {
      if (await confirm() && !disposed) await remove(prompt)
    } catch {
      if (!disposed) setActionError(props.t("reusable.error.deleteFailed"))
    } finally {
      setDeletingID("")
      release()
    }
  }

  const requestDelete = (prompt: PromptRecord) => {
    if (actionBlocked()) return
    setActionError("")
    const version = { ...unwrap(prompt) }
    if (!props.confirm) setPendingDelete(version)
    else void deletePrompt(version, () => props.confirm!(props.t("reusable.confirm.delete", { title: version.title })))
  }

  return {
    snapshot, loaded, loading, loadFailed, query, setQuery, activeTag, setActiveTag,
    filteredPrompts, tags, editor, saving, formError, actionError, actionBlocked,
    pendingDelete, deletingID, refresh, save, requestDelete,
    openCreate: (trigger?: HTMLElement) => openEditor({ mode: "new" }, trigger),
    openEdit: (prompt: PromptRecord, trigger?: HTMLElement) => openEditor({ mode: "edit", prompt: { ...unwrap(prompt) } }, trigger),
    cancelEdit: () => { if (!saving()) closeEditor() },
    cancelDelete: () => setPendingDelete(undefined),
    confirmDelete: () => {
      const prompt = pendingDelete()
      if (prompt && !loading() && !loadFailed()) void deletePrompt(prompt, () => true)
    },
  }
}
