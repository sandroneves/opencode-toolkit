# Execution Checklist — 007: Configurable Multi-Agent Workflows

Plan: [plan.md](plan.md) · History: [history.md](history.md)

## Phase 1: Scope and native baseline

### Task `007-01`: Specify the approved scenario and native-only comparison

- [x] Record approval of the V1 recommendations: project-versioned authoring, non-executing preview, dispatch/time limits, stop without retry, minimal history, and the synthetic comparison.
- [ ] Specify the synthetic `research` and `support` workflows that reference the same native reviewer and pass different fields. Write the steps to compare native configuration or Code Mode with a declarative definition, including what would make the native-only solution sufficient.
- [ ] Specify the disposable test setup and obtain separate authorization before running the spike.

Evidence: the user's approval, official V2 documentation, published OpenAPI, and pinned Code Mode source are recorded in [plan.md](plan.md). No native-only run or implementation has occurred.

## Phase 2: Compatibility and delivery

| Task | Depends on | Acceptance and verification | Evidence |
|---|---|---|---|
| `007-02` — Compare native execution and establish feasibility | `007-01` and approval for the spike | Use an isolated host with a mocked provider. Demonstrate the native baseline, targeting, result correlation and native permissions. Verify which timeout/cancellation and schema signals are available. Record exact versions, commands, and limits. If the native approach meets the need, do not start `007-03`. | Not run. |
| `007-03` — Register, validate and preview definitions | `007-02`, justified Toolkit scope, and implementation approval | Focused fixtures cover two domains and one reviewer, exact field previews with zero dispatches, independent rejection of bad references/edges/inputs/mappings, and stale preview after a definition change. | Not run. |
| `007-04` — Execute with limits and record minimal history | `007-03` | With mocked agent dispatch and time, check exact field projection in both flows; a one-dispatch cap, 100 ms deadline with late result, invalid output and blocked permission all prevent step two. Assert zero automatic retries, stable failure reasons, and metadata-only history and logs; use sentinel values to detect payload leakage. | Not run. |
| `007-05` — Verify and close | `007-04` for the Toolkit path; `007-02` for a native-only disposition | If building the feature, run relevant target-host and repo checks, review the diff, and document the worked example, retention, limits, and rollback. Otherwise document the working native pattern and reconcile the registry and status without claiming implementation. | Not run. |

## Final checkpoint

- [ ] Approved acceptance criteria have evidence.
- [ ] Records and owning documentation are synchronized.
- [ ] Target-host limitations, rollback and rollout boundaries are recorded.

No runtime, installation, migration, or cutover checks were run during registration.
