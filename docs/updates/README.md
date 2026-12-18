# Update Registry

This registry is the index and permanent ID allocator for planned project
updates. Keep one directory per update under this folder; `_template/` is not
an update and is not listed here.

## ID rules

- Reserve the next zero-padded numeric ID before creating an update folder.
- IDs have at least three digits, are permanent, and are never reused or
  renumbered, including when an update is cancelled.
- Keep the ID in the folder name and in all three update records.
- Update this registry whenever an update is created or its status, situation,
  or next action changes.

**Next ID:** `017`

## Status values

Use only:

- `pending` — recorded or in planning, including active analysis, review, and
  plan approval; authorized execution has not started.
- `in_progress` — authorized execution work has actually started.
- `completed` — all stated completion criteria are met and supported by
  evidence.
- `cancelled` — the owner stopped or closed work before its completion criteria
  were met; retain its records and document the decision and remaining gaps.

Use the situation and next-action fields to describe phases and blockers;
do not add ad-hoc status values such as `blocked` or `testing`.

## Dedicated session title

Rename the OpenCode chat or session dedicated to a specific update to
`Atualização NNN - Assunto resumido - Estado`. Use the permanent ID and
a recognizable short subject. Map `pending` to `Pendente`, `in_progress`
to `Em andamento`, `completed` to `Concluída`, and `cancelled` to
`Cancelada`. Example: `Atualização 006 - Agente por fase - Pendente`.

Set or correct the actual OpenCode session title when starting or resuming the
dedicated session and whenever its update changes status. Use the available
session-rename operation and verify its returned title; writing the title in a
plan or response is not sufficient. Do not rename unrelated or multi-topic
sessions, plan documents, or folders. If the current client cannot rename the
session, report the limitation and provide the exact title to apply manually.

## Planning and implementation gate

1. **Conceptual plan:** Record the problem, objective, expected behavior,
   deliverables, exclusions, constraints, and success criteria. Resolve
   product decisions before committing to implementation details.
2. **Technical plan and checklist:** Inspect the relevant source and
   contracts. Document the affected modules and interfaces, intended changes,
   sequencing, dependencies, risks, compatibility, and verification. Map all
   planned deliverables to stable task IDs in `execution.md`, each with
   dependencies, observable acceptance criteria, and planned checks.
3. **Implementation:** Start only when both plans and the checklist are
   complete for the approved scope, no decision blocking implementation
   remains, and the owner explicitly authorizes implementation. Record the
   readiness and authorization in `history.md`. Approval of the plan alone
   is not authorization to implement; an owner request to implement, apply,
   finish, or continue to the end is. If asked to implement before the gate
   is met, complete the missing planning criteria promptly in the same task
   when possible instead of parking the update; do not start product
   implementation or mark it `in_progress` until the gate is met.

Keep the update `pending` until authorized execution actually starts. Once
authorized, continuation is the default: do not re-ask per checklist item,
do not reopen plan defaults, and stop only when (a) the host/provider
contract proves a capability impossible, (b) live accounts, installation,
publishing, or external writes are required, (c) irreversible data loss or
secret exposure is risked, or (d) user scope directly conflicts. Gate
capabilities individually: an unproven capability stays unavailable with a
visible reason while unrelated work proceeds. Feasibility evidence is
proportional — source/declaration inspection plus mocked tests suffice for
local claims; an isolated runtime experiment (separately authorized, without
modifying the product) is required only when the user-visible claim depends
on runtime behavior mocks cannot establish. Plan-validator warnings do not
block; errors do. An update may close as `completed` for its local source
scope with user-run manual/Desktop validation explicitly unverified, but
must never be described as integral or fully verified in that state.

## Updates

