# Update Plan — <ID>: <Title>

## Update status

- **ID:** `<ID>`
- **Status:** `pending`
- **Created:** `<YYYY-MM-DD>`
- **Last updated:** `<YYYY-MM-DD>`
- **Situation:** <Current phase or blocker>
- **Next action:** <Concrete next step>
- **Dedicated session title:** `Atualização <ID> - <Short subject> - Pendente`
  (use the [label for the current status](../README.md#dedicated-session-title))
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** <Links or `None`>

**Status rule:** Keep the update `pending` throughout planning, including
discovery, feasibility analysis, drafting, review, and plan approval.
Use **Situation** to describe the current planning activity. Move to
`in_progress` only when authorized execution work actually begins, not when
the plan is created or approved. Synchronize the registry, plan, and history
when the status changes.

Follow the [implementation gate](../README.md#planning-and-implementation-gate):
finish the conceptual plan before completing the technical plan and the linked
checklist. Keep implementation blocked until those records are complete for
the approved scope and the owner explicitly authorizes implementation.

## 1. Request, proposal, and scope

### Request and context

<Capture the user's goal and relevant context. Preserve open questions and
distinguish the request from assumptions.>

### Objective

<State the intended outcome.>

### Scope

- Included:
- Excluded:

## 2. Procedure, conditions, and authorization

- Required approvals:
- Implementation gate: <Conceptual plan, technical plan, checklist, unresolved
  blockers, and reference to authorization in `history.md`; use `Not ready`
  until all prerequisites are met.>
- Operations explicitly covered by the request:
- Operations requiring separate approval:
- Preconditions, environments, and rollback constraints:

<Separate conceptual discussion, repository analysis, local implementation,
manual verification, data migration, installation, and cutover. Do not infer
authorization for consequential operations from access or credentials.>

## 3. Analysis and decisions

### Current state and affected contracts

<Relevant modules, interfaces, tests, package behavior, data, and existing
documentation.>

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| | | |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| | | |

### Open questions

- <Question, owner, and what work it blocks>

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| | | |

<Order work by dependencies. Justify phases or checks that do not apply. Do
not use a percentage unless its denominator and calculation are defined.>

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| | | |

<Fill this after inspecting the current repository state. Keep detailed task
status and verification results in `execution.md`. Map each planned change to
its checklist task(s); record dependencies, compatibility, and planned
verification before implementation.>

## 6. Completion boundary

- Required criteria:
- Required verification: <Automated checks and user-run manual validation cases,
  listed separately in `execution.md`>
- Documentation to update:
- Rollback or cutover boundary:
- Conditions for `completed`:

<If the owner stops the update before all technical criteria are met, use
`cancelled`, record the decision in `history.md`, and retain the outstanding
gaps here and in `execution.md`.>
