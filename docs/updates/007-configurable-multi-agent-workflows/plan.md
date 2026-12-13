# Update Plan — 007: Configurable Multi-Agent Workflows

**Approved**: 2026-12-13 - user: "Muito bom, pode atualizar o plano completamente com as sugestões que você trouxe, tá? Com todas as."

## Update status

- **ID:** `007`
- **Status:** `pending`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-13`
- **Situation:** V1 recommendations recorded; no feasibility spike, implementation, or rollout has started.
- **Next action:** When requested, specify the native-only comparison and seek authorization for an isolated feasibility spike.
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [Toolkit runtime](../../../spec/SPEC-toolkit-runtime.md) · [005: Reusable prompts](../005-reusable-prompt-library/plan.md) · [006: Phase-aware routing](../006-phase-aware-agent/plan.md)

## 1. Request, proposal, and scope

> Eu gostaria de registrar aqui um plano de atualização novo, focado em criação de múltiplos agentes. Como eles se comunicam entre si, qual o ramo ou nicho de atuação deles, aqueles que são cross entre ramos ou nichos diferentes. Todos esses detalhes de como eles devem e podem atuar devem ser parametrizável, devem ser cadastrável. Eu posso criar agentes e definir o fluxo de trabalho deles and os dados, como eles interagem entre si. E aí eu queria que você avaliasse essa sugestão e comparasse com o que já existe hoje no Open Code. para que a gente não tenha uma duplicidade de recursos.

**Objective:** Let a user define and reuse a team of agents, specify what each agent is responsible for, and make explicit which agent acts next and what data it receives. Keep OpenCode as the execution and permission authority.

**Product boundary under evaluation:** Create or select native agents; register domain memberships and capabilities; define workflows with explicit handoffs; declare input and output fields and mappings; validate and preview the definition. For example, `Research → Analysis → Review` can reuse one reviewer across research and support without cloning the agent or granting it access to all data in either domain.

**V1 direction:** Use a versioned definition scoped to one project, explicitly started runs, linear steps, one-way handoffs, and simple structured data contracts. Include a preflight preview with no agent execution, configurable dispatch and time limits, a stop-on-failure policy, and metadata-only run history. Use one synthetic worked example to compare the native-only path with the proposed Toolkit layer.

**Deferred:** Desktop visual editor, branching, parallelism, feedback loops, scheduling and event triggers, automatic retries or resumption, and cross-project/provider data handoffs. Do not build a separate agent runtime, permission system, scheduler, or external message bus. Implementation, installation, rollout, and migration are outside this request.

## 2. Procedure, conditions, and authorization

- The owner approved updating the local plan with the recommendations, not starting implementation. No runtime spike, provider invocation, live data access, config edits, or host reload was authorized.
- Any runtime experiment requires separate authorization and a disposable project/profile with synthetic fixtures and a mocked provider. If the host path cannot be isolated, stop and record the gap.
- An implementation approval must not imply permission to disclose data across providers, write outside the authorized project, or perform consequential external operations.

## 3. Analysis and decisions

### OpenCode V2 baseline and potential gaps

Reviewed the current [OpenCode V2 documentation](https://opencode.ai/docs/), [published OpenAPI](https://opencode.ai/docs/openapi.json), and the [v2.5.1 Code Mode source](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/codemode/agents.ts#L237-L246) on 2026-12-13. These are documentation and source findings, not proof that a path works in the target host configuration.

| Capability | Documented in OpenCode | What could justify Toolkit work |
|---|---|---|
| Create and configure agents | [Agents](https://opencode.ai/docs/agents/) supports native Markdown/config definitions for role instructions, model, permissions and agent type. The public [Agent API](https://opencode.ai/docs/build/api#tag-agent) lists and reads agents; [plugin transforms](https://opencode.ai/docs/build/plugins/server/#agent) can modify the effective registry but do not by themselves persist an authoring operation. | If authoring is needed, edit or generate the native definition through a verified path. Do not store a competing definition or assume the host has a full agent-write API. |
| Delegate and exchange results | The [`subagent` tool](https://opencode.ai/docs/tools/#subagent) runs a child in the background, reports back to the parent and supports follow-up using the child session ID. [Native permissions](https://opencode.ai/docs/permissions/) govern allowed delegation and tools. | An explicit reusable map of allowed handoffs and fields per connection. Parent–child delegation is not evidence of a general peer-to-peer messaging contract. V1 need not add one. |
| Classify by domain or niche | Native instructions can describe a specialty, and a native agent can be reused wherever permitted. | A searchable many-to-many association between agents and domains, independent of instructions and permissions. No such catalog was identified in the reviewed docs. |
| Describe and launch workflows | [Commands](https://opencode.ai/docs/commands/#background) can select an agent/model and delegate. Native Code Mode supports pipelines, parallel execution and conditional logic in JavaScript. The [experimental automation API](https://opencode.ai/docs/build/api#tag-experimental) offers scheduled triggers and programmatic actions. | A versionable declarative definition for step order, roles, mappings, and a preflight preview. If a native command or Code Mode script meets the confirmed use case, document that instead. Scheduling is outside the proposed V1. |
| Contracted data transfer | Code Mode `agent(..., { schema })` and `agent.start(...).ask(..., { schema })` support validated structured results; the ordinary session prompt API is a different surface and does not expose that parameter. [Client events](https://opencode.ai/docs/build/client/#stream-events) are not a durable run ledger. | Reuse native schema validation if available. The proposed addition is authoring schemas and field mappings per workflow plus projecting only named fields. Do not infer durable replay or exactly-once dispatch from schema support. |

**Release caveat:** The Code Mode multi-agent extension is gated by [`codemode_agents`](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/schema/src/config/flag.ts#L6-L24), off by default in release builds. Do not enable it in the installed host as part of this update. Test only the [schema subset supported by the pinned release](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/tool/plugin/codemode-agents.md#L88-L118). The release also has native [Automations](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/app/src/automations/route.tsx#L85-L119) and [role/model settings](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/app/src/settings/roles/roles.tsx#L150-L215); those are not an agent-domain catalog or workflow editor. The [scheduled code executor](https://github.com/anomalyco/opencode/blob/v2.5.1/packages/core/src/automation/code.ts#L226-L241) disables Code Mode agents; do not equate scheduled prompt dispatch with scheduled execution of the same pipeline.

### Current Toolkit and update boundaries

| Surface | Current state and boundary for `007` |
|---|---|
| Toolkit runtime | [`package.json`](../../../package.json) pins `@opencode/plugin` and `@opencode/client` at `2.5.1`. The [server entrypoint](../../../src/index.ts) composes provider usage; the [capability map](../../../spec/capability-map.md) covers runtime, provider usage, scheduled prompts, and migration, not multi-agent workflow authoring. |
| Scheduled prompts | [`main.ts`](../../../src/scheduled-prompts/main.ts) already targets sessions and tracks scheduled dispatch. A session finishing is not proof of a valid handoff result. Do not repurpose the scheduler or its data store as a workflow engine. |
| `005` | A personal library for filling the composer, not workflow definitions or autonomous execution. No dependency or shared store assumed. |
| `006` | Chooses a model/variant for a phase of a conversation. `007` coordinates different agents and the data passed between them. Step order must not change the active conversation's phase or grant implementation authority. No dependency on `006`; review shared integration points only. |

### Reuse and integration rule

If native agent definitions and commands meet the confirmed use case, prefer native configuration and an example over a new Toolkit feature. Where a gap remains, store only the missing workflow metadata and reference native agents by verified identity. A create-agent action, if approved and supported, must write to the native source of truth through a verified path, not maintain a second copy of instructions, models, tool grants, or permissions. Missing or ambiguous agent references must block dispatch rather than fall back to a similarly named agent.

### Dependencies and risks

| Risk or dependency | Required response |
|---|---|
| Native documentation vs. pinned host | Compare a native command/Code Mode baseline first. Verify Code Mode availability and supported invocation, agent discovery, explicit targeting, schema validation, result correlation, and effective permissions in the disposable target. Separate documented behavior from observed behavior. |
| Cross-domain data exposure | Domain tags express classification, not access. Pass only mapped fields through authorized edges; do not attach full transcripts, credentials, or unrelated artifacts. A domain match never grants access or permission to use a different provider. |
| Output treated as control or authority | Treat outputs as untrusted data. Validate them before dispatch; neither output text nor role labels can change the target, request new tools, or circumvent host approval. |
| Duplicate, failed, or ambiguous runs | Correlate one result with each expected step. On failure or ambiguity, stop before the next agent. Issue no automatic retry; if the host cannot confirm termination, report that the dispatched step may still be running. |
| Limits with different meanings | V1 limits Toolkit-issued agent dispatches and time to continue a workflow, not total model tokens, provider billing, or internal host tool activity. A deadline expiry does not prove that a running host step was cancelled. |

### V1 operating policy

- **Author and preview:** Store workflow definitions in version control, not run data or credentials. Show step order, native agent IDs, and permitted field names and types before start. Preflight makes zero agent calls and does not invent outputs. Block unresolved agent references, disallowed edges, missing required inputs, and incompatible field mappings. An edited definition requires a fresh preview before launch.
- **Start and stop:** Start only on an explicit user action after preview. Enforce the declared dispatch cap and workflow deadline; preserve native permission checks at every step. A blocked permission, invalid result, exhausted limit, or ambiguous completion stops further dispatch. Report the step and a stable reason; do not automatically retry or resume. Valid results pass only the explicitly mapped fields.
- **Record minimal evidence:** Keep the workflow ID and immutable revision, run/step IDs, selected native agents, timestamps, statuses, and stable reason codes. Do not copy prompts, transcripts, input/output values, credentials, or raw host/provider errors into Toolkit history or logs. Native session history remains a separate host surface. Specify read access, retention and numeric ceilings for actual usage before implementation; synthetic fixture values below do not set production defaults.
- **Prove the gap:** Use the same native `reviewer` in `research` and `support`. A research workflow passes `researchSummary` but not `customerMessage`; a support workflow passes `customerMessage` but not `researchSummary`. Compare a native-first version against the proposed declarative configuration on ease of changing the mapping, previewing it, and verifying it. If native configuration or scripting adequately meets the confirmed use case, document that and stop rather than build a duplicate.

## 4. Phases and acceptance criteria

These checkpoints reflect the approved direction. Finalize the interface and production limits after the native comparison and spike, before implementation.

| Phase | Tasks | Proposed checkpoint |
|---|---|---|
| Scope and native baseline | `007-01` | Specify the two-domain reviewer example, the native comparison procedure, and what counts as a sufficient native-only result. |
| Runtime feasibility | `007-02` | With a mocked provider, verify native-only execution, explicit agent targeting, effective host permissions, and one correctly attributed result per step. Determine how deadline expiry and stop confirmation are exposed. Record unsupported paths and decide whether a Toolkit layer is justified. |
| Author and validate | `007-03` | The example registers one reviewer in two domains. Preview lists each flow's own field names and causes zero dispatches. Each unresolved agent, forbidden edge, missing input or incompatible mapping independently blocks launch. |
| Execute and diagnose | `007-04` | Each two-step fixture passes only its mapped field. A dispatch cap of one blocks step two. A 100 ms fixture deadline reached while waiting for step one blocks step two even if a valid result arrives late. Invalid results and permission refusal also block step two. No automatic retry occurs; unrelated fields and payloads are absent from history and logs. |
| Close | `007-05` | Document the native/Toolkit boundary, example, limits, successful and failing paths, minimal history, and rollback. Record verification evidence in the execution checklist. |

## 5. Technical plan

Planned path: versioned workflow definition → validation and no-execution preview → explicit start → limits and native agent dispatch → validate and map the result → native next step or stop → metadata-only run history. Evaluate the native-only example before adding an adapter. Keep definition validation, projection, budget decisions and history redaction testable without the host. The spike must prove that the execution path preserves OpenCode's ownership; if not, narrow to native configuration guidance and validation rather than silently building a parallel runtime.

## 6. Completion boundary

Close the Toolkit path only after its confirmed criteria and mocked target-host checks have evidence, the native/Toolkit responsibilities and limitations are documented, and disabling the Toolkit feature leaves native agents and existing session/scheduler data intact. Installation and rollout are separate. Close the native-only path only after the approved scenario has evidence and its reusable configuration or script and limitations are documented. Do not mark any Toolkit delivery tasks as implemented on that path.
