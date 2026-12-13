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

**Next ID:** `008`

## Status values

Use only:

- `pending` — recorded but not yet actively analyzed or implemented.
- `in_progress` — analysis or implementation is active.
- `completed` — all stated completion criteria are met and supported by
  evidence.
- `cancelled` — the owner stopped or closed work before its completion criteria
  were met; retain its records and document the decision and remaining gaps.

Use the situation and next-action fields to describe phases and blockers;
do not add ad-hoc status values such as `blocked` or `testing`.

## Updates

| ID | Title | Status | Situation | Next action | Records |
|---|---|---|---|---|---|
| `001` | OpenCode Toolkit Plugin Consolidation | `in_progress` | Multiple execution criteria and the final checkpoint remain open. | Resume at the first remaining unchecked acceptance item in Task 4. | [Plan](001-opencode-toolkit-consolidation/plan.md) · [Execution](001-opencode-toolkit-consolidation/execution.md) · [History](001-opencode-toolkit-consolidation/history.md) |
| `002` | Integrated Usage and Scheduled Prompts UX Fixes | `in_progress` | The pill summarizes selected active accounts across providers without account identities or OpenRouter's “Crédito” label; 49 focused and 133 full-suite tests pass, as do typecheck, GUI build, and scoped diff review. The installed GUI API cannot extend the exact Home quick-action list; the command-palette alternative awaits the user's choice. Earlier analytics verification still needs a separately authorized host reload. | Ask whether to add the featured/suggested command-palette alternative and request separate authorization before reloading the host to manually verify detailed usage. | [Plan](002-integrated-usage-scheduled-prompts-ux-fixes/plan.md) · [Execution](002-integrated-usage-scheduled-prompts-ux-fixes/execution.md) · [History](002-integrated-usage-scheduled-prompts-ux-fixes/history.md) |
| `003` | Scheduled Prompt Save and GitHub Reinstall | `in_progress` | GitHub install verified at `82baea8`; storage and idle-only fixes are local. | Verify saving and retention in Desktop after publication. | [Plan](003-scheduled-prompt-save/plan.md) · [Execution](003-scheduled-prompt-save/execution.md) · [History](003-scheduled-prompt-save/history.md) |
| `004` | User-Facing Documentation Restructure | `completed` | README and three focused guides are complete; local links, anchors, assets, script names, whitespace, and tracked documentation diff checks passed. GitHub remains unchanged. | No further local work. Publishing is outside this update and was not performed. | [Plan](004-user-facing-documentation/plan.md) · [Execution](004-user-facing-documentation/execution.md) · [History](004-user-facing-documentation/history.md) |
| `005` | Reusable Prompt Library and Invocation | `pending` | Revised plan approved; Desktop compatibility is not yet proven. | Begin Task `005-00` when implementation is requested. | [Plan](005-reusable-prompt-library/plan.md) · [Execution](005-reusable-prompt-library/execution.md) · [History](005-reusable-prompt-library/history.md) |
| `006` | Phase-Aware Agent and Model Routing | `pending` | Expanded V1 scope recorded; implementation has not started. | Confirm the remaining profile and transition decisions before the runtime spike. | [Plan](006-phase-aware-agent/plan.md) · [Execution](006-phase-aware-agent/execution.md) · [History](006-phase-aware-agent/history.md) |
| `007` | Configurable Multi-Agent Workflows | `in_progress` | Initial assessment recorded; V1 product decisions and runtime feasibility remain open. | Confirm the V1 authoring surface, sharing scope, and execution policy before specifying the runtime spike. | [Plan](007-configurable-multi-agent-workflows/plan.md) · [Execution](007-configurable-multi-agent-workflows/execution.md) · [History](007-configurable-multi-agent-workflows/history.md) |

## Creating or closing an update

Copy the three files from [_template/](_template/) into a new directory
named `<id>-<short-description>`. Keep `plan.md`, `execution.md`, and
`history.md` focused on their defined responsibilities. Record the initial
state in the plan and history, then add the update to this registry.

When an update changes state, synchronize the registry, plan metadata, and a
dated history entry. When completing or cancelling an update, preserve its
records and summarize the outcome, evidence, remaining gaps, and any successor
update.
