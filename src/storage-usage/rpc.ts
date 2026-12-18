import type { CategoryId, PluginCacheKeyInfo, StorageSnapshot } from "./scan"
import type { StorageSettings } from "./settings"

/** A plugin cache key annotated by the server with its loaded state. */
export interface StoragePluginKeyInfo extends PluginCacheKeyInfo {
  /** True when a loaded plugin instance runs from inside this cache key. */
  loaded: boolean
}

export interface StorageSnapshotResult extends Omit<StorageSnapshot, "pluginKeys"> {
  pluginKeys: StoragePluginKeyInfo[]
}

export type { StorageSettings }

const CATEGORY_IDS: readonly CategoryId[] = [
  "database",
  "database-wal",
  "database-shm",
  "tool-output",
  "tools",
  "shell",
  "log",
  "snapshot",
  "storage",
  "repos",
  "cache-bin",
  "browser-exports",
  "models-manifest",
]

const generationSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    timestamp: { type: ["number", "null"] },
    rejected: { type: "boolean" },
    bytes: { type: "number" },
    fileCount: { type: "number" },
  },
  required: ["name", "timestamp", "rejected", "bytes", "fileCount"],
  additionalProperties: false,
} as const

const stagingSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    timestamp: { type: ["number", "null"] },
    bytes: { type: "number" },
    fileCount: { type: "number" },
  },
  required: ["name", "timestamp", "bytes", "fileCount"],
  additionalProperties: false,
} as const

const pluginKeySchema = {
  type: "object",
  properties: {
    key: { type: "string" },
    bytes: { type: "number" },
    fileCount: { type: "number" },
    generations: { type: "array", items: generationSchema },
    staging: { type: "array", items: stagingSchema },
    otherBytes: { type: "number" },
    otherFileCount: { type: "number" },
    empty: { type: "boolean" },
    newestGenerationAt: { type: ["number", "null"] },
    loaded: { type: "boolean" },
  },
  required: ["key", "bytes", "fileCount", "generations", "staging", "otherBytes", "otherFileCount", "empty", "newestGenerationAt", "loaded"],
  additionalProperties: false,
} as const

const categorySchema = {
  type: "object",
  properties: {
    id: { type: "string", enum: [...CATEGORY_IDS] },
    bytes: { type: "number" },
    fileCount: { type: "number" },
    exists: { type: "boolean" },
  },
  required: ["id", "bytes", "fileCount", "exists"],
  additionalProperties: false,
} as const

const rootsSchema = {
  type: "object",
  properties: {
    config: { type: "string" },
    cache: { type: "string" },
    data: { type: "string" },
    state: { type: "string" },
  },
  required: ["config", "cache", "data", "state"],
  additionalProperties: false,
} as const

const snapshotSchema = {
  type: "object",
  properties: {
    scannedAt: { type: "number" },
    roots: rootsSchema,
    pluginKeys: { type: "array", items: pluginKeySchema },
    pluginCacheBytes: { type: "number" },
    categories: { type: "array", items: categorySchema },
    errors: {
      type: "array",
      items: {
        type: "object",
        properties: { path: { type: "string" }, message: { type: "string" } },
        required: ["path", "message"],
        additionalProperties: false,
      },
    },
  },
  required: ["scannedAt", "roots", "pluginKeys", "pluginCacheBytes", "categories", "errors"],
  additionalProperties: false,
} as const

const settingsSchema = {
  type: "object",
  properties: {
    version: { type: "number" },
    keepGenerations: { type: "number" },
    toolOutputDays: { type: "number" },
    logDays: { type: "number" },
    logCapMB: { type: "number" },
  },
  required: ["version", "keepGenerations", "toolOutputDays", "logDays", "logCapMB"],
  additionalProperties: false,
} as const

const cleanupCategorySchema = { type: "string", enum: ["staging", "generations", "orphan-keys", "tool-output", "logs"] } as const

const cleanupItemSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    category: cleanupCategorySchema,
    reason: { type: "string" },
    bytes: { type: "number" },
    ageMs: { type: "number" },
  },
  required: ["id", "category", "reason", "bytes", "ageMs"],
  additionalProperties: false,
} as const

const cleanupPreviewSchema = {
  type: "object",
  properties: {
    previewId: { type: "string" },
    generatedAt: { type: "number" },
    totalBytes: { type: "number" },
    items: { type: "array", items: cleanupItemSchema },
  },
  required: ["previewId", "generatedAt", "totalBytes", "items"],
  additionalProperties: false,
} as const

const boolRecordSchema = {
  type: "object",
  properties: {
    staging: { type: "boolean" },
    generations: { type: "boolean" },
    "orphan-keys": { type: "boolean" },
    "tool-output": { type: "boolean" },
    logs: { type: "boolean" },
  },
  required: ["staging", "generations", "orphan-keys", "tool-output", "logs"],
  additionalProperties: false,
} as const

const scheduleSchema = {
  type: "object",
  properties: {
    version: { type: "number" },
    enabled: { type: "boolean" },
    mode: { type: "string", enum: ["report", "auto"] },
    categories: boolRecordSchema,
    previewSeen: boolRecordSchema,
    lastRunAt: { type: ["number", "null"] },
  },
  required: ["version", "enabled", "mode", "categories", "previewSeen", "lastRunAt"],
  additionalProperties: false,
} as const

