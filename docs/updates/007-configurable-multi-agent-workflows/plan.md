# Update Plan — 007: Configurable Multi-Agent Workflows

## Update status

- **ID:** `007`
- **Status:** `in_progress`
- **Created:** `2026-12-13`
- **Last updated:** `2026-12-13`
- **Situation:** Initial assessment recorded; V1 product decisions and runtime feasibility remain open.
- **Next action:** Confirm the V1 authoring surface, sharing scope, and execution policy before specifying the runtime spike.
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** [Toolkit runtime](../../../spec/SPEC-toolkit-runtime.md) · [005: Reusable prompts](../005-reusable-prompt-library/plan.md) · [006: Phase-aware routing](../006-phase-aware-agent/plan.md)

## 1. Request, proposal, and scope

> Eu gostaria de registrar aqui um plano de atualização novo, focado em criação de múltiplos agentes. Como eles se comunicam entre si, qual o ramo ou nicho de atuação deles, aqueles que são cross entre ramos ou nichos diferentes. Todos esses detalhes de como eles devem e podem atuar devem ser parametrizável, devem ser cadastrável. Eu posso criar agentes e definir o fluxo de trabalho deles and os dados, como eles interagem entre si. E aí eu queria que você avaliasse essa sugestão e comparasse com o que já existe hoje no Open Code. para que a gente não tenha uma duplicidade de recursos.

**Objective:** Let a user define and reuse a team of agents, specify what each agent is responsible for, and make explicit which agent acts next and what data it receives. Keep OpenCode as the execution and permission authority.

**Product boundary under evaluation:** Create or select native agents; register domain memberships and capabilities; define workflows with explicit handoffs; declare input and output fields and mappings; validate and preview the definition. For example, `Research → Analysis → Review` can reuse one reviewer across research and support without cloning the agent or granting it access to all data in either domain.

**Suggested V1, not approved:** Start with explicitly started runs in one project, linear steps, one-way handoffs, and simple structured data contracts. Preserve branching, parallelism, feedback loops, approval steps, and richer workflow editing as candidates, not as delivery promises. Do not build a separate agent runtime, permission system, scheduler, or external message bus. Implementation, install, rollout, and migration are outside this request.

## 2. Procedure, conditions, and authorization

- This request covers local analysis and planning records. No runtime spike, provider invocation, live data access, config edits, or host reload was authorized.
- Before implementation approval, confirm the product decisions below. Any experiment must use a disposable project/profile and synthetic fixtures with a mocked provider. If the host path cannot be isolated, stop and record the gap.
- An implementation approval must not imply permission to disclose data across providers, write outside the authorized project, or perform consequential external operations.

## 3. Analysis and decisions

### OpenCode V2 baseline and potential gaps

