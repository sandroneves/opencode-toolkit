# Execution Checklist — <ID>: <Title>

Plan: [plan.md](plan.md) · History: [history.md](history.md)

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

- [ ] <Test/check and behavior covered>

**Results / evidence:**

- <Exact command, outcome, exit status, report or manual evidence; write
  `Not run` when relevant.>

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
