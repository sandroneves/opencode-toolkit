# Execution Checklist — <ID>: <Title>

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Complete this checklist alongside the technical plan before implementation.
Cover every approved deliverable with stable task IDs, dependencies,
acceptance criteria, and planned checks. Record actual evidence only during
authorized execution. See the [implementation gate](../README.md#planning-and-implementation-gate).

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Use `N/A` only with a brief reason. Record exact commands,
outcomes, and exit status; distinguish automated checks from manual,
installation, migration, and cutover verification.

## Phase <N>: <Name>

### Task <ID>: <Title>

**Description:** <Concrete task and expected result.>

**Dependencies:** <Task IDs or `None`>

**Files or interfaces:** <Likely paths/contracts, or `None`>

**Acceptance criteria:**

- [ ] <Observable criterion>

**Verification:**

- [ ] Automated: <Command or check and behavior covered>

**User validation cases (manual):**

- [ ] Setup: <Required app state or environment>
  Steps: <Actions the user should perform>
  Expected: <Observable result>
- [ ] <Use `N/A` with a reason when no user-run case applies>

**Results / evidence:**

- <Exact automated command/check, outcome, and exit status; write `Not run`
  when relevant.>
- <Manual case ID and user-reported or agent-observed result. Identify who
  performed it; do not present unrun cases as completed.>

## Phase checkpoint: <Name>

- [ ] <Phase-level completion criterion>

**Evidence and remaining work:**

- <What is proven, what is not, and the next action>

## Final checkpoint

- [ ] All required acceptance criteria have evidence.
- [ ] Relevant documentation and update records are synchronized.
- [ ] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- <Exact checks and outcomes>