Reviewed the current [OpenCode V2 documentation](https://opencode.ai/docs/) and [published OpenAPI](https://opencode.ai/docs/openapi.json) on 2026-12-13. This is a documentation comparison, not proof of behavior on the Toolkit's pinned host.

| Capability | Documented in OpenCode | What could justify Toolkit work |
|---|---|---|
| Create and configure agents | [Agents](https://opencode.ai/docs/agents/) supports native Markdown/config definitions for role instructions, model, permissions and agent type. The public [Agent API](https://opencode.ai/docs/build/api#tag-agent) lists and reads agents; [plugin transforms](https://opencode.ai/docs/build/plugins/server/#agent) can modify the effective registry but do not by themselves persist an authoring operation. | If authoring is needed, edit or generate the native definition through a verified path. Do not store a competing definition or assume the host has a full agent-write API. |
| Delegate and exchange results | The [`subagent` tool](https://opencode.ai/docs/tools/#subagent) runs a child in the background, reports back to the parent and supports follow-up using the child session ID. [Native permissions](https://opencode.ai/docs/permissions/) govern allowed delegation and tools. | An explicit reusable map of allowed handoffs and fields per connection. Parent–child delegation is not evidence of a general peer-to-peer messaging contract. V1 need not add one. |
| Classify by domain or niche | Native instructions can describe a specialty, and a native agent can be reused wherever permitted. | A searchable many-to-many association between agents and domains, independent of instructions and permissions. No such catalog was identified in the reviewed docs. |
| Describe and launch workflows | [Commands](https://opencode.ai/docs/commands/#background) can select an agent/model and delegate. The [experimental automation API](https://opencode.ai/docs/build/api#tag-experimental) offers triggers and prompt or programmatic actions. | A versionable definition for step order, roles, mappings, and a preflight preview. A fixed command or scripted automation might suffice for some cases; no equivalent declarative workflow authoring contract was identified. Scheduling is outside the proposed V1. |
| Contracted data transfer | The [API](https://opencode.ai/docs/build/api) exposes sessions, prompts, messages and experimental primitives. The reviewed session prompt contract does not expose a general JSON Schema result parameter. [Client events](https://opencode.ai/docs/build/client/#stream-events) are not a durable run ledger. | Define and validate the expected payload, correlate it to the expected step, and project only named fields. Do not assume a structured-output guarantee, reliable replay, or exactly-once dispatch from the host. |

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
| Native documentation vs. pinned host | Verify agent discovery, explicit targeting, completion and result correlation, and effective permissions in the disposable target. Separate documented behavior from observed behavior. |
| Cross-domain data exposure | Domain tags express classification, not access. Pass only mapped fields through authorized edges; do not attach full transcripts, credentials, or unrelated artifacts. A domain match never grants access or permission to use a different provider. |
| Output treated as control or authority | Treat outputs as untrusted data. Validate them before dispatch; neither output text nor role labels can change the target, request new tools, or circumvent host approval. |
| Duplicate, failed, or ambiguous runs | Before adding retries or resumption, prove how the adapter correlates one result with its step and avoids duplicate dispatch. On an unverified result, stop before the next agent and report the blocked step. |

### Open product decisions

1. **Authoring and sharing:** Desktop editor or versioned project file first? Personal definitions or definitions shared through the project? Recommendation: begin with a versioned project file; add a Desktop editor only if visual authoring is a first-release requirement.
2. **Execution and supervision:** Explicitly start a linear workflow or include branches/parallelism in V1? Should operators approve each handoff or approve the declared data flow before starting, with host permissions still applying step by step? Recommendation: explicit launch, linear order, preview before launch, and no runtime expansion of the approved flow.
3. **Data and retention:** Which data classes may cross steps, who can inspect run evidence, and what should be retained? Recommendation: typed explicitly mapped values, same project, minimal run metadata, and no separate raw-payload or transcript storage. Agree on concrete field/budget/retention limits before implementation.

## 4. Phases and acceptance criteria

These are proposed checkpoints, not an approved implementation contract. Finalize concrete interface behavior and limits after product decisions and the spike.

| Phase | Tasks | Proposed checkpoint |
|---|---|---|
| Scope and native baseline | `007-01` | Confirm V1 and show a concrete gap that a native configuration example does not fill. Otherwise stop before building a feature. |
| Runtime feasibility | `007-02` | With a mocked provider, verify explicit agent targeting, effective host permissions, and one correctly attributed result for each of two steps. Record unsupported paths. |
| Author and validate | `007-03` | One native `reviewer` can appear in two domains without cloning; an unresolved agent, disallowed edge, or invalid field mapping blocks dispatch. |
| Execute and diagnose | `007-04` | A synthetic two-step run passes exactly the mapped fields to step two; an invalid step-one result dispatches step two zero times. Show the failed step without logging its raw payload. |
| Close | `007-05` | Document the native/Toolkit boundary, limitations, successful and failing paths, and rollback. Record verification evidence in the execution checklist. |

## 5. Technical plan

Provisional path: workflow definition → validation and preview → explicit start → native agent step → validate and map result → native next step or stop. Keep workflow validation and field mapping testable without the host, and keep agent resolution, execution and permission checks behind a thin native adapter. The spike must prove that both the adapter and any approved authoring surface preserve OpenCode's native ownership; if not, narrow to native configuration guidance and validation rather than silently building a parallel runtime.

## 6. Completion boundary

Close an approved implementation only after the confirmed criteria and the mocked target-host checks have evidence, the native/Toolkit responsibilities and limitations are documented, and disabling the Toolkit workflow feature leaves native agents and existing session/scheduler data intact. Installation and rollout are separate. If native features suffice, record that finding and do not build a duplicate.
