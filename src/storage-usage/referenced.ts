import { createHash } from "node:crypto"

/**
 * Derives host npm-cache keys from configured plugin specs, mirroring the
 * host's key derivation (`packages/util/src/npm.ts` `key()`):
 * registry specs become `<name>@<rawSpec>` (bare name ⇒ `@latest`), git
 * specs become `git-<slug>-<sha256(spec)[:12]>`. Used to decide which
 * cache keys are still referenced by configuration (update 013, Q1).
 */

const GIT_PREFIXES = ["git+", "git://", "git@", "ssh://", "github:", "gitlab:", "bitbucket:", "gist:"]

function sanitizeWin32(value: string): string {
  if (process.platform !== "win32") return value
  const illegal = new Set(["<", ">", ":", '"', "|", "?", "*"])
  return Array.from(value, (char) => (illegal.has(char) || char.charCodeAt(0) < 32 ? "_" : char)).join("")
}

function isGitSpec(base: string): boolean {
  if (GIT_PREFIXES.some((prefix) => base.startsWith(prefix))) return true
  if (/^https?:\/\//.test(base) && (base.endsWith(".git") || base.includes(".git/") || base.includes(".git#"))) return true
  return base.endsWith(".git")
}

function gitSlug(base: string): string {
  let target = base
  try {
    target = decodeURIComponent(base.split("#")[0] ?? base)
  } catch {
    target = base.split("#")[0] ?? base
  }
  return (
    target
      .replace(/\.git$/i, "")
      .split(/[/:\\]/)
      .at(-1)
      ?.replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "repository"
  )
}

/**
 * Cache key for a configured spec, or null for local-path specs (which do
 * not use the npm cache) and unparseable input. A leading `-` (the host's
 * disable marker) is stripped: a disabled plugin is still configured.
 */
export function cacheKeyForSpec(rawSpec: string): string | null {
  const spec = rawSpec.trim().replace(/^-+/, "")
  if (!spec) return null
  if (spec.startsWith("./") || spec.startsWith("../") || spec.startsWith("/") || spec.startsWith("\\") || spec.startsWith("file:")) {
    return null
  }
  const base = spec.split("#")[0] ?? spec
  if (isGitSpec(base)) {
    return `git-${gitSlug(base)}-${createHash("sha256").update(spec).digest("hex").slice(0, 12)}`
  }
  const match = /^(@[^/@]+\/[^/@]+|[^/@\s]+)(?:@(.+))?$/.exec(spec)
  if (!match) return null
  const name = match[1]!
  const rawSpecPart = match[2] ?? "latest"
  return sanitizeWin32(`${name}@${rawSpecPart}`)
}

/** Minimal JSONC reader: strips comments and trailing commas outside strings. */
export function parseJsonc(text: string): unknown {
  let out = ""
  let inString = false
  let escaped = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!
    const next = text[i + 1] ?? ""
    if (inString) {
      out += char
      if (escaped) escaped = false
      else if (char === "\\") escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
      out += char
    } else if (char === "/" && next === "/") {
      while (i < text.length && text[i] !== "\n") i++
      out += "\n"
    } else if (char === "/" && next === "*") {
      i += 2
      while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++
      i++
    } else {
      out += char
    }
  }
  const noTrailingCommas = out.replace(/,(\s*[}\]])/g, "$1")
  return JSON.parse(noTrailingCommas) as unknown
}

export function extractPluginSpecs(config: unknown): string[] {
  if (!config || typeof config !== "object") return []
  const plugins = (config as { plugins?: unknown }).plugins
  if (!Array.isArray(plugins)) return []
  const specs: string[] = []
  for (const entry of plugins) {
    if (typeof entry === "string" && entry.trim()) specs.push(entry)
    else if (entry && typeof entry === "object") {
      const pkg = (entry as { package?: unknown }).package
      if (typeof pkg === "string" && pkg.trim()) specs.push(pkg)
    }
  }
  return specs
}

export interface ReferencedPlugins {
  keys: Set<string>
  /** Key prefixes from `prefix.*` entries (stored without the trailing `*`). */
  prefixes: string[]
  wildcardAll: boolean
  /** False when any existing config file could not be read/parsed. */
  complete: boolean
}

export type ReferencedReader = (filePath: string) => Promise<string>

function isMissing(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === "ENOENT")
}

/**
 * Reads every config file that exists and derives the referenced cache
 * keys. Missing files are fine; read/parse failures mark the result
 * incomplete so callers protect everything they cannot prove.
 */
export async function collectReferencedPlugins(
  files: readonly string[],
  readFile: ReferencedReader,
): Promise<ReferencedPlugins> {
  const keys = new Set<string>()
  const prefixes: string[] = []
  let wildcardAll = false
  let complete = true
  for (const file of files) {
    let text: string
    try {
      text = await readFile(file)
    } catch (error) {
      if (!isMissing(error)) complete = false
      continue
    }
    let specs: string[]
    try {
      specs = extractPluginSpecs(parseJsonc(text))
    } catch {
      complete = false
      continue
    }
    for (const raw of specs) {
      const spec = raw.trim()
      const unsigned = spec.replace(/^-+/, "")
      if (unsigned === "*" || unsigned === "*.*") {
        wildcardAll = true
        continue
      }
      if (unsigned.endsWith(".*")) {
        prefixes.push(unsigned.slice(0, -1)) // keep the trailing dot
        continue
      }
      const key = cacheKeyForSpec(spec)
      if (key) keys.add(key)
    }
  }
  return { keys, prefixes, wildcardAll, complete }
}

export type PluginKeyState = "loaded" | "referenced" | "unreferenced" | "unknown"

export function pluginKeyState(key: string, loaded: boolean, refs: ReferencedPlugins): PluginKeyState {
  if (loaded) return "loaded"
  if (refs.wildcardAll) return "referenced"
  if (refs.keys.has(key)) return "referenced"
  if (refs.prefixes.some((prefix) => key.startsWith(prefix))) return "referenced"
  return refs.complete ? "unreferenced" : "unknown"
}
