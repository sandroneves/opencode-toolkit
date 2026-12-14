import { promises as nodeFs } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { createPromptStore } from "../src/reusable-prompts/store"

const roots: string[] = []
const draft = (title: string, body = "Prompt body") => ({ title, tags: [" test "], body })

async function makeRoot() {
  const root = await nodeFs.mkdtemp(path.join(tmpdir(), "reusable-prompts-"))
  roots.push(root)
  return root
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => nodeFs.rm(root, { recursive: true, force: true })))
})

describe("reusable prompt file store", () => {
  it("creates a stable UUID-like Markdown filename and lists records alphabetically", async () => {
    const root = await makeRoot()
    const store = createPromptStore({ root })
    const second = await store.create(draft("Zulu"))
    const first = await store.create(draft("alpha"))
    const files = await nodeFs.readdir(root)

    expect(files).toHaveLength(2)
    expect(files).toContain(`${first.id}.md`)
    expect(first.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    expect((await store.list()).prompts.map((prompt) => prompt.title)).toEqual(["alpha", "Zulu"])
    expect(second.revision).toBeTruthy()
  })

  it("reopens a saved prompt in a fresh store and preserves its filename when renamed", async () => {
    const root = await makeRoot()
    const initialStore = createPromptStore({ root })
    const saved = await initialStore.create(draft("Before rename", "Persisted body"))

    const reopenedStore = createPromptStore({ root })
    expect((await reopenedStore.list()).prompts).toContainEqual(saved)

    const renamed = await reopenedStore.update({
      id: saved.id,
      revision: saved.revision,
      draft: draft("After rename", "Persisted body"),
    })
    expect(renamed.id).toBe(saved.id)
    expect(await nodeFs.readdir(root)).toEqual([`${saved.id}.md`])

    const latestStore = createPromptStore({ root })
    expect((await latestStore.list()).prompts).toContainEqual(renamed)
  })

  it("records uses without changing the content revision and preserves history on edits", async () => {
    const root = await makeRoot()
    const store = createPromptStore({ root })
    const saved = await store.create(draft("Reusable"))

    const used = await store.recordUse({ id: saved.id })
    expect(used.revision).toBe(saved.revision)
    expect(used.useHistory).toHaveLength(1)
    expect(used.useHistory[0]).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    expect(await nodeFs.readFile(path.join(root, `${saved.id}.md`), "utf8"))
      .toContain(`use-history: ["${used.useHistory[0]}"]`)

    const reopened = createPromptStore({ root })
    expect((await reopened.list()).prompts).toContainEqual(used)

    const edited = await reopened.update({
      id: saved.id,
      revision: saved.revision,
      draft: draft("Edited", "Updated body"),
    })
    expect(edited.useHistory).toEqual(used.useHistory)
    expect(edited.revision).not.toBe(saved.revision)
    expect((await createPromptStore({ root }).list()).prompts).toContainEqual(edited)
  })

  it("retains no more than the latest 20 timestamps after repeated uses", async () => {
    const root = await makeRoot()
    const store = createPromptStore({ root })
    const saved = await store.create(draft("Frequently used"))

    let latest = saved
    for (let index = 0; index < 22; index += 1) {
      latest = await store.recordUse({ id: saved.id })
    }

    expect(latest.useHistory).toHaveLength(20)
    expect((await createPromptStore({ root }).list()).prompts[0]).toEqual(latest)
    expect(latest.revision).toBe(saved.revision)
  })

  it("serializes concurrent creates and rejects normalized duplicate titles", async () => {
    const root = await makeRoot()
    const store = createPromptStore({ root })
    const otherStore = createPromptStore({ root })
    const results = await Promise.allSettled([
      store.create(draft(" Reusable ")),
      otherStore.create(draft("reusable")),
    ])

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1)
    const rejected = results.find((result) => result.status === "rejected")
    expect(rejected?.status === "rejected" && rejected.reason).toMatchObject({ code: "duplicate-title" })
    expect((await nodeFs.readdir(root)).filter((file) => file.endsWith(".md"))).toHaveLength(1)
  })

  it("rejects invalid drafts and renderer-supplied path-like IDs with stable safe codes", async () => {
    const root = await makeRoot()
    const store = createPromptStore({ root })

    await expect(store.create(draft(" ", "body"))).rejects.toMatchObject({ code: "invalid-input" })
    await expect(store.update({ id: "../outside", revision: "x", draft: draft("new") }))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(store.delete({ id: "../outside", revision: "x" }))
      .rejects.toMatchObject({ code: "unsafe-path" })
  })

  it("isolates malformed and unreadable files while keeping valid prompts available", async () => {
    const root = await makeRoot()
    const store = createPromptStore({ root })
    const valid = await store.create(draft("Available"))
    const malformedID = "11111111-1111-4111-8111-111111111111"
    const unreadableID = "22222222-2222-4222-8222-222222222222"
    await nodeFs.writeFile(path.join(root, `${malformedID}.md`), "---\ntitle: Broken\ntags: [\n---\nBody")
    await nodeFs.writeFile(path.join(root, `${unreadableID}.md`), "---\ntitle: Hidden\ntags: []\n---\nBody")
    const faultFs = new Proxy(nodeFs, {
      get(target, property, receiver) {
        if (property === "readFile") {
          return async (file: string, ...args: unknown[]) => {
            if (path.basename(file) === `${unreadableID}.md`) throw new Error("synthetic read failure")
            return (target.readFile as (...input: unknown[]) => unknown)(file, ...args)
          }
        }
        return Reflect.get(target, property, receiver)
      },
    })
    const faultedStore = createPromptStore({
      root,
      fs: faultFs as unknown as NonNullable<Parameters<typeof createPromptStore>[0]["fs"]>,
    })

    const snapshot = await faultedStore.list()
    expect(snapshot.prompts.map((prompt) => prompt.id)).toEqual([valid.id])
    expect(snapshot.issues).toEqual(expect.arrayContaining([
      { id: malformedID, code: "invalid-file" },
      { id: unreadableID, code: "unreadable-file" },
    ]))
    expect(await nodeFs.readFile(path.join(root, `${malformedID}.md`), "utf8"))
      .toBe("---\ntitle: Broken\ntags: [\n---\nBody")
  })

  it("does not follow an external symlink and reports it as unsafe when symlinks are supported", async ({ skip }) => {
    const root = await makeRoot()
    const externalRoot = await makeRoot()
    const externalID = "33333333-3333-4333-8333-333333333333"
    const linkID = "44444444-4444-4444-8444-444444444444"
    const externalFile = path.join(externalRoot, `${externalID}.md`)
    await nodeFs.writeFile(externalFile, "---\ntitle: External\ntags: []\n---\nPrivate body")
    try {
      await nodeFs.symlink(externalFile, path.join(root, `${linkID}.md`), "file")
    } catch {
      skip()
      return
    }

    const snapshot = await createPromptStore({ root }).list()
    expect(snapshot.prompts).toEqual([])
    expect(snapshot.issues).toContainEqual({ id: linkID, code: "unsafe-file" })
    expect(await nodeFs.readFile(externalFile, "utf8")).toContain("Private body")
  })

  it("rejects a symlinked root without a boundary and canonical roots escaping a trusted boundary", async ({ skip }) => {
    const userData = await makeRoot()
    const externalRoot = await makeRoot()
    const externalToolkit = path.join(externalRoot, "external-toolkit")
    const externalPrompts = path.join(externalToolkit, "prompts")
    const externalToolkitWithoutPrompts = path.join(externalRoot, "external-toolkit-without-prompts")
    const externalID = "55555555-5555-4555-8555-555555555555"
    const externalFile = path.join(externalPrompts, `${externalID}.md`)
    await nodeFs.mkdir(externalPrompts, { recursive: true })
    await nodeFs.mkdir(externalToolkitWithoutPrompts)
    await nodeFs.writeFile(externalFile, "---\ntitle: External\ntags: []\n---\nPrivate body")

    const directLink = path.join(userData, "library-link")
    const toolkitLink = path.join(userData, "opencode-toolkit")
    const missingToolkitLink = path.join(userData, "missing-toolkit")
    const linkType = process.platform === "win32" ? "junction" : "dir"
    try {
      await nodeFs.symlink(externalPrompts, directLink, linkType)
      await nodeFs.symlink(externalToolkit, toolkitLink, linkType)
      await nodeFs.symlink(externalToolkitWithoutPrompts, missingToolkitLink, linkType)
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? error.code : undefined
      if (code === "EPERM" || code === "EACCES" || code === "ENOSYS"
        || code === "ENOTSUP" || code === "EOPNOTSUPP") {
        skip()
        return
      }
      throw error
    }

    const unboundedStore = createPromptStore({ root: directLink })
    await expect(unboundedStore.list()).rejects.toMatchObject({ code: "unsafe-path" })
    await expect(unboundedStore.create(draft("Must not escape")))
      .rejects.toMatchObject({ code: "unsafe-path" })

    const boundedStore = createPromptStore({
      root: path.join(toolkitLink, "prompts"),
      boundary: userData,
    })
    await expect(boundedStore.list()).rejects.toMatchObject({ code: "unsafe-path" })
    await expect(boundedStore.create(draft("Must not escape")))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(boundedStore.update({
      id: externalID,
      revision: "synthetic",
      draft: draft("Must not escape"),
    })).rejects.toMatchObject({ code: "unsafe-path" })
    await expect(boundedStore.delete({ id: externalID, revision: "synthetic" }))
      .rejects.toMatchObject({ code: "unsafe-path" })
    expect(await nodeFs.readFile(externalFile, "utf8"))
      .toBe("---\ntitle: External\ntags: []\n---\nPrivate body")

    const missingExternalRoot = path.join(externalToolkitWithoutPrompts, "prompts")
    const missingRootStore = createPromptStore({
      root: path.join(missingToolkitLink, "prompts"),
      boundary: userData,
    })
    await expect(missingRootStore.create(draft("Must not create outside")))
      .rejects.toMatchObject({ code: "unsafe-path" })
    await expect(nodeFs.lstat(missingExternalRoot)).rejects.toMatchObject({ code: "ENOENT" })

    const safeRoot = path.join(userData, "safe-library")
    const safeStore = createPromptStore({ root: safeRoot, boundary: userData })
    const saved = await safeStore.create(draft("Inside trusted boundary"))
    expect((await safeStore.list()).prompts).toContainEqual(saved)
  })

  it("preserves the prior file when an atomic replacement fails", async () => {
    const root = await makeRoot()
    const initialStore = createPromptStore({ root })
    const original = await initialStore.create(draft("Original", "First body"))
    const failingFs = new Proxy(nodeFs, {
      get(target, property, receiver) {
        if (property === "rename") return async () => { throw new Error("synthetic rename failure") }
        return Reflect.get(target, property, receiver)
      },
    })
    const failingStore = createPromptStore({
      root,
      fs: failingFs as unknown as NonNullable<Parameters<typeof createPromptStore>[0]["fs"]>,
    })

    await expect(failingStore.update({
      id: original.id,
      revision: original.revision,
      draft: draft("Changed", "Replacement body"),
    })).rejects.toMatchObject({ code: "write-failed" })
    expect(await nodeFs.readFile(path.join(root, `${original.id}.md`), "utf8"))
      .toContain("First body")
    expect((await initialStore.list()).prompts[0]).toMatchObject({
      id: original.id,
      title: "Original",
      body: "First body",
    })
  })

  it("rejects stale updates and deletes without undoing the newer revision", async () => {
    const root = await makeRoot()
    const store = createPromptStore({ root })
    const original = await store.create(draft("Original"))
    const newer = await store.update({
      id: original.id,
      revision: original.revision,
      draft: draft("Newer", "Latest body"),
    })

    await expect(store.update({
      id: original.id,
      revision: original.revision,
      draft: draft("Stale edit"),
    })).rejects.toMatchObject({ code: "stale" })
    await expect(store.delete({ id: original.id, revision: original.revision }))
      .rejects.toMatchObject({ code: "stale" })
    expect((await store.list()).prompts).toEqual([newer])
  })

  it("deletes only a matching current revision and reports missing IDs", async () => {
    const root = await makeRoot()
    const store = createPromptStore({ root })
    const record = await store.create(draft("Delete me"))
    await store.delete({ id: record.id, revision: record.revision })

    expect(await nodeFs.readdir(root)).toEqual([])
    await expect(store.delete({ id: record.id, revision: record.revision }))
      .rejects.toMatchObject({ code: "not-found" })
  })
})
