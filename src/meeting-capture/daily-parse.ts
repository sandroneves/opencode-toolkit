import type { DailyEntryItem } from "./types"

/**
 * Tolerant parser for the daily register Markdown produced by the
 * "daily accompaniment" seed prompt (Update 015): per-person sections with
 * Feito / Em andamento / Pontos de atenção / À Fazer buckets, bullets under
 * each bucket. Generation is LLM-produced, so the parser is permissive:
 * unknown headings start a new person, unknown lines are ignored, and text
 * before the first bucket label lands nowhere.
 */

const BUCKET_LABELS: { pattern: RegExp; key: "done" | "inProgress" | "attention" | "todo" }[] = [
  { pattern: /^em andamento/i, key: "inProgress" },
  { pattern: /^pontos de atenção/i, key: "attention" },
  { pattern: /^pontos de atencao/i, key: "attention" },
  { pattern: /^attention/i, key: "attention" },
  { pattern: /^feito/i, key: "done" },
  { pattern: /^done/i, key: "done" },
  { pattern: /^à fazer/i, key: "todo" },
  { pattern: /^a fazer/i, key: "todo" },
  { pattern: /^to do/i, key: "todo" },
]

function cleanInline(text: string): string {
  return text.replace(/\*\*/g, "").replace(/`/g, "").trim()
}

export function parseDailyText(text: string): DailyEntryItem[] {
  if (!text || !text.trim()) return []
  const people = new Map<string, DailyEntryItem>()
  let currentPerson: DailyEntryItem | undefined
  let currentBucket: "done" | "inProgress" | "attention" | "todo" | undefined

  const personFor = (name: string): DailyEntryItem => {
    const existing = people.get(name)
    if (existing) return existing
    const created: DailyEntryItem = { person: name, done: [], inProgress: [], attention: [], todo: [] }
    people.set(name, created)
    return created
  }

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue

    const heading = line.match(/^#{1,4}\s+(.+)$/)
    if (heading && !BUCKET_LABELS.some(({ pattern }) => pattern.test(cleanInline(heading[1])))) {
      const name = cleanInline(heading[1])
      if (name) {
        currentPerson = personFor(name)
        currentBucket = undefined
      }
      continue
    }

    const unbulleted = cleanInline(line.replace(/^[-*•]\s+/, ""))
    const bucket = BUCKET_LABELS.find(({ pattern }) => pattern.test(unbulleted))
    if (bucket && /[:：]?\s*$/.test(unbulleted) || (bucket && /^[^:：]{1,30}[:：]\s/.test(unbulleted))) {
      currentPerson ??= personFor("General")
      currentBucket = bucket.key
      const rest = unbulleted.replace(/^[^:：]+[:：]\s*/, "").trim()
      if (rest) currentPerson[currentBucket].push(rest)
      continue
    }

    const bullet = line.match(/^[-*•]\s+(.+)$/)
    const itemText = cleanInline(bullet ? bullet[1] : line)
    if (currentPerson && currentBucket && itemText) {
      currentPerson[currentBucket].push(itemText)
    }
  }

  return [...people.values()].filter(
    (person) => person.done.length + person.inProgress.length + person.attention.length + person.todo.length > 0,
  )
}
