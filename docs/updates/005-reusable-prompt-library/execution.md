# Execution Checklist — 005: Reusable Prompt Library and Invocation

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Use `N/A` only with a brief reason. Record exact commands,
outcomes, and exit status; distinguish automated checks from manual,
installation, migration, and cutover verification.

## Phase 0: Desktop compatibility gate

### Task 005-00: Prove the invocation surfaces and profile isolation

**Dependencies:** None. Begin only on explicit request to implement. This
task blocks `005-01` and all subsequent implementation tasks.

**Scope:** Use a throwaway Desktop prototype targeting `2.5.1`, one synthetic
in-memory template, and an isolated profile. Do not implement persistent storage
or change the active installation/configuration. Verify `OPENCODE_DESKTOP_TEST_ROOT`
actually redirects the test process's user data before any prompt files are created.
If isolation or a required user path cannot be verified, retain the evidence,
stop, and ask before changing scope.

**Acceptance criteria and evidence:**

- [ ] `G01` — Record pill→form→insert, slash-menu→picker→insert, and side-panel→insert
  with matching draft results, no message or send API call, and one keyboard-only
  selection/cancellation check. Try the separate command palette and record
  whether it preserves the pre-command draft; do not advertise it if unproven.
- [ ] `G02` — Record inline slash selection and direct Enter as separate gestures
  with an existing text draft and an attachment. Use interception or a stub for
  the unsupported raw-Enter test so nothing is sent to a provider. Add a
  synthetic workspace `/prompt` collision and prove that selecting the labeled
  Toolkit item opens its picker, or verify the `/toolkit-prompts` fallback.
  Record before/after drafts for cancel, A→B, A→B→A, shell mode and subagent view.
  From Home, prove Settings can open library management without a session.
- [ ] `G03` — Record the pinned GUI/host versions, isolation method, and evidence
  that the proposed `userData/opencode-toolkit/prompts` is inside the disposable
  profile. Use a sanitized path in the report; do not include real data.

**Results / evidence:**

- Not run — plan revision only. The v2.5.1 source and installed SDK declarations
  were reviewed; no Desktop compatibility or runtime outcome has been proven.

## Phase 1: Markdown store and template rules

### Task 005-01: Implement the isolated prompt file store and template core

**Description:** Create a per-user Toolkit-managed Markdown library, front-matter
codec, validation, placeholder extraction and literal substitution. Serialize
library mutations and protect against stale edits and deletes.

**Dependencies:** `005-00`

**Files or interfaces:** `src/reusable-prompts/core.ts`,
`src/reusable-prompts/main.ts`, `src/reusable-prompts/contract.ts`,
`tests/reusable-prompts-core.test.ts`, `tests/reusable-prompts-storage.test.ts`

**Acceptance criteria:**

- [ ] `S01` — File round trip, restart/reopen, UTF-8 Markdown and stable identity on rename.
- [ ] `S02` — Validation of empty fields, normalized duplicate titles and concurrent duplicate creation.
- [ ] `S03` — Per-file partial failure and managed-root confinement, including symlinks/junctions where supported by the test environment.
- [ ] `S04` — Failed replacement retains original bytes; concurrent stale edit and delete both reject without changing the newer file.
- [ ] `S05` — Repeated, escaped, invalid and case-sensitive markers; multiline and marker-like values.
- [ ] `S06` — No template bodies or values in logs, including on failure; invoking leaves file bytes unchanged and creates no value record.

**Verification:**

- [ ] `npm test -- tests/reusable-prompts-core.test.ts tests/reusable-prompts-storage.test.ts`
- [ ] Use temporary directories and mocked filesystem failures; do not read or
  write the real user-data directory.

**Results / evidence:**

- Not run — planning only.

## Phase 2: Library management

### Task 005-02: Build the right-side prompt library panel

**Description:** Share the library editor between the right-side panel and
Settings. Add title search, a single tag filter, editor variable hints, and
loading, empty, no-results, failure, and confirmation behavior.

**Dependencies:** `005-01`

**Files or interfaces:** `src/reusable-prompts/ui/`,
`src/reusable-prompts/contract.ts`, `src/gui.tsx`,
`tests/reusable-prompts-ui.test.ts`

