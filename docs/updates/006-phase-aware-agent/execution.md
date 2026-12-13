# Execution Checklist — 006: Phase-Aware Agent and Model Routing

Plan: [plan.md](plan.md) · History: [history.md](history.md)

| Task | Depends on | Acceptance evidence | Status |
|---|---|---|---|
| `006-01` Confirm product scope | None | Record profile IDs/variants, cross-provider requirements, and manual override behavior; confirm V1 acceptance criteria. | Open |
| `006-02` Verify routing on the target host | `006-01`, approval to proceed | In a disposable session with a mock provider, record the effective model/variant for planning and the first implementation request. Check busy/queued ordering, partial switch failure, and supported permission controls. If natural-language routing fails, verify the explicit-command fallback separately. Record exact commands, exits, and observations. | Not run |
| `006-03` Implement core workflow | `006-02`, approved design | Verify core behavior rows, including stale and duplicate confirmations, non-user input, failed or cancelled switch, provider refusal if applicable, same-session resume, override, opt-out, rollback, and isolation. Demonstrate continuity without a manual model-picker action. | Not started |
| `006-04` Add optional read-only review | `006-03` | Verify profile and write restrictions, inspection of diff and test evidence, missing-evidence reporting, no fixes without authorization, and completion of the main flow when review is skipped. | Not started |
| `006-05` Add cross-session resumption | `006-03`, approved initiative storage and retention | Verify preview and explicit transfer of the approved context only, no inherited authorization, original session unchanged, and no transfer for missing context, refusal, or unapproved provider. | Not started |
| `006-06` Add opt-in classifier | `006-03`, approved evaluation thresholds | Verify disabled/no calls, one call at most per eligible turn, validated proposal or abstention, safe timeout/error/uncertainty handling, and provider consent. Compare against the baseline with synthetic cases; report errors, latency, and cost estimates. | Not started |
| `006-07` Verify expanded V1 | `006-03`–`006-06` | Run focused tests, `npm test`, `npm run typecheck`, and `npm run build:gui` if the GUI changes. Record target-host evidence, review documentation and final diff, and confirm the three additions do not disrupt the core workflow. | Not started |

## Final checkpoint

- [ ] Approved acceptance criteria have evidence.
- [ ] Registry, plan, execution, and history agree.
- [ ] Remaining limitations and unperformed rollout steps are recorded.

No source implementation, runtime verification, or live provider calls in the planning round.
