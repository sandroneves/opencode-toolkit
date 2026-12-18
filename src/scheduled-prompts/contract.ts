import { Schema } from "effect"
import { defineContractDescriptor } from "../contract-descriptor"

const Run = Schema.Struct({
  at: Schema.Number, status: Schema.String, reason: Schema.String,
  responseID: Schema.optional(Schema.String), sessionID: Schema.optional(Schema.String),
  promptId: Schema.optional(Schema.String), revision: Schema.optional(Schema.String),
})
const Schedule = Schema.Union([
  Schema.Struct({ type: Schema.Literal("once"), at: Schema.Number }),
  Schema.Struct({ type: Schema.Literal("interval"), minutes: Schema.Number }),
])
const PromptRef = Schema.Struct({
  promptId: Schema.String,
  variables: Schema.optional(Schema.Record(Schema.String, Schema.String)),
})
export const ScheduledTaskSchema = Schema.Struct({
  id: Schema.String, title: Schema.String,
  prompt: Schema.optional(Schema.String), promptRef: Schema.optional(PromptRef),
  serverID: Schema.String,
  targetSessionID: Schema.String,
  destination: Schema.Literals(["target", "task", "new"]),
  busyPolicy: Schema.Literals(["queue", "idle-only"]),
  schedule: Schedule,
  status: Schema.Literals(["active", "paused", "done"]),
  nextDueAt: Schema.Number,
  tags: Schema.optional(Schema.Array(Schema.String)),
  pauseReason: Schema.optional(Schema.String),
  pauseProviderID: Schema.optional(Schema.String),
  pausedAt: Schema.optional(Schema.Number),
  createdAt: Schema.optional(Schema.Number),
  taskSessionID: Schema.optional(Schema.String), history: Schema.Array(Run),
})
const TaskInput = Schema.Struct({
  id: Schema.optional(Schema.String), title: Schema.String,
  prompt: Schema.optional(Schema.String), promptRef: Schema.optional(PromptRef),
  serverID: Schema.String, targetSessionID: Schema.String,
  destination: Schema.optional(Schema.String), busyPolicy: Schema.optional(Schema.String),
  schedule: Schema.Unknown, tags: Schema.optional(Schema.Unknown),
})
const Session = Schema.Struct({ id: Schema.String, title: Schema.String, serverID: Schema.String })
const SavedPromptSummary = Schema.Struct({
  id: Schema.String, title: Schema.String, tags: Schema.Array(Schema.String),
  variables: Schema.Array(Schema.String), revision: Schema.String,
})
const Event = Schema.Struct({
  taskID: Schema.String,
  title: Schema.String,
  status: Schema.String,
  reason: Schema.String,
  sessionID: Schema.optional(Schema.String),
})
export const ScheduledTasksStorageSchema = Schema.Struct({ tasks: Schema.Array(Schema.Unknown) })
export const ScheduledPrompts = defineContractDescriptor({
  id: "opencode-toolkit.scheduled-prompts",
  methods: {
    list: { output: Schema.Array(ScheduledTaskSchema) as any },
    sessions: { input: Schema.Struct({ serverID: Schema.String }) as any, output: Schema.Array(Session) as any },
    savedPrompts: { output: Schema.Array(SavedPromptSummary) as any },
    add: { input: TaskInput as any, output: ScheduledTaskSchema as any },
    update: { input: TaskInput as any, output: ScheduledTaskSchema as any },
    convertLegacy: {
      input: Schema.Struct({ id: Schema.String }) as any,
      output: ScheduledTaskSchema as any,
    },
    remove: { input: Schema.Struct({ id: Schema.String }) as any },
    runNow: {
      input: Schema.Struct({ id: Schema.String }) as any,
      output: Schema.Struct({ status: Schema.String, reason: Schema.optional(Schema.String) }) as any,
    },
    pause: { input: Schema.Struct({ id: Schema.String, paused: Schema.Boolean }) as any },
  },
  events: { run: Event as any },
})
