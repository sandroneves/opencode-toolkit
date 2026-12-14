export type PromptRecord = {
  id: string
  title: string
  tags: string[]
  body: string
  useHistory: string[]
  revision: string
}

export type PromptDraft = {
  title: string
  tags: readonly string[]
  body: string
}

export type PromptIssue = {
  id: string
  code: "invalid-file" | "unreadable-file" | "unsafe-file"
}

export type PromptLibrarySnapshot = {
  prompts: PromptRecord[]
  issues: PromptIssue[]
}
