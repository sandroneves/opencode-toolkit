import { Schema } from "effect"
import { defineContractDescriptor } from "../contract-descriptor"
import { isCanonicalTimestamp } from "./core"
import type { PromptDraft, PromptLibrarySnapshot, PromptRecord } from "./types"

const PromptDraftSchema = Schema.Struct({
  title: Schema.String,
  tags: Schema.Array(Schema.String),
  body: Schema.String,
})

const PromptUseTimestampSchema = Schema.String.check(Schema.makeFilter(isCanonicalTimestamp))

export const PromptRecordSchema = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  tags: Schema.Array(Schema.String),
  body: Schema.String,
  // Older providers omitted the key. Explicit malformed values still fail the codec.
  useHistory: Schema.optionalKey(Schema.Array(PromptUseTimestampSchema)),
  revision: Schema.String,
})

export const PromptLibrarySnapshotSchema = Schema.Struct({
  prompts: Schema.Array(PromptRecordSchema),
  issues: Schema.Array(Schema.Struct({
    id: Schema.String,
    code: Schema.Literals(["invalid-file", "unreadable-file", "unsafe-file"]),
  })),
})

const PromptVersionSchema = Schema.Struct({
  id: Schema.String,
  revision: Schema.String,
})

const PromptUseSchema = Schema.Struct({
  id: Schema.String,
})

const PromptUpdateSchema = Schema.Struct({
  id: Schema.String,
  revision: Schema.String,
  draft: PromptDraftSchema,
})

export const ReusablePrompts = defineContractDescriptor({
  id: "opencode-toolkit.reusable-prompts",
  methods: {
    list: { output: PromptLibrarySnapshotSchema as any },
    create: { input: PromptDraftSchema as any, output: PromptRecordSchema as any },
    update: { input: PromptUpdateSchema as any, output: PromptRecordSchema as any },
    recordUse: { input: PromptUseSchema as any, output: PromptRecordSchema as any },
    delete: { input: PromptVersionSchema as any },
  },
})

export interface ReusablePromptsApi {
  list(): Promise<PromptLibrarySnapshot>
  create(draft: PromptDraft): Promise<PromptRecord>
  update(input: { id: string; revision: string; draft: PromptDraft }): Promise<PromptRecord>
  recordUse(input: { id: string }): Promise<PromptRecord>
  delete(input: { id: string; revision: string }): Promise<void>
}