**Acceptance criteria:**

- [ ] `M01` — Exercise management from the side panel and from Settings with no routed chat.
- [ ] `M02` — Verify sort, case-insensitive title search, intersection with one tag, clear/reset, and distinct loading, empty, no-results, and failure states.
- [ ] `M03` — Assert unique variables appear in first-occurrence order and that input survives a failed save.
- [ ] `M04` — Test cancel and confirm for deletion using the host confirmation flow.

**Verification:**

- [ ] `npm test -- tests/reusable-prompts-ui.test.ts`
- [ ] Assert UI behavior through the existing GUI test conventions, with
  mocked IPC and temporary files.

**Results / evidence:**

- Not run — planning only.

## Phase 3: Invocation surfaces

### Task 005-03: Add the pill, `/prompt` command, and shared variable flow

**Description:** Register the compact pill, Toolkit slash-menu command, and
panel Use action. Share variable completion and insertion without sending.
Keep form lifetime independent of the pill menu and bind each invocation to
its originating routing visit.

**Dependencies:** `005-01`, `005-02`

**Files or interfaces:** `src/reusable-prompts/ui/`,
`src/gui.tsx`, `tests/reusable-prompts-invocation.test.ts`

**Acceptance criteria:**

- [ ] `I01` — Verify pill list, pill closing before the form completes, and
  selection from the panel.
- [ ] `I02` — Verify selection by Toolkit entry, picker filtering, and collision
  behavior established in `005-00`; do not conflate raw Enter with selection.
- [ ] `I03` — Verify one text field per name, whitespace-only validation,
  multiline input, and direct insertion when there are no variables.
- [ ] `I04` — Verify Escape/Cancel, no composer writes, and focus behavior.
- [ ] `I05` — Check insertion without replacement, attachment preservation,
  slash post-host draft behavior, and zero send calls on all supported paths.
- [ ] `I06` — Simulate routing changes with a single composer object that follows
  the active session. Check A→B, A→B→A, and unsupported composer contexts. No
  draft is modified and no send is attempted.

**Verification:**

- [ ] `npm test -- tests/reusable-prompts-invocation.test.ts`
- [ ] Mock composer insertion and assert no session-send API is called for
  any invocation surface.

**Results / evidence:**

- Not run — planning only.

## Phase 4: Integration and release evidence

### Task 005-04: Localize, document, and verify the feature

**Description:** Add complete localized copy, a durable feature spec, focused
and full automated checks, and manual synthetic Desktop verification.

**Dependencies:** `005-01`, `005-02`, `005-03`

**Files or interfaces:** `src/i18n.ts`, `spec/SPEC-reusable-prompts.md`,
`spec/capability-map.md`, relevant tests and update records

**Acceptance criteria:**

- [ ] `V01` — Verify locale coverage, durable spec, capability map, and user guide.
- [ ] `V02` — Run focused checks, the full test suite, typecheck and GUI build
  on the settled implementation. Repeat the isolated Desktop gate against
  the final build, including a long scrollable list, create/edit/delete,
  restart, concurrent windows with a stale edit, all supported invocation
  paths, session switching, and no send. Verify the quota pill and the
  scheduler UI still load without touching scheduled data.

**Verification:**

- [ ] `npm test`
- [ ] `npm run typecheck`
- [ ] `npm run build:gui`
- [ ] Manual Desktop verification checklist recorded in this task.

**Results / evidence:**

- Not run — planning only.

## Phase checkpoint: Local library and invocation

- [ ] `005-00` has evidence for each required host behavior and profile isolation.
- [ ] Tasks `005-01` through `005-03` are complete and their focused tests pass.
- [ ] The library is isolated from the scheduled-prompts store and writes only
  inside its Toolkit-managed user directory.
- [ ] Each invocation surface inserts into the current composer without
  dispatching a prompt.

**Evidence and remaining work:**

- Not run — implementation has not started.

## Final checkpoint

- [ ] All required acceptance criteria have evidence.
- [ ] Relevant documentation and update records are synchronized.
- [ ] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- Not run — implementation has not started.
