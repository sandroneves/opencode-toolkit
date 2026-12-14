import type { PromptDraft } from "./types"

const VARIABLE_PATTERN = /\\?\{\{([A-Za-z_][A-Za-z0-9_]*)\}\}/g
export const MAX_USE_HISTORY = 20
type NormalizedPromptDraft = Omit<PromptDraft, "tags"> & { tags: string[] }

function invalidDraft(): TypeError {
  return new TypeError("Invalid prompt draft.")
}

export function normalizePromptDraft(input: PromptDraft): NormalizedPromptDraft {
  if (!input || typeof input !== "object"
    || typeof input.title !== "string"
    || !Array.isArray(input.tags)
    || typeof input.body !== "string") {
    throw invalidDraft()
  }

  const title = input.title.trim()
  if (!title || !input.body.trim()) throw invalidDraft()

  const tags: string[] = []
  const seen = new Set<string>()
  for (const candidate of input.tags) {
    if (typeof candidate !== "string") throw invalidDraft()
    const tag = candidate.trim()
    if (!tag) continue
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    tags.push(tag)
  }

  return { title, tags, body: input.body }
}

function parseYamlString(value: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new TypeError("Invalid prompt file.")

  if (trimmed.startsWith('"')) {
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      throw new TypeError("Invalid prompt file.")
    }
    if (typeof parsed !== "string") throw new TypeError("Invalid prompt file.")
    return parsed
  }

  // Support only conservative plain scalars. Quoted serialization handles
  // values containing YAML syntax or ambiguous whitespace.
  if (trimmed.startsWith("'")
    || /^[\[\]{},&*!|>@%`#]/.test(trimmed)
    || /(^| )[-?]( |$)/.test(trimmed)
    || /:\s| #/.test(trimmed)
    || /^(?:[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?|true|false|null|~)$/i.test(trimmed)
    || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    throw new TypeError("Invalid prompt file.")
  }
  return trimmed
}

function parseInlineTags(value: string): string[] {
  const source = value.trim()
  if (!source.startsWith("[") || !source.endsWith("]")) {
    throw new TypeError("Invalid prompt file.")
  }
  const inside = source.slice(1, -1).trim()
  if (!inside) return []

  const elements: string[] = []
  let start = 0
  let inQuotes = false
  let escaped = false
  for (let index = 0; index < inside.length; index += 1) {
    const char = inside[index]
    if (inQuotes) {
      if (escaped) escaped = false
      else if (char === "\\") escaped = true
      else if (char === '"') inQuotes = false
    } else if (char === '"') {
      inQuotes = true
    } else if (char === ",") {
      elements.push(inside.slice(start, index).trim())
      start = index + 1
    }
  }
  if (inQuotes || escaped) throw new TypeError("Invalid prompt file.")
  elements.push(inside.slice(start).trim())
  if (elements.some((element) => !element)) throw new TypeError("Invalid prompt file.")
  return elements.map(parseYamlString)
}

export function isCanonicalTimestamp(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false
  const timestamp = Date.parse(value)
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString() === value
}

function normalizeUseHistory(history: readonly string[]): string[] {
  if (!Array.isArray(history) || !history.every(isCanonicalTimestamp)) {
    throw new TypeError("Invalid prompt file.")
  }
  return history.slice(-MAX_USE_HISTORY)
}

function parseHeader(header: string): { title: string; tags: string[]; useHistory: string[] } {
  const lines = header.split(/\r?\n/)
  let title: string | undefined
  let tags: string[] | undefined
  let useHistory: string[] | undefined

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (!line.trim()) throw new TypeError("Invalid prompt file.")
    const match = /^(title|tags|use-history):(?:[ \t]*(.*))?$/.exec(line)
    if (!match) throw new TypeError("Invalid prompt file.")
    const key = match[1]
    const rawValue = match[2] ?? ""

    if (key === "title") {
      if (title !== undefined || !rawValue.trim()) throw new TypeError("Invalid prompt file.")
      title = parseYamlString(rawValue)
      continue
    }
    if (key === "tags") {
      if (tags !== undefined) throw new TypeError("Invalid prompt file.")
      if (rawValue.trim()) {
        tags = parseInlineTags(rawValue)
        continue
      }

      const blockTags: string[] = []
      while (index + 1 < lines.length && /^  -(?:[ \t]+.+)$/.test(lines[index + 1])) {
        const item = /^  -[ \t]+(.+)$/.exec(lines[index + 1])
        if (!item) throw new TypeError("Invalid prompt file.")
        blockTags.push(parseYamlString(item[1]))
        index += 1
      }
      tags = blockTags
      continue
    }

    if (useHistory !== undefined || !rawValue.trim()) throw new TypeError("Invalid prompt file.")
    useHistory = normalizeUseHistory(parseInlineTags(rawValue))
  }

  if (title === undefined || tags === undefined) throw new TypeError("Invalid prompt file.")
  return { title, tags, useHistory: useHistory ?? [] }
}

export function parsePromptFile(id: string, raw: string): {
  id: string
  title: string
  tags: string[]
  body: string
  useHistory: string[]
} {
  if (typeof id !== "string" || !id || typeof raw !== "string") {
    throw new TypeError("Invalid prompt file.")
  }
  const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(raw)
  if (!frontMatter) throw new TypeError("Invalid prompt file.")

  const metadata = parseHeader(frontMatter[1])
  const body = raw.slice(frontMatter[0].length)
  const normalized = normalizePromptDraft({ ...metadata, body })
  return { id, ...normalized, useHistory: metadata.useHistory }
}

export function serializePromptFile(draft: PromptDraft, useHistory: readonly string[] = []): string {
  const normalized = normalizePromptDraft(draft)
  const normalizedUseHistory = normalizeUseHistory(useHistory)
  const title = JSON.stringify(normalized.title)
  const tags = normalized.tags.map((tag) => JSON.stringify(tag)).join(", ")
  const history = `use-history: [${normalizedUseHistory.map((timestamp) => JSON.stringify(timestamp)).join(", ")}]\n`
  return `---\ntitle: ${title}\ntags: [${tags}]\n${history}---\n${normalized.body}`
}

export function promptVariables(body: string): string[] {
  if (typeof body !== "string") throw new TypeError("Invalid prompt body.")
  const found = new Set<string>()
  for (const match of body.matchAll(VARIABLE_PATTERN)) {
    if (match[0].startsWith("\\")) continue
    found.add(match[1])
  }
  return [...found]
}

export function renderPrompt(body: string, values: Readonly<Record<string, string>>): string {
  if (typeof body !== "string" || !values || typeof values !== "object") {
    throw new TypeError("Invalid prompt values.")
  }

  let result = ""
  let cursor = 0
  for (const match of body.matchAll(VARIABLE_PATTERN)) {
    const index = match.index ?? 0
    result += body.slice(cursor, index)
    const marker = match[0]
    if (marker.startsWith("\\")) {
      result += marker.slice(1)
    } else {
      const name = match[1]
      const value = Object.hasOwn(values, name) ? values[name] : undefined
      if (typeof value !== "string" || !value.trim()) {
        throw new Error("A required prompt value is missing or blank.")
      }
      result += value
    }
    cursor = index + marker.length
  }
  return result + body.slice(cursor)
}
