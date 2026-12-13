export interface PromptFilterRecord {
  id: string
  title: string
  tags: readonly string[]
}

function compareText(left: string, right: string): number {
  return left.localeCompare(right, undefined, { sensitivity: "base" }) || left.localeCompare(right)
}

export function filterPrompts<T extends PromptFilterRecord>(
  prompts: readonly T[],
  titleQuery: string,
  activeTag?: string,
): T[] {
  const query = titleQuery.trim().toLowerCase()
  const tag = activeTag?.trim().toLowerCase() ?? ""

  return prompts
    .filter((prompt) =>
      (!query || prompt.title.toLowerCase().includes(query)) &&
      (!tag || prompt.tags.some((value) => value.trim().toLowerCase() === tag)))
    .slice()
    .sort((left, right) =>
      compareText(left.title, right.title) ||
      left.title.localeCompare(right.title) ||
      left.id.localeCompare(right.id))
}

export function listPromptTags(prompts: readonly PromptFilterRecord[]): string[] {
  const tags = new Map<string, string>()

  for (const prompt of prompts) {
    for (const value of prompt.tags) {
      const tag = value.trim()
      const key = tag.toLowerCase()
      if (key && !tags.has(key)) tags.set(key, tag)
    }
  }

  return [...tags.values()].sort(compareText)
}
