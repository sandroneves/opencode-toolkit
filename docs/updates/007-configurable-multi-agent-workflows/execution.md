# Execution Checklist — 007: Configurable Multi-Agent Workflows

Plan: [plan.md](plan.md) · History: [history.md](history.md)

## Phase 1: Scope and native baseline

### Task `007-01`: Confirm the product scope and a gap worth filling

- [ ] Record the owner's authoring, sharing, execution, supervision, and data-retention choices.
- [ ] Identify a concrete scenario not met by native configuration alone; document what is reused and what the Toolkit would add.

Evidence: initial documentation review in [plan.md](plan.md). Product decisions and native-only scenario comparison remain open.

## Phase 2: Compatibility and delivery

| Task | Depends on | Acceptance and verification | Evidence |
|---|---|---|---|
| `007-02` — Prove the host adapter | `007-01` and approval for the spike | In an isolated host with a mocked provider, prove targeting, result correlation, and native permission checks; record exact versions, commands, and limits. | Not run. |
| `007-03` — Register and validate definitions | `007-02` and implementation approval | Focused fixtures cover shared domain membership, unresolved references, forbidden handoffs, and invalid field mappings. | Not run. |
| `007-04` — Execute an approved flow | `007-03` | Mocked integration covers exact field projection, invalid results, blocked permissions, and no downstream dispatch on failure. | Not run. |
| `007-05` — Verify and close | `007-04` | Verify the approved scope on the target host, run relevant repo regression checks, review the diff, and document rollback. | Not run. |

## Final checkpoint

- [ ] Approved acceptance criteria have evidence.
- [ ] Records and owning documentation are synchronized.
- [ ] Target-host limitations, rollback and rollout boundaries are recorded.

No runtime, installation, migration, or cutover checks were run during registration.