const auditRecordSchema = {
  type: "object",
  properties: {
    ranAt: { type: "number" },
    mode: { type: "string", enum: ["report", "auto"] },
    plannedItems: { type: "number" },
    plannedBytes: { type: "number" },
    freedBytes: { type: "number" },
    deferredCount: { type: "number" },
    outcome: { type: "string" },
  },
  required: ["ranAt", "mode", "plannedItems", "plannedBytes", "freedBytes", "deferredCount", "outcome"],
  additionalProperties: false,
} as const

const backupSelectionSchema = {
  type: "object",
  properties: {
    config: { type: "boolean" },
    secrets: { type: "boolean" },
    data: { type: "boolean" },
    toolkitState: { type: "boolean" },
    pluginManifest: { type: "boolean" },
    toolOutput: { type: "boolean" },
    logs: { type: "boolean" },
    pluginCache: { type: "boolean" },
  },
  required: ["config", "secrets", "data", "toolkitState", "pluginManifest", "toolOutput", "logs", "pluginCache"],
  additionalProperties: false,
} as const

const backupProgressSchema = {
  type: "object",
  properties: {
    doneFiles: { type: "number" },
    totalFiles: { type: "number" },
    doneBytes: { type: "number" },
    totalBytes: { type: "number" },
  },
  required: ["doneFiles", "totalFiles", "doneBytes", "totalBytes"],
  additionalProperties: false,
} as const

export const StorageUsage = {
  id: "storage.inventory",
  methods: {
    scan: {
      input: {
        type: "object",
        properties: { fresh: { type: "boolean" } },
        additionalProperties: false,
      },
      output: snapshotSchema,
    },
    settingsRead: {
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      output: settingsSchema,
    },
    settingsWrite: {
      input: {
        type: "object",
        properties: { settings: settingsSchema },
        required: ["settings"],
        additionalProperties: false,
      },
      output: settingsSchema,
    },
    cleanupPreview: {
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      output: cleanupPreviewSchema,
    },
    cleanupExecute: {
      input: {
        type: "object",
        properties: {
          previewId: { type: "string" },
          itemIds: { type: "array", items: { type: "string" } },
        },
        required: ["previewId", "itemIds"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          outcomes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                id: { type: "string" },
                category: cleanupCategorySchema,
                status: { type: "string", enum: ["deleted", "skipped-locked", "failed", "missing"] },
                bytesFreed: { type: "number" },
                error: { type: "string" },
              },
              required: ["id", "category", "status", "bytesFreed"],
              additionalProperties: false,
            },
          },
          totalFreedBytes: { type: "number" },
        },
        required: ["outcomes", "totalFreedBytes"],
        additionalProperties: false,
      },
    },
    scheduleRead: {
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      output: scheduleSchema,
    },
    scheduleWrite: {
      input: {
        type: "object",
        properties: { schedule: scheduleSchema },
        required: ["schedule"],
        additionalProperties: false,
      },
      output: scheduleSchema,
    },
    scheduleHistory: {
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { runs: { type: "array", items: auditRecordSchema } },
        required: ["runs"],
        additionalProperties: false,
      },
    },
    backupDestination: {
      input: {
        type: "object",
        properties: { workspaceRelativePath: { type: "string", maxLength: 32768 } },
        required: ["workspaceRelativePath"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { destinationId: { type: "string" } },
        required: ["destinationId"],
        additionalProperties: false,
      },
    },
    backupEstimate: {
      input: {
        type: "object",
        properties: { selection: backupSelectionSchema, destinationId: { type: "string" } },
        required: ["selection", "destinationId"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          estimatedBytes: { type: "number" },
          fileCount: { type: "number" },
          errors: { type: "array", items: { type: "string" } },
          warnings: { type: "array", items: { type: "string" } },
        },
        required: ["estimatedBytes", "fileCount", "errors", "warnings"],
        additionalProperties: false,
      },
    },
    backupStart: {
      input: {
        type: "object",
        properties: { selection: backupSelectionSchema, destinationId: { type: "string" } },
        required: ["selection", "destinationId"],
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { started: { type: "boolean" }, error: { type: "string" } },
        required: ["started"],
        additionalProperties: false,
      },
    },
    backupStatus: {
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: {
          running: { type: "boolean" },
          progress: backupProgressSchema,
          lastResult: {
            type: "object",
            properties: {
              folder: { type: "string" },
              status: { type: "string" },
              cancelled: { type: "boolean" },
              totalBytes: { type: "number" },
              fileCount: { type: "number" },
            },
            required: ["folder", "status", "cancelled", "totalBytes", "fileCount"],
            additionalProperties: false,
          },
        },
        required: ["running"],
        additionalProperties: false,
      },
    },
    backupCancel: {
      input: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      output: {
        type: "object",
        properties: { cancelled: { type: "boolean" } },
        required: ["cancelled"],
        additionalProperties: false,
      },
    },
  },
  events: {},
} as const
