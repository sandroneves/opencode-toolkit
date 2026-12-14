import { Option, Schema } from "effect"
import { PromptLibrarySnapshotSchema, PromptRecordSchema, type ReusablePromptsApi } from "./contract"
import { MAX_USE_HISTORY } from "./core"
import type { PromptRecord } from "./types"

const decodeSnapshot = Schema.decodeUnknownOption(PromptLibrarySnapshotSchema)
const decodeRecord = Schema.decodeUnknownOption(PromptRecordSchema)

const requireValid = Option.getOrThrowWith(() => new TypeError("Invalid prompt library response."))

function normalizeRecord(record: typeof PromptRecordSchema.Type): PromptRecord {
  // Match the store's append order and cap. All timestamps have already
  // been validated, including those that are about to be dropped.
  return { ...record, tags: [...record.tags], useHistory: record.useHistory?.slice(-MAX_USE_HISTORY) ?? [] }
}

export function createPromptLibraryApi(api: ReusablePromptsApi): ReusablePromptsApi {
  return {
    async list() {
      const snapshot = requireValid(decodeSnapshot(await api.list()))
      return { prompts: snapshot.prompts.map(normalizeRecord), issues: [...snapshot.issues] }
    },
    async create(draft) {
      return normalizeRecord(requireValid(decodeRecord(await api.create(draft))))
    },
    async update(input) {
      return normalizeRecord(requireValid(decodeRecord(await api.update(input))))
    },
    async recordUse(input) {
      return normalizeRecord(requireValid(decodeRecord(await api.recordUse(input))))
    },
    delete: (input) => api.delete(input),
  }
}