| ID | Title | Status | Situation | Next action | Records |
|---|---|---|---|---|---|
| `001` | OpenCode Toolkit Plugin Consolidation | `in_progress` | Multiple execution criteria and the final checkpoint remain open. | Resume at the first remaining unchecked acceptance item in Task 4. | [Plan](001-opencode-toolkit-consolidation/plan.md) · [Execution](001-opencode-toolkit-consolidation/execution.md) · [History](001-opencode-toolkit-consolidation/history.md) |
| `002` | Integrated Usage and Scheduled Prompts UX Fixes | `completed` | Original scope and compact bottom-quota-strip follow-up are complete; follow-up commit `4b81bf5` is published and active, with user-reported UI validation. | None. Automated and manual evidence is recorded in the execution log; the agent did not visually inspect the host. | [Plan](002-integrated-usage-scheduled-prompts-ux-fixes/plan.md) · [Execution](002-integrated-usage-scheduled-prompts-ux-fixes/execution.md) · [History](002-integrated-usage-scheduled-prompts-ux-fixes/history.md) |
| `003` | Scheduled Prompt Save and GitHub Reinstall | `completed` | Fixes are published and active at `4b81bf5`; the user confirms all requested tests are complete. Manual validation is recorded as user-reported. | None. | [Plan](003-scheduled-prompt-save/plan.md) · [Execution](003-scheduled-prompt-save/execution.md) · [History](003-scheduled-prompt-save/history.md) |
| `004` | User-Facing Documentation Restructure | `completed` | README and three focused guides are complete; local links, anchors, assets, script names, whitespace, and tracked documentation diff checks passed. GitHub remains unchanged. | No further local work. Publishing is outside this update and was not performed. | [Plan](004-user-facing-documentation/plan.md) · [Execution](004-user-facing-documentation/execution.md) · [History](004-user-facing-documentation/history.md) |
| `005` | Reusable Prompt Library and Invocation | `completed` | Source-only delivery and follow-ups are complete. The user reports passing all listed manual scenarios on the updated build; broader Desktop compatibility and profile isolation remain unverified. | None for local source scope. Manual evidence is recorded as user-reported. | [Plan](005-reusable-prompt-library/plan.md) · [Execution](005-reusable-prompt-library/execution.md) · [History](005-reusable-prompt-library/history.md) |
| `006` | Phase-Aware Agent and Model Routing | `pending` | Expanded V1 scope recorded; implementation has not started. | Confirm the remaining profile and transition decisions before the runtime spike. | [Plan](006-phase-aware-agent/plan.md) · [Execution](006-phase-aware-agent/execution.md) · [History](006-phase-aware-agent/history.md) |
| `007` | Configurable Multi-Agent Workflows | `pending` | V1 recommendations recorded; no feasibility spike, implementation, or rollout has started. | When requested, specify the native-only comparison and seek authorization for an isolated feasibility spike. | [Plan](007-configurable-multi-agent-workflows/plan.md) · [Execution](007-configurable-multi-agent-workflows/execution.md) · [History](007-configurable-multi-agent-workflows/history.md) |
| `008` | Toolkit Plugin Design System and Visual Audit | `completed` | Static UI source audit, evidence reconciliation, and documentation verification are complete. No Toolkit UI source changed; Desktop-rendered appearance remains unverified. | None for this documentation-only scope. UI adoption and Desktop visual review require a separately scoped follow-up. | [Plan](008-toolkit-design-system/plan.md) · [Execution](008-toolkit-design-system/execution.md) · [History](008-toolkit-design-system/history.md) |
| `009` | Complete Toolkit Design System Adoption | `completed` | Full Toolkit-owned UI adoption and native-control exceptions are documented; 217 tests passed, typecheck/build/source review passed. Desktop visual, contrast, and assistive-technology checks remain unverified. | User may run the Desktop validation matrix; no host installation, publish, or deployment was performed. | [Plan](009-toolkit-design-system-adoption/plan.md) · [Execution](009-toolkit-design-system-adoption/execution.md) · [History](009-toolkit-design-system-adoption/history.md) |
| `010` | Prompt Surfaces and Project Picker Polish | `completed` | Implementation, automated checks, and bundle verification passed; the owner reports all Desktop validation complete. Desktop results are user-reported, not independently observed by the agent. | None within Update 010. Commit, installation, and host reload were not performed by the agent. | [Plan](010-prompt-surfaces-project-picker/plan.md) · [Execution](010-prompt-surfaces-project-picker/execution.md) · [History](010-prompt-surfaces-project-picker/history.md) |
| `011` | Provider Usage Modal and Composer Pill Corrections | `in_progress` | Corrective tab-alignment CSS is implemented and local checks pass; fresh Desktop visual confirmation remains open. | Owner checks both tabs in the popover and side panel, then reports results so Update 011 can close. | [Plan](011-provider-usage-modal-pill/plan.md) · [Execution](011-provider-usage-modal-pill/execution.md) · [History](011-provider-usage-modal-pill/history.md) |
| `012` | Automatic Account Failover on Provider Quota Exhaustion | `completed` | Local Phase B implementation complete and automatically verified; Desktop manual validation remains user-run and was not agent-observed. | None for the local source scope. Optional: owner runs the Desktop validation cases from the delivery. | [Plan](012-provider-account-failover/plan.md) · [Execution](012-provider-account-failover/execution.md) · [History](012-provider-account-failover/history.md) |
| `013` | OpenCode Storage Monitor and Cleanup | `completed` | Phase 5 complete in local source: compact settings, cleanup and backup dialogs, fresh manual checks. Automated checks passed; Desktop and real operations unverified. | Owner validates the three blocks and two dialogs in Desktop. | [Plan](013-opencode-storage-monitor-cleanup/plan.md) · [Execution](013-opencode-storage-monitor-cleanup/execution.md) · [History](013-opencode-storage-monitor-cleanup/history.md) |
| `014` | Side Panel, Prompt Surfaces, and Provider Panel Polish | `completed` | Local implementation and automated checks passed, including post-closeout storage-label, prompt-filter, and provider-footer fixes; Desktop layout, theme, and interaction validation remain unverified. The default parallel test run timed out in four quota-adapter tests; the isolated file and full one-worker suite passed. | Owner may run the Desktop validation cases for prompt filters, scheduled-cleanup labels, and provider footer anchoring; no install, commit, publish, or push was performed. | [Plan](014-side-panel-prompt-provider-polish/plan.md) · [Execution](014-side-panel-prompt-provider-polish/execution.md) · [History](014-side-panel-prompt-provider-polish/history.md) |
| `015` | Teams Meeting Capture and Daily Project Panel | `in_progress` | Q7 is resolved. The visual follow-up strengthened prompt and capture/panel grouping; saved-prompt initialization now retries after failures and logs sanitized diagnostics for initialization and listing. Automated checks pass, but the reported Desktop failure's root cause and rendered UI remain unverified; live-capture spikes `015-02`–`015-07` are also open. | Owner validates saved-prompt loading/retry and the updated UI in Desktop, then reports any remaining gaps; continue separately gated live-capture work when prerequisites are available. | [Plan](015-teams-meeting-capture/plan.md) · [Execution](015-teams-meeting-capture/execution.md) · [History](015-teams-meeting-capture/history.md) |
| `016` | Native OpenCode GUI Plugin Migration | `in_progress` | Tasks `016-07`–`016-10` and `016-12` have focused regression evidence, including provider-account and prompt-manager locale corrections across all nine native catalogs. Owner resolved provider routing in favor of the owning session server for session-scoped quota reads and account activation; global provider Settings/analytics and storage remain app-local. Task `016-11` remains dependent on the controller contract in the separate Update 015 session. Desktop/Process compatibility and real-data import remain unverified. | Reconcile the Update 015 controller boundary and implement `016-11`; then complete final Task `016-06` checks and record remaining Desktop/data limitations. No installation, reload, real-data import, commit, push, or publish. | [Plan](016-native-gui-plugin-migration/plan.md) · [Execution](016-native-gui-plugin-migration/execution.md) · [History](016-native-gui-plugin-migration/history.md) |

Next available update ID: `017`.

## Creating or closing an update

Copy the three files from [_template/](_template/) into a new directory
named `<id>-<short-description>`. Keep `plan.md`, `execution.md`, and
`history.md` focused on their defined responsibilities. Record the initial
state in the plan and history, then add the update to this registry.

When an update changes state, synchronize the registry, plan metadata, and a
dated history entry. When completing or cancelling an update, preserve its
records and summarize the outcome, evidence, remaining gaps, and any successor
update.
