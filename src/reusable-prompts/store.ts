import { createHash, randomUUID } from "node:crypto"
import type { Dirent } from "node:fs"
import { promises as defaultFs } from "node:fs"
import path from "node:path"
import { normalizePromptDraft, parsePromptFile, serializePromptFile } from "./core"
import type { PromptDraft, PromptIssue, PromptLibrarySnapshot, PromptRecord } from "./types"

export type PromptStoreErrorCode =
  | "invalid-input"
  | "duplicate-title"
  | "not-found"
  | "stale"
  | "unsafe-path"
  | "write-failed"
  | "read-failed"
  | "invalid-file"

export class PromptStoreError extends Error {
  readonly code: PromptStoreErrorCode

  constructor(code: PromptStoreErrorCode, message: string) {
    super(message)
    this.name = "PromptStoreError"
    this.code = code
  }
}

export type PromptStoreFileSystem = Pick<typeof defaultFs,
  "mkdir" | "readdir" | "lstat" | "realpath" | "readFile" | "writeFile" | "rename" | "unlink" | "link"
>

export type PromptStoreOptions = {
  root: string
  boundary?: string
  fs?: PromptStoreFileSystem
}

export type PromptStore = {
  list(): Promise<PromptLibrarySnapshot>
  create(draft: PromptDraft): Promise<PromptRecord>
  update(input: { id: string; revision: string; draft: PromptDraft }): Promise<PromptRecord>
  recordUse(input: { id: string }): Promise<PromptRecord>
  delete(input: { id: string; revision: string }): Promise<void>
}

const ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const mutationTails = new Map<string, Promise<void>>()

function storeError(code: PromptStoreErrorCode): PromptStoreError {
  const messages: Record<PromptStoreErrorCode, string> = {
    "invalid-input": "Invalid prompt input.",
    "duplicate-title": "A prompt with this title already exists.",
    "not-found": "The prompt no longer exists.",
    stale: "The prompt changed. Reload it before trying again.",
    "unsafe-path": "The prompt path is not safe.",
    "write-failed": "The prompt could not be saved.",
    "read-failed": "The prompt library could not be read.",
    "invalid-file": "The stored prompt is invalid.",
  }
  return new PromptStoreError(code, messages[code])
}

function isMissing(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "ENOENT")
}

function isExists(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "EEXIST")
}

function isInside(root: string, candidate: string): boolean {
  const relative = path.relative(root, candidate)
  return relative === "" || (relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative))
}

function revisionOf(draft: PromptDraft): string {
  const content = serializePromptFile(draft)
  return `sha256:${createHash("sha256").update(content, "utf8").digest("hex")}`
}

function normalizeForStore(input: PromptDraft): ReturnType<typeof normalizePromptDraft> {
  try {
    return normalizePromptDraft(input)
  } catch {
    throw storeError("invalid-input")
  }
}

export function createPromptStore(options: PromptStoreOptions): PromptStore {
  if (!options || typeof options.root !== "string" || !path.isAbsolute(options.root)) {
    throw storeError("invalid-input")
  }
  const root = path.resolve(options.root)
  if (options.boundary !== undefined
    && (typeof options.boundary !== "string" || !path.isAbsolute(options.boundary))) {
    throw storeError("invalid-input")
  }
  const boundary = options.boundary === undefined ? undefined : path.resolve(options.boundary)
  if (boundary && !isInside(boundary, root)) throw storeError("unsafe-path")
  const rootKey = process.platform === "win32" ? root.toLowerCase() : root
  const fs = options.fs ?? defaultFs

  function serializeMutation<T>(mutation: () => Promise<T>): Promise<T> {
    const previous = mutationTails.get(rootKey) ?? Promise.resolve()
    const result = previous.then(mutation, mutation)
    const settled = result.then(() => undefined, () => undefined)
    mutationTails.set(rootKey, settled)
    void settled.then(() => {
      if (mutationTails.get(rootKey) === settled) mutationTails.delete(rootKey)
    })
    return result
  }

  function samePath(left: string, right: string): boolean {
    const normalizedLeft = path.resolve(left)
    const normalizedRight = path.resolve(right)
    return process.platform === "win32"
      ? normalizedLeft.toLowerCase() === normalizedRight.toLowerCase()
      : normalizedLeft === normalizedRight
  }

  function rootIOError(error: unknown, creating: boolean): never {
    if (error instanceof PromptStoreError) throw error
    throw storeError(creating ? "write-failed" : "read-failed")
  }

  async function createRootAt(target: string, canonicalBoundary?: string): Promise<string> {
    try {
      await fs.mkdir(target, { recursive: true })
      const realRoot = await fs.realpath(target)
      const rootStat = await fs.lstat(realRoot)
      if (!rootStat.isDirectory()
        || (canonicalBoundary && !isInside(canonicalBoundary, realRoot))) {
        throw storeError("unsafe-path")
      }
      return realRoot
    } catch (error) {
      return rootIOError(error, true)
    }
  }

  async function resolveRoot(creating: boolean): Promise<string | null> {
    if (!boundary) {
      let stat
      try {
        stat = await fs.lstat(root)
      } catch (error) {
        if (!isMissing(error)) return rootIOError(error, creating)
        if (!creating) return null
        return createRootAt(root)
      }
      if (stat.isSymbolicLink() || !stat.isDirectory()) throw storeError("unsafe-path")
      try {
        return await fs.realpath(root)
      } catch (error) {
        return rootIOError(error, creating)
      }
    }

    let canonicalBoundary: string
    try {
      canonicalBoundary = await fs.realpath(boundary)
      const boundaryStat = await fs.lstat(canonicalBoundary)
      if (!boundaryStat.isDirectory()) throw storeError("unsafe-path")
    } catch (error) {
      return rootIOError(error, creating)
    }

    let ancestor = root
    while (true) {
      let stat
      try {
        stat = await fs.lstat(ancestor)
      } catch (error) {
        if (!isMissing(error)) return rootIOError(error, creating)
        if (samePath(ancestor, boundary)) {
          const candidate = path.resolve(canonicalBoundary, path.relative(boundary, root))
          if (!isInside(canonicalBoundary, candidate)) throw storeError("unsafe-path")
          return creating ? createRootAt(candidate, canonicalBoundary) : null
        }
        const parent = path.dirname(ancestor)
        if (samePath(parent, ancestor) || !isInside(boundary, parent)) throw storeError("unsafe-path")
        ancestor = parent
        continue
      }

      let realAncestor: string
      try {
        realAncestor = await fs.realpath(ancestor)
      } catch {
        // An existing but unresolvable link is not a missing directory.
        throw storeError("unsafe-path")
      }
      if (!isInside(canonicalBoundary, realAncestor)) throw storeError("unsafe-path")
      let realAncestorStat
      try {
        realAncestorStat = await fs.lstat(realAncestor)
      } catch (error) {
        return rootIOError(error, creating)
      }
      if (!realAncestorStat.isDirectory()) throw storeError("unsafe-path")
      if (samePath(ancestor, root)) return realAncestor

      const candidate = path.resolve(realAncestor, path.relative(ancestor, root))
      if (!isInside(canonicalBoundary, candidate)) throw storeError("unsafe-path")
      return creating ? createRootAt(candidate, canonicalBoundary) : null
    }
  }

  async function existingRoot(): Promise<string | null> {
    return resolveRoot(false)
  }

  async function requiredRoot(): Promise<string> {
    const realRoot = await resolveRoot(true)
    if (!realRoot) throw storeError("write-failed")
    return realRoot
  }

  async function safePromptPath(id: string, realRoot: string): Promise<string> {
    if (typeof id !== "string" || !ID_PATTERN.test(id)) throw storeError("unsafe-path")
    const filePath = path.join(realRoot, `${id}.md`)
    try {
      const stat = await fs.lstat(filePath)
      if (!stat.isFile()) throw storeError("unsafe-path")
      const realFile = await fs.realpath(filePath)
      if (!isInside(realRoot, realFile)) throw storeError("unsafe-path")
      return filePath
    } catch (error) {
      if (error instanceof PromptStoreError) throw error
      if (isMissing(error)) throw storeError("not-found")
      throw storeError("read-failed")
    }
  }

  async function readRecord(id: string, realRoot: string): Promise<{ record: PromptRecord }> {
    const filePath = await safePromptPath(id, realRoot)
    let raw: string
    try {
      raw = await fs.readFile(filePath, "utf8")
    } catch {
      throw storeError("read-failed")
    }
    try {
      const parsed = parsePromptFile(id, raw)
      return { record: { ...parsed, revision: revisionOf(parsed) } }
    } catch {
      throw storeError("invalid-file")
    }
  }

  async function listAtRoot(realRoot: string): Promise<PromptLibrarySnapshot> {
    let entries: Dirent[]
    try {
      entries = await fs.readdir(realRoot, { withFileTypes: true })
    } catch {
      throw storeError("read-failed")
    }
    const prompts: PromptRecord[] = []
    const issues: PromptIssue[] = []

    for (const entry of entries) {
      if (!entry.name.endsWith(".md")) continue
      const id = entry.name.slice(0, -3)
      const filePath = path.join(realRoot, entry.name)
      if (!ID_PATTERN.test(id)) {
        issues.push({ id, code: "invalid-file" })
        continue
      }
      try {
        if (entry.isSymbolicLink()) {
          issues.push({ id, code: "unsafe-file" })
          continue
        }
        const stat = await fs.lstat(filePath)
        if (!stat.isFile()) {
          issues.push({ id, code: "unsafe-file" })
          continue
        }
        const realFile = await fs.realpath(filePath)
        if (!isInside(realRoot, realFile)) {
          issues.push({ id, code: "unsafe-file" })
          continue
        }
        let raw: string
        try {
          raw = await fs.readFile(filePath, "utf8")
        } catch {
          issues.push({ id, code: "unreadable-file" })
          continue
        }
        try {
          const parsed = parsePromptFile(id, raw)
          prompts.push({ ...parsed, revision: revisionOf(parsed) })
        } catch {
          issues.push({ id, code: "invalid-file" })
        }
      } catch (error) {
        issues.push({ id, code: error instanceof PromptStoreError && error.code === "unsafe-path"
          ? "unsafe-file"
          : isMissing(error) ? "unreadable-file" : "unreadable-file" })
      }
    }

    prompts.sort((left, right) =>
      left.title.localeCompare(right.title, undefined, { sensitivity: "base" })
      || left.title.localeCompare(right.title))
    return { prompts, issues }
  }

  async function list(): Promise<PromptLibrarySnapshot> {
    const realRoot = await existingRoot()
    return realRoot ? listAtRoot(realRoot) : { prompts: [], issues: [] }
  }

  async function assertUniqueTitle(title: string, realRoot: string, excludeID?: string): Promise<void> {
    const snapshot = await listAtRoot(realRoot)
    const key = title.toLowerCase()
    if (snapshot.prompts.some((prompt) => prompt.id !== excludeID && prompt.title.toLowerCase() === key)) {
      throw storeError("duplicate-title")
    }
  }

  async function stageAndCommit(filePath: string, id: string, content: string, createOnly: boolean): Promise<void> {
    const temporaryPath = path.join(path.dirname(filePath), `.${id}.${randomUUID()}.tmp`)
    let linked = false
    try {
      await fs.writeFile(temporaryPath, content, { encoding: "utf8", flag: "wx" })
      if (createOnly) {
        await fs.link(temporaryPath, filePath)
        linked = true
      } else {
        await fs.rename(temporaryPath, filePath)
      }
    } catch (error) {
      if (createOnly && isExists(error)) throw storeError("write-failed")
      throw storeError("write-failed")
    } finally {
      try {
        await fs.unlink(temporaryPath)
      } catch {
        // A linked create has already committed; cleanup failure is not a failed save.
        if (!linked) {
          // The temporary file is best-effort cleanup after an unsuccessful stage/replace.
        }
      }
    }
  }

  async function create(input: PromptDraft): Promise<PromptRecord> {
    const draft = normalizeForStore(input)
    return serializeMutation(async () => {
      const realRoot = await requiredRoot()
      await assertUniqueTitle(draft.title, realRoot)
      const raw = serializePromptFile(draft)
      const id = randomUUID()
      const filePath = path.join(realRoot, `${id}.md`)
      await stageAndCommit(filePath, id, raw, true)
      return { id, ...draft, useHistory: [], revision: revisionOf(draft) }
    })
  }

  async function update(input: { id: string; revision: string; draft: PromptDraft }): Promise<PromptRecord> {
    if (!input || typeof input !== "object" || typeof input.revision !== "string") {
      throw storeError("invalid-input")
    }
    const draft = normalizeForStore(input.draft)
    return serializeMutation(async () => {
      const realRoot = await existingRoot()
      if (!realRoot) throw storeError("not-found")
      const { record: current } = await readRecord(input.id, realRoot)
      if (current.revision !== input.revision) throw storeError("stale")
      await assertUniqueTitle(draft.title, realRoot, input.id)
      const raw = serializePromptFile(draft, current.useHistory)
      const filePath = await safePromptPath(input.id, realRoot)
      await stageAndCommit(filePath, input.id, raw, false)
      return { id: input.id, ...draft, useHistory: current.useHistory, revision: revisionOf(draft) }
    })
  }

  async function recordUse(input: { id: string }): Promise<PromptRecord> {
    if (!input || typeof input !== "object" || typeof input.id !== "string") {
      throw storeError("invalid-input")
    }
    return serializeMutation(async () => {
      const realRoot = await existingRoot()
      if (!realRoot) throw storeError("not-found")
      const { record: current } = await readRecord(input.id, realRoot)
      const useHistory = [...current.useHistory, new Date().toISOString()].slice(-20)
      const draft = { title: current.title, tags: current.tags, body: current.body }
      const raw = serializePromptFile(draft, useHistory)
      const filePath = await safePromptPath(input.id, realRoot)
      await stageAndCommit(filePath, input.id, raw, false)
      return { ...current, useHistory }
    })
  }

  async function remove(input: { id: string; revision: string }): Promise<void> {
    if (!input || typeof input !== "object" || typeof input.revision !== "string") {
      throw storeError("invalid-input")
    }
    return serializeMutation(async () => {
      const realRoot = await existingRoot()
      if (!realRoot) throw storeError("not-found")
      const { record } = await readRecord(input.id, realRoot)
      if (record.revision !== input.revision) throw storeError("stale")
      const filePath = await safePromptPath(input.id, realRoot)
      try {
        await fs.unlink(filePath)
      } catch (error) {
        if (isMissing(error)) throw storeError("not-found")
        throw storeError("write-failed")
      }
    })
  }

  return { list, create, update, recordUse, delete: remove }
}
