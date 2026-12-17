# Execution Checklist — 015: Teams Meeting Capture and Daily Project Panel

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Complete this checklist alongside the technical plan before implementation.
Cover every approved deliverable with stable task IDs, dependencies,
acceptance criteria, and planned checks. Record actual evidence only during
authorized execution. See the [implementation gate](../README.md#planning-and-implementation-gate).

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Use `N/A` only with a brief reason. Record exact commands,
outcomes, and exit status; distinguish automated checks from manual,
installation, migration, and cutover verification.

## Phase 0: Records and feasibility spikes

### Task 015-01: Update records and session naming

**Description:** Reserve ID `015`, create this folder from `_template/`,
draft the conceptual+technical plan from the owner's validation discussion
and the read-only recon, register the update, and rename this dedicated
session.

**Dependencies:** None

**Files or interfaces:** `docs/updates/015-teams-meeting-capture/`,
`docs/updates/README.md`

**Acceptance criteria:**

- [x] Plan covers the owner's corrected requirements (Teams-screen speaker
  ID, auto-start from Teams UI, screen prints as core, daily register +
  project panel, per-project history) with scope, decisions, risks, and
  authorization boundaries.
- [x] Registry shows `015` pending; next ID `016`.
- [x] Dedicated session renamed to
  `Atualização 015 - Captura Teams e Painel Diário - Pendente` (rename
  returned that exact title).

**Verification:**

- [x] Automated: folder/registry read-back; placeholder scan clean.

**User validation cases (manual):**

- [x] N/A — documentation-only; owner reviews the plan in this chat.

**Results / evidence:**

- Created 2026-12-16 from the validation discussion in this session
  (records only; no product code changed). Plan approval and spike
  authorization outstanding.

### Task 015-02: Spike S1 — Teams UIA lifecycle dump (cold)

**Description:** On the owner's machine, with no assistive tool pre-opened,
dump the new-Teams UIA tree per phase — lobby/pre-join → joined (gallery) →
captions on → owner shares window → owner shares screen → stop sharing →
leave → second meeting 1 min later — recording window class/title/HWND,
and presence/values of `hangup-button`, `call-duration-custom`,
`microphone-button`, `screensharing-control-button`, participant tiles
(look for a speaking marker such as `vdi-frame-occlusion` in ClassName),
caption TextControl lines with speaker names (pt-BR), and roster rows.
Repeat covered-by-another-app and minimized. Throwaway script outside the
repo; no product code.

**Dependencies:** `015-01`, owner authorization for spikes, informed test-call participants

**Files or interfaces:** None (experiment only); findings recorded here and in `history.md`

**Acceptance criteria:**

- [ ] Marker set identified that is present for the whole joined call and
  absent in lobby/pre-join, stable across covered/minimized/back-to-back.
- [ ] Captions path verdict: speaker+text lines readable via UIA, or
  refuted with evidence.
- [ ] Tile-speaking verdict: speaking marker present with latency noted,
  or refuted with evidence.
- [ ] Sharing-transition signal identified (control state flip and/or
  window change) sufficient to trigger the presenter confirm prompt.

**Verification:**

- [ ] Automated: dump script output saved per phase (redacted to marker
  names/values; no client data).
- [ ] N/A — no product tests in a spike.

**User validation cases (manual):**

- [ ] Setup: new Teams signed in; test call with ≥2 other participants.
  Steps: run the dump through each phase above, including sharing and a
  back-to-back second call.
  Expected: dump captures each phase; markers behave as recorded.

**Results / evidence:**

- Not run.

### Task 015-03: Spike S2 — Speaker-attribution ground truth

**Description:** Scripted 3–4 person test call; compare UIA speaking flag
and/or UIA caption speaker lines against a hand log (who spoke when):
latency, double-highlight/overlap rate, behavior during screen share
(presenter window shows ≤4 participants). Decide the primary attribution
route and its fallback order (D3).

**Dependencies:** `015-02`

**Files or interfaces:** None (experiment only); routing decision recorded here and in `history.md`

**Acceptance criteria:**

- [ ] ≥90% of speech samples correctly attributed by the chosen primary
  route, **or** captions path clean enough to serve as primary; otherwise
  the fallback order is revised in `plan.md` before Phase 1.
- [ ] Share-mode attribution behavior characterized (including who is
  invisible and how that is surfaced).

**Verification:**

- [ ] Automated: attribution comparison counts (correct/total/overlap) recorded.
- [ ] N/A — no product tests in a spike.

**User validation cases (manual):**

- [ ] Setup: test call as in `015-02` with a written hand log.
  Steps: each participant speaks in turn, overlaps once, one shares screen
  while speaking.
  Expected: hand log complete; comparison computable.

**Results / evidence:**

- Not run.

### Task 015-04: Spike S3 — Two-track audio capture on owner devices

**Description:** Prove simultaneous local-mic + system-loopback recording
on the owner's actual devices/headset: candidate routes in order —
Python WASAPI sidecar (`soundcard`/`PyAudioWPatch` class), loopback
DirectShow filter via ffmpeg, virtual cable (last resort). Record 16 kHz
mono per track; note device-switch and Bluetooth behavior; measure file
sizes. No driver installs without separate owner approval.

**Dependencies:** `015-01`, owner authorization for spikes

**Files or interfaces:** None (experiment only); chosen route + device notes recorded here and in `history.md`

**Acceptance criteria:**

- [ ] A route records both tracks simultaneously with intelligible remote
  speech and correct local-user separation, or the degraded mic-only mode
  is declared the V1 expectation for this machine.
- [ ] Per-track format and device-selection needs recorded for `015-11`.

**Verification:**

- [ ] Automated: sample recordings' durations/channels/sizes recorded.
- [ ] N/A — no product tests in a spike.

**User validation cases (manual):**

- [ ] Setup: owner's headset/speakers connected as used for real calls.
  Steps: play speech from the other side while speaking locally; switch
  output device mid-test.
  Expected: both tracks intelligible; problems (if any) reproduced and noted.

**Results / evidence:**

- Not run.

### Task 015-05: Spike S4 — Window-scoped capture route

**Description:** Determine whether plugin GUI-main code can access
Electron `desktopCapturer` window sources (names-only listing first —
thumbnails can poison enumeration), and sample a Teams window at 1 Hz via
canvas across covered/minimized/presenter states. Compare output quality
against ffmpeg `gfxcapture hwnd=` (≥8.1). Record black/empty frames and
CPU cost. `gdigrab` by title is expected-avoid unless evidence says otherwise.

**Dependencies:** `015-01`, owner authorization for spikes

**Files or interfaces:** None (experiment only); chosen route recorded here and in `history.md`

**Acceptance criteria:**

- [ ] Capture route chosen (in-plugin `desktopCapturer` or ffmpeg helper)
  with evidence; presenter-mode target switch demonstrated.
- [ ] No black frames while the Teams window is covered (or the limitation
  is recorded and reflected in `plan.md` D5).

**Verification:**

- [ ] Automated: sampled frame counts/sizes and black-frame count recorded.
- [ ] N/A — no product tests in a spike.

**User validation cases (manual):**

- [ ] Setup: test call with a shared screen; a maximized other app.
  Steps: cover and minimize the Teams window during sampling; present a
  window, then a screen.
  Expected: frames keep flowing (or limitation reproduced); switch prompt
  moment identified for `015-11`.

**Results / evidence:**

- Not run.

### Task 015-06: Spike S5 — Local STT pt-BR + diarization cross-check

**Description:** Transcribe a short owner-provided test recording (own
voice/test call only, no client material in fixtures) with candidate local
engines (faster-whisper and/or whisper.cpp), recording model, device
(GPU/CPU), wall-clock vs. audio duration, and a human spot-check of pt-BR
accuracy. If diarization is kept as fallback, run sherpa-onnx offline
diarization on the same sample and compare cluster segments to the hand log.

**Dependencies:** `015-01`, owner authorization for spikes (includes any model downloads)

**Files or interfaces:** None (experiment only); engine/model choice recorded here and in `history.md`

**Acceptance criteria:**

- [ ] Engine + model chosen with measured speed on this machine and a
  spot-checked pt-BR quality verdict.
- [ ] Diarization fallback kept or dropped with evidence (cluster quality
  vs. hand log).

**Verification:**

- [ ] Automated: command lines, durations, and model names recorded exactly.
- [ ] N/A — no product tests in a spike.

**User validation cases (manual):**

- [ ] Setup: a 5–10 min test recording with known content.
  Steps: read the transcript against the recording.
  Expected: errors characterized (names/terms/speaker turns) for template prompt guidance.

**Results / evidence:**

- Not run.

### Task 015-07: Spike S6 — Settled-keyframe extraction and alignment

**Description:** In a ~10 min test meeting with deliberate app steps
narrated aloud, sample frames at 1 fps, run the planned scene-diff rule
(persisting change vs. last accepted frame, min interval), align accepted
frames to transcript timestamps, and score recall/precision against a
hand-marked step list. Measure real JPEG sizes to replace plan estimates.

**Dependencies:** `015-05`, `015-06`

**Files or interfaces:** None (experiment only); thresholds recorded here and in `history.md`

**Acceptance criteria:**

- [ ] ≥90% of hand-marked steps found, ≤1 false step/min, at the recorded
  thresholds; scrolling-heavy steps characterized.
- [ ] Measured keyframe storage per hour recorded.

**Verification:**

- [ ] Automated: recall/precision counts and MB/h recorded.
- [ ] N/A — no product tests in a spike.

**User validation cases (manual):**

- [ ] Setup: test call where the owner narrates and performs ≥8 app steps.
  Steps: perform steps with narration; hand-mark the step list with times.
  Expected: algorithm output comparable against the list.

**Results / evidence:**

- Not run.

## Phase checkpoint: Spike gate

- [ ] Every unproven capability (`015-02`–`015-07`) has a recorded
  primary route + fallback; `plan.md` decisions D2–D7 updated if evidence
  contradicts them; Q2 (helper distribution) disposition recorded.

**Evidence and remaining work:**

- Not run. Phase 1 cannot start from assumptions the spikes refuted.

## Phase 1: Meeting store and contracts

### Task 015-08: Per-project meeting store

**Description:** Implement `src/meeting-capture/store.ts`: bounded root
`<userData>/opencode-toolkit/meetings/<projectKey>/` with the confined,
atomic, serialized patterns of `src/reusable-prompts/store.ts`; meeting
folder layout and `project.json` context card; daily register files;
retention sweep for audio (configurable days after artifact confirmation,
caps + audit like storage cleanup); unknown-project `inbox` bucket.

**Dependencies:** Phase checkpoint (spike gate)

**Files or interfaces:** `src/meeting-capture/store.ts`, `src/meeting-capture/types.ts`

**Acceptance criteria:**

- [x] Paths are confined to the meetings root (boundary/`realpath` checks
  proven by tests, including symlink-escape attempts).
- [x] Retention deletes only audio past policy and never transcripts/artifacts.
- [x] Atomic writes: interrupted write leaves the prior file intact (test).

**Verification:**

- [x] Automated: `npx vitest run tests/meeting-capture-store.test.ts` passes.
- [x] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: after implementation in Desktop.
  Steps: create a meeting record from a test call; inspect the folder tree.
  Expected: layout matches the plan; context card editable from the panel later (`015-18`).

**Results / evidence:**

- Done 2026-12-17 — `meeting-capture-store` tests pass (confinement, atomicity, idempotent daily, audio-only prune); see Implementation checkpoint. Manual Desktop case not run.

### Task 015-09: IPC contracts and settings model

**Description:** Add `src/meeting-capture/contract.ts` (Effect `Ipc.define`
following `src/scheduled-prompts/contract.ts`): capture state/events,
pause/stop/discard, helper/device health, job progress/cancel, speaker-map
correction, panel queries, and the persisted settings model (helper paths,
devices, retention days, templates, provider-egress acknowledgment) with
schema-validated storage like `scheduledTaskStorage`.

**Dependencies:** `015-08`

**Files or interfaces:** `src/meeting-capture/contract.ts`, `src/meeting-capture/types.ts`

**Acceptance criteria:**

- [x] Contracts cover every renderer↔main operation the UI tasks need; no
  media bytes in any payload.
- [x] Invalid/legacy settings records normalize instead of throwing
  (test), mirroring scheduled-task restore behavior.

**Verification:**

- [x] Automated: `npx vitest run tests/meeting-capture-contract.test.ts` passes.
- [x] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [x] N/A — covered by `015-17`/`015-18` Desktop cases.

**Results / evidence:**

- Done 2026-12-17 — `meeting-capture-contract` tests pass (normalization never throws); `npm run typecheck` exit 0. Manual case N/A as written.

## Phase 1B: Scheduled prompts reference the prompt library

Sequencing precondition for this phase: Update 014's scheduled-model
changes (tags etc.) settled in the tree. Owner decision 2026-12-16:
included in this update (D11, Q6 resolved).

### Task 015-21: Scheduled task model — prompt reference, legacy compatible

**Description:** Change the scheduled task model
(`src/scheduled-prompts/types.ts`): replace embedded `prompt: string` with
a prompt reference (`promptId` + per-task variable values) for new tasks,
while schema normalization keeps legacy embedded-text tasks loading and
executable unchanged (`scheduledTaskStorage` restore pattern). Extend
`RunRecord` with the resolved snapshot fields (`promptId`, `revision`).

**Dependencies:** `015-09`, Update 014 scheduled changes settled

**Files or interfaces:** `src/scheduled-prompts/types.ts`, `src/scheduled-prompts/contract.ts`, `src/scheduled-prompts/main.ts` (storage)

**Acceptance criteria:**

- [x] Legacy embedded-text tasks normalize and remain runnable (unit test
  with pre-change fixture records).
- [x] New reference tasks round-trip through storage with variables intact;
  unknown/garbage records preserved, never scheduled (existing behavior test).

**Verification:**

- [x] Automated: `npx vitest run tests/scheduled-prompts-core.test.ts tests/scheduled-prompts-main.test.ts` passes (extended).
- [x] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: existing scheduled tasks present.
  Steps: reload Desktop after the update.
  Expected: pre-existing tasks still listed and due; no task lost or duplicated.

**Results / evidence:**

- Done 2026-12-17 — scheduled core/main suites pass with legacy embedded fixtures preserved and reference round-trips; see checkpoint.

### Task 015-22: Dispatch resolution, snapshot, and dangling-reference pause

**Description:** At dispatch, resolve the referenced saved prompt (current
text + `revision`) from the reusable-prompt store, substitute per-task
variables, and record the snapshot in the run record. A dangling reference
(deleted/renamed prompt) pauses the task with a reason via the existing
pause machinery, resumable after repair — never a silent skip or empty send.
Idle-only/quota guard order preserved. The same resolver serves meeting
capture (`015-15`).

**Dependencies:** `015-21`

**Files or interfaces:** `src/scheduled-prompts/main.ts`, `src/scheduled-prompts/core.ts`, `src/reusable-prompts/store.ts` (read side)

**Acceptance criteria:**

- [x] Edited library prompt changes the next run's text; run record shows
  the new `revision` (mock-verified test).
- [x] Dangling reference ⇒ paused with reason, no dispatch; after repair,
  resumes without replay (test).
- [x] Quota-pause and idle-only behaviors unchanged for reference tasks (tests).

**Verification:**

- [x] Automated: `npx vitest run tests/scheduled-prompts-main.test.ts` passes (extended).
- [x] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: a scheduled task referencing a saved prompt; a second legacy task.
  Steps: edit the saved prompt; observe the next run; delete the prompt;
  observe state; restore/repoint it.
  Expected: run uses the edited text with snapshot recorded; deleted ⇒
  paused with reason; repaired ⇒ resumes; legacy task unaffected throughout.

**Results / evidence:**

- Done 2026-12-17 — resolver/dangling/quota-order tests pass (`meeting-capture-scheduled-ref`); snapshot recorded per run. Manual Desktop case not run.

### Task 015-23: Scheduled editor — prompt picker and legacy conversion

**Description:** Replace the prompt textarea in the scheduled editor with a
picker over the saved-prompt library (search/tags parity with the library
manager, Update 014 patterns), per-task variable fields for the chosen
prompt's `{{variables}}`, a "convert legacy task to reference" action that
saves the embedded text as a new library prompt and switches the task, and
a visible dangling-reference state with repair in the task list.

**Dependencies:** `015-22`, Update 014 editor changes settled

**Files or interfaces:** `src/scheduled-prompts/ui/editor.tsx`, `src/scheduled-prompts/ui/panel.tsx` (or current equivalents), `src/i18n.ts`

**Acceptance criteria:**

- [x] New tasks can only be saved with a library reference (no free-text
  prompt path); variable fields match the chosen prompt (UI test patterns).
- [x] Convert action creates the library prompt, switches the reference,
  and preserves schedule/destination/tags (test).
- [x] Dangling-reference tasks are visibly flagged with a repair action.

**Verification:**

- [x] Automated: `npx vitest run tests/scheduled-prompts-ui.test.ts` passes (extended).
- [x] Automated: `npm run build:gui` passes.

**User validation cases (manual):**

- [ ] Setup: Desktop with a legacy embedded-text task.
  Steps: create a new scheduled task via the picker; convert the legacy
  task; delete its prompt and reopen the list.
  Expected: picker flow works; conversion preserves the schedule; dangling
  state offers repair.

**Results / evidence:**

- Automated tests passed 2026-12-17 (picker, variables, conversion, dangling repair); `build:gui` exit 0. User-reported Desktop validation on 2026-12-17 found the saved-prompt dropdown empty with "Não foi possível carregar os prompts salvos."; full manual case failed and is tracked as `015-25`.

### Task 015-24: Rename library surfaces to Prompts salvos / Saved prompts

**Description:** Unify remaining user-facing "reusable prompt" wording to
Saved prompts / Prompts salvos in all locales (panel title, command
description, empty states, settings references — menu label already renamed
at `src/i18n.ts:6,34`). Internal keys (`reusable.*`), module paths, and the
`.md` storage format do not change. Update README/docs wording touched by
the rename.

**Dependencies:** `015-23`

**Files or interfaces:** `src/i18n.ts`, `tests/i18n.test.ts`, `README.md`, `docs/reusable-prompts.md` (if present)

**Acceptance criteria:**

- [x] No user-facing string in any locale says "reusable/reutilizável" for
  this feature (test asserts the new labels; scan clean).
- [x] Existing saved prompts, IDs, and references unaffected (tests from
  `015-21`–`015-23` still pass).

**Verification:**

- [x] Automated: `npx vitest run tests/i18n.test.ts` passes.
- [x] Automated: `npm run build:gui` passes.

**User validation cases (manual):**

- [ ] Setup: Desktop in pt-BR and in English.
  Steps: open the panel tab, settings section, `/prompt` menu, composer pill.
  Expected: name reads Prompts salvos / Saved prompts everywhere; prompts intact.

**Results / evidence:**

- Done 2026-12-17 — i18n suite passes with saved-prompt wording in all locales. Manual case not run.

### Task 015-25: Fix Scheduled Prompts saved-prompt picker load failure

**Description:** Owner-reported Desktop validation finding (2026-12-17):
when opening the saved-prompt dropdown in the Scheduled Prompts editor, the
list is empty and the UI displays **"Não foi possível carregar os prompts
salvos."** Record the reproduction, inspect the renderer↔main list contract
and actual library store response, fix the load path/error state, and add a
regression test. The owner authorized this corrective pass on 2026-12-17.
Q7 gates only how a failed load is communicated; it does not block
investigating or fixing the list-loading path.

**Dependencies:** `015-21`–`015-23`; Q7 resolved 2026-12-17

**Files or interfaces:** `src/scheduled-prompts/ui/{editor,panel}.tsx`, `src/scheduled-prompts/{contract,main}.ts`, reusable-prompt listing/store seam, focused tests

**Acceptance criteria:**

- [x] Opening the picker loads the saved prompts from the library and displays them as selectable options.
- [x] A genuinely empty library is distinguishable from a failed library load; the rejected inline error text is absent, and the failure/recovery treatment follows the owner-approved Q7 disposition.
- [x] A failed load shows a discrete toast and a retry action while the picker remains unavailable; retry can recover to the loaded or empty state.
- [x] A selected saved prompt and its variable fields persist when the scheduled task is saved and reopened (editor initialization/submission and scheduled-reference contract covered by focused tests).
- [x] Automated regression test covers the previously failing load/list contract.

**Verification:**

- [x] Automated: focused scheduled-prompt UI/main tests pass, including the regression test.
- [x] Automated: `npm run typecheck` passes.
- [x] Automated: `npm test` and `npm run build:gui` pass at the settled corrective state.

**User validation cases (manual):**

- [ ] Setup: OpenCode Desktop with the corrective build and at least one saved prompt in Prompts salvos.
  Steps: create/edit a scheduled prompt, open the saved-prompt dropdown, select a prompt, save, reopen the task.
  Expected: the list loads without the error message, the chosen prompt is selectable, and the reference remains selected after reopening.

**Results / evidence:**

- User-reported 2026-12-17: reproduced in Desktop; dropdown shows no entries and displays "Não foi possível carregar os prompts salvos." Screenshot supplied in chat.
- Source investigation: renderer/main RPC signatures agree. The main service's former “missing library → `[]`” ambiguity is corrected, but this does not establish the cause of the reported Desktop exception; that root cause remains unknown.
- Automated TDD 2026-12-17: `npm test -- tests/meeting-capture-scheduled-ref.test.ts` — exit 0, 14 tests; `npm test -- tests/scheduled-prompts-ui.test.ts` — exit 0, 32 tests. Regression tests were first run RED by the implementation lane. Settled project checks are recorded in the final checkpoint below. Desktop reproduction/recovery remains owner-run and unverified.
- Code-side follow-up 2026-12-17: the scheduled main process now initializes the reusable prompt store on first use, coalesces concurrent initialization, retries after a failed initialization, and logs only a sanitized error code/type for initialization and list failures before preserving the rejection for the approved toast/retry UI. Regression coverage exercises retry/coalescing, sanitized logging, and a real `PromptStore` in temporary `userData` through the scheduled service. This improves retry and diagnosis but does not prove the cause of the original Desktop failure.

### Task 015-26: Correct Scheduled Prompts modal copy, scrolling, and field layout

**Description:** Owner-reported Desktop findings (2026-12-17; screenshots
supplied in chat) for the Scheduled Prompts create/edit modal. Change the
launcher/create action button label from **"Criar prompt"** to
**"Agendar prompt"**. In the form block, keep a heading and make it
mode-specific: **"Agendar prompt"** when creating and
**"Editar agendamento do prompt"** when editing. Remove only the subtitle
"Escolha o que enviar, quando executar e qual conversa usar." Make the
modal content vertically scrollable within the available viewport so lower
fields and actions cannot be clipped; place title and tags on one row at
approximately 70%/30%, with the tag-entry hint inside the field rather than
as separate help text; repair the overlapping/double-looking search controls
and excess whitespace; put conversation search left and its conversation
picker right, and saved-prompt search left and its prompt picker right;
remove the extra dropdown/filter below the saved-prompt search; remove the
rejected inline saved-prompt load-error text per task `015-25` / Q7; place
schedule type left and interval right; place response destination and
busy-session policy side by side. Apply the same compact paired-field
pattern to comparable controls in this modal where it improves use without
clipping labels or controls. All rows must stack cleanly at narrow widths.
Owner clarification (2026-12-17): the heading is **not** removed; in
create mode it becomes "Agendar prompt", and in edit mode it uses an
edit-specific title. Only the subtitle is removed.

**Dependencies:** `015-25` for the picker/error-state behavior; Q7 resolved 2026-12-17

**Files or interfaces:** `src/scheduled-prompts/ui/editor.tsx`, `src/scheduled-prompts/ui/panel.tsx`, `src/scheduled-prompts/ui/scheduled-prompts.css`, `src/ui/prompt-surfaces.css`, `src/i18n.ts`, focused UI tests

**Acceptance criteria:**

- [x] Launcher/create action button reads "Agendar prompt" in the supported locales.
- [x] Form heading reads "Agendar prompt" in create mode and "Editar agendamento do prompt" in edit mode.
- [x] Modal is bounded to the viewport and vertically scrolls; lower fields and save/cancel actions remain reachable.
- [x] The redundant subtitle is absent; the mode-specific form heading remains visible.
- [x] Title and tags share a responsive row at roughly 70%/30%; tag hint appears inside the tag field and not as a separate line below.
- [x] Conversation search/picker and saved-prompt search/picker each form a clear left-search/right-picker row with no overlap, accidental duplicate controls, or large unused gap.
- [x] The extra dropdown/filter below saved-prompt search is removed.
- [x] Schedule type/interval and response destination/busy policy each share a responsive row.
- [x] The saved-prompt load-error inline text is absent; empty and failed states follow the owner-approved Q7 behavior without misrepresenting a failed load as an empty library.
- [x] Narrow modal widths remain usable: paired fields stack, labels remain associated, and no horizontal overflow occurs (source assertions; Desktop rendering still unverified).
- [x] Regression tests cover the corrected markup/state, and the existing scheduled-prompts UI tests remain passing.

**Verification:**

- [x] Automated: focused scheduled-prompts UI tests pass, including layout/source assertions for the modal changes.
- [x] Automated: `npm run typecheck`, `npm test`, and `npm run build:gui` pass at the settled corrective state.

**User validation cases (manual):**

- [ ] Setup: OpenCode Desktop with the corrective build; have at least one conversation and saved prompt available.
  Steps: open the create modal; scroll from top to bottom; inspect title/tags, both search-picker rows, schedule row, response/busy row; resize the panel narrower; save and reopen.
  Expected: all content and actions are reachable; create/edit headings and paired layout are correct; fields do not overlap; narrow layout stacks; no extra filter dropdown or inline saved-prompt error text appears.

**Results / evidence:**

- User-reported 2026-12-17: issues observed in supplied screenshots. Owner clarified that the heading stays and becomes mode-specific ("Agendar prompt" for create; "Editar agendamento do prompt" for edit); only the subtitle is removed.
- Localization TDD 2026-12-17: `npm test -- tests/i18n.test.ts` first failed (exit 1; 2 assertions exposed the missing retry key and old create wording), then passed after the translation update (exit 0; 32 tests passed).
- Completed 2026-12-17: tag hint now uses the input placeholder; no extra tag-filter control remains in the saved-prompt row. `npm test -- tests/scheduled-prompts-ui.test.ts` passed after this review correction (exit 0; 32 tests).
- Visual follow-up 2026-12-17: chat and saved-prompt selectors are now semantic, bordered fieldset groups with localized legends; focused responsive/layout regressions pass. See the visual corrective follow-up checkpoint below. Desktop render remains unverified.

### Task 015-27: Align tag filters to the right edge in both prompt surfaces

**Description:** Owner-reported Desktop finding (2026-12-17; screenshot
supplied in chat): the **"Todas as etiquetas"** dropdown/filter remains
inset from the right edge, leaving visible unused space. Correct the filter
alignment in both **Prompts salvos** and **Prompts agendados** surfaces so
the control's right edge sits flush with the right edge of the content
container (preserving the normal container inset), while the search field
uses the remaining space on the left. Keep the layout responsive and avoid
overflow at narrow widths.

**Dependencies:** `015-26` (shared modal filter/layout styles)

**Files or interfaces:** `src/reusable-prompts/ui/manager.tsx`, `src/reusable-prompts/ui/reusable-prompts.css`, `src/scheduled-prompts/ui/panel.tsx`, `src/scheduled-prompts/ui/scheduled-prompts.css`, shared prompt-filter layout/CSS, focused UI tests

**Acceptance criteria:**

- [x] In Prompts salvos, the right edge of the "Todas as etiquetas" filter aligns with the content container's right edge; no extra trailing gap remains (shared CSS/source test).
- [x] In Prompts agendados, the same right-edge alignment is achieved (shared CSS/source test).
- [x] The search control expands into the remaining left-side space; the filter does not overlap the search or drift when the surface widens.
- [x] At narrow widths, the controls stack or adapt without clipping, horizontal overflow, or loss of filter access (source test; Desktop rendering unverified).
- [x] Regression tests cover both surfaces and preserve existing search/filter behavior.

**Verification:**

- [x] Automated: focused reusable/scheduled prompt UI tests pass for both surfaces.
- [x] Automated: `npm run typecheck`, `npm test`, and `npm run build:gui` pass at the settled corrective state.

**User validation cases (manual):**

- [ ] Setup: OpenCode Desktop with the corrective build; open both Prompts salvos and Prompts agendados.
  Steps: inspect the tag filter at wide panel width, then narrow the panel; compare the filter's right edge with the content container in both surfaces.
  Expected: filter is flush to the content's right edge with no unexplained trailing gap; search uses the remaining space and remains usable at narrow widths.

**Results / evidence:**

- User-reported 2026-12-17: right-edge alignment still has excess trailing space in both prompt surfaces; screenshot supplied in chat.
- Automated TDD 2026-12-17 for `015-27`, `015-28`, and `015-30`: `npm test -- tests/reusable-prompts-ui.test.ts` initially failed (exit 1; 3 new regression assertions), then passed after the layout/style changes (exit 0; 27 tests). Desktop appearance remains unverified.
- Visual follow-up 2026-12-17: prompt-body writing area increased to 220 px minimum and its section plus variable guidance now use restrained host-border dividers rather than a card-like treatment. `Use` and `Edit` already shared the same neutral variant, compact size, and action group in the starting source; tests now explicitly protect that parity and distinct handlers. Combined focused scheduled/reusable UI tests passed (61 tests); Desktop render remains unverified.

### Task 015-28: Match saved-prompt form layout and standardize tag terminology

**Description:** Owner asks for the saved-prompt create/edit modal to use the
same approximately 70%/30% row for **Título** and **Etiquetas**, with the
title field on the left and tag field on the right. Standardize the
Portuguese user-facing terminology to **"Etiquetas"** in both the Prompts
salvos and Prompts agendados forms; do not change internal `tags` field
names, persisted data, or APIs.

**Dependencies:** `015-26` (scheduled form/tag terminology coordination)

**Files or interfaces:** `src/reusable-prompts/ui/manager.tsx`, saved-prompt create/edit form components and styles, `src/scheduled-prompts/ui/editor.tsx`, `src/i18n.ts`, focused UI/i18n tests

**Acceptance criteria:**

- [x] Saved-prompt create form places title and Etiquetas side by side at approximately 70%/30%.
- [x] Saved-prompt edit form uses the same 70%/30% layout.
- [x] Both prompt forms use the same Portuguese label **"Etiquetas"**; internal data/API identifiers remain `tags`.
- [x] Layout stacks at narrow widths without clipping, overlap, or horizontal overflow (source test; Desktop rendering unverified).
- [x] Regression tests verify both create/edit surfaces and consistent labels.

**Verification:**

- [x] Automated: focused reusable/scheduled prompt UI and i18n tests pass.
- [x] Automated: `npm run typecheck`, `npm test`, and `npm run build:gui` pass at the settled corrective state.

**User validation cases (manual):**

- [ ] Setup: OpenCode Desktop with the corrective build.
  Steps: open create and edit flows in Prompts salvos and Prompts agendados; inspect the title/tag row and field captions at wide and narrow widths.
  Expected: title occupies roughly 70% on the left, Etiquetas roughly 30% on the right; both modals say "Etiquetas"; narrow views stack cleanly.

**Results / evidence:**

- User-reported 2026-12-17: requested during clarification.

### Task 015-29: Reorganize Teams capture and daily-panel Settings sections

**Description:** Owner-reported Desktop assessment (2026-12-17): the Teams
capture Settings and daily project panel feel disorganized, with many
controls outside clear groups and block headings without appropriate
spacing above/below. Re-evaluate both presentational components and
reorganize related fields into clear, visually consistent blocks with
appropriate heading/content spacing. Preserve existing field meanings,
values, and behavior; this task is presentation/layout only unless a
separate requirement is recorded. Source inspection confirms the daily
project panel is a separate Reuniões side panel, not a Settings block.

**Dependencies:** Existing DESIGN.md rules and current capture-settings UI

**Files or interfaces:** `src/meeting-capture/ui/settings.tsx`, `src/meeting-capture/ui/panel.tsx`, scoped styles if needed, focused UI tests, `DESIGN.md`

**Acceptance criteria:**

- [x] Related capture Settings and daily-panel content are grouped into clearly titled blocks; no field appears visually detached from its group (source test).
- [x] Block headings have consistent, appropriate spacing above and below, following `DESIGN.md`.
- [ ] The hierarchy is scannable and responsive at the Settings pane's available widths; no clipping or horizontal overflow.
- [x] Existing controls, data, and behavior are unchanged by this visual reorganization (source checks).
- [x] Focused UI/source checks pass.
- [ ] Desktop visual validation confirms the grouping and spacing.

**Verification:**

- [x] Automated: focused meeting-capture Settings UI tests pass.
- [x] Automated: `npm run typecheck`, `npm test`, and `npm run build:gui` pass at the settled corrective state.

**User validation cases (manual):**

- [ ] Setup: OpenCode Desktop with the corrective build; inspect Settings → Toolkit → Captura de reunião and the daily Reuniões side panel.
  Steps: review each block at normal and narrow surface widths; compare heading spacing and whether each field is grouped with its related controls.
  Expected: clear titled groups, consistent top/bottom spacing, no detached controls, and no changes to saved values or control behavior.

**Results / evidence:**

- User-reported 2026-12-17: capture Settings/daily panel organization described as cluttered, with detached fields and inconsistent heading spacing. Source inspection mapped the daily panel to a separate Reuniões side panel, not a Settings section.
- Automated TDD 2026-12-17: `npm test -- tests/meeting-capture-ui.test.ts` failed before the grouping/divider change (exit 1; 2 regressions) and passed afterward (exit 0; 2 tests). Desktop appearance remains unverified.
- Visual follow-up 2026-12-17: replaced the subtle top-only divider with single-layer bordered host-surface groups, 12 px padding, and consistent 12 px heading/content spacing. Removed the nested person card inside today's panel group. RED run: `npm test -- tests/meeting-capture-ui.test.ts` — exit 1, 2 expected failures; GREEN — same command, exit 0, 2 passed. Full suite and typecheck/build also passed at the settled state below. Desktop render remains unverified.

### Task 015-30: Match saved-prompt Use button to Edit button design

**Description:** Owner-reported Desktop finding (2026-12-17; screenshot
supplied in chat): in the Prompts salvos modal, restyle/recompose the
**Usar** action so its visual layout/design matches the adjacent **Editar**
button. Preserve each button's existing action and accessible name; this is
visual parity only.

**Dependencies:** Existing reusable-prompt card implementation and current design tokens

**Files or interfaces:** `src/reusable-prompts/ui/prompt-card.tsx`, relevant reusable-prompts styles, focused UI tests

**Acceptance criteria:**

- [x] **Usar** and **Editar** use the same button sizing, alignment, spacing, and visual treatment in the saved-prompt card/modal (matching host variant/size; Desktop appearance unverified).
- [x] Button labels, accessible names, and actions remain distinct and unchanged.
- [x] Layout remains usable at narrow widths and does not overflow (shared action layout; Desktop appearance unverified).
- [x] Regression test verifies the shared visual/button pattern without coupling to host internals.

**Verification:**

- [x] Automated: focused reusable-prompts UI tests pass.
- [x] Automated: `npm run typecheck`, `npm test`, and `npm run build:gui` pass at the settled corrective state.

**User validation cases (manual):**

- [ ] Setup: OpenCode Desktop with the corrective build and at least one saved prompt.
  Steps: inspect the Usar and Editar actions on a prompt card at normal and narrow panel widths; activate each once.
  Expected: buttons share the same visual layout while retaining their distinct labels and behavior.

**Results / evidence:**

- User-reported 2026-12-17: Usar button's design differs from Editar in the supplied screenshot.

## Phase 2: Capture supervisor

### Task 015-10: Supervisor state machine and lifecycle

**Description:** Implement `src/meeting-capture/main.ts`: armed → recording
→ processing lifecycle driven by the spike-chosen UIA markers (1–2 s
targeted polls, 10–30 s end-debounce), rolling buffers that commit only on
confirmed call state and discard otherwise, visible state publication,
pause/stop/discard actions, and `ctx.onCleanup` teardown that stops polls
and kills tracked helper PIDs. Mirrors scheduled-main disposal
(`main.ts:440-446,510-512`), extended with child supervision.

**Dependencies:** `015-09`, Phase checkpoint

**Files or interfaces:** `src/meeting-capture/main.ts`, `src/meeting-capture/contract.ts`, `src/gui.tsx` (composition)

**Acceptance criteria:**

- [x] State transitions (lobby≠joined, back-to-back calls, discard path)
  proven by unit tests with mocked watcher events.
- [x] Cleanup kills every spawned child PID (mock-verified) and leaves no
  poll timers; `windowsHide` on all spawns.

**Verification:**

- [x] Automated: `npx vitest run tests/meeting-capture-supervisor.test.ts` passes (mocked signals, PID registry).
- [x] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: Desktop open with the updated plugin; Teams signed in.
  Steps: join a test call, pause, resume, stop early on a second call,
  discard a third; quit/reload the plugin mid-call.
  Expected: indicator/state matches each action; no recorder survives reload.

**Results / evidence:**

- Done 2026-12-17 — `meeting-capture-supervisor` tests pass (transitions, mocked signals, PID kill). Manual Desktop case not run.

### Task 015-11: Audio tracks, frame sampling, and presenter switch

**Description:** Integrate the spike-chosen audio helper (two tracks,
device selection from settings) and frame sampler (spike-chosen route at
1 Hz) behind the supervisor; detect sharing start and prompt the one-click
confirm to switch the capture target to the shared window/screen; store
audio to the meeting folder and feed frames to `015-12`.

**Dependencies:** `015-10`, `015-04`, `015-05`

**Files or interfaces:** `src/meeting-capture/main.ts`, helper invocation layer (new, beside `main.ts`), `src/meeting-capture/contract.ts`

**Acceptance criteria:**

- [ ] Both tracks record for a full test call with correct separation; a
  missing loopback route degrades to mic-only with a visible capability reason.
- [ ] Presenter switch prompts within one poll cycle of sharing start and
  captures the shared target after confirm.

**Verification:**

- [ ] Automated: helper-invocation layer tests with mocked spawn (args,
  timeouts, PID tracking) pass: `npx vitest run tests/meeting-capture-capture.test.ts`.
- [ ] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: test call; owner presents a window, then a screen.
  Steps: speak locally while remote speech plays; share/stop-share twice.
  Expected: tracks/targets as specified; switch confirm appears and works.

**Results / evidence:**

- Gated 2026-12-17 — helper invocation seam + health probes implemented; live recorder/frame routes await spikes `015-04`/`015-05`. Not run live.

### Task 015-12: Settled-keyframe extraction (pure algorithm)

**Description:** Implement `src/meeting-capture/scene-diff.ts`: pure
functions computing accept/reject decisions from frame descriptors
(downscaled digests/mean-abs-diff vs. last accepted frame, persistence
check, minimum interval) and aligning accepted frames to transcript
segments (−2 s…+5 s narration window). Thresholds from spike `015-07`.

**Dependencies:** `015-07` (thresholds), Phase checkpoint

**Files or interfaces:** `src/meeting-capture/scene-diff.ts`

**Acceptance criteria:**

- [x] Synthetic sequences (transition flash, popup, slow scroll, settled
  step) classified as specified in tests.
- [x] Alignment assigns each accepted frame the segment active at its
  timestamp (test).

**Verification:**

- [x] Automated: `npx vitest run tests/meeting-capture-scene-diff.test.ts` passes.

**User validation cases (manual):**

- [x] N/A — pure algorithm; end-to-end case lives in `015-15`.

**Results / evidence:**

- Done 2026-12-17 — `meeting-capture-scene-diff` tests pass (settled vs flash/slow-scroll).

## Phase 3: Transcription and attribution pipeline

### Task 015-13: Batch transcription job

**Description:** Implement the transcription job in
`src/meeting-capture/pipeline.ts` following the storage-backup cancellable
job pattern: invoke the spike-chosen STT helper by absolute path with
timeouts, produce timestamped segments (VAD-segmented, both audio tracks
aligned), publish progress, support cancel, and fail with an explicit
unavailable state when the helper is missing. Audio retention hook calls
the store policy from `015-08`.

**Dependencies:** `015-08`, `015-11`, `015-06`

**Files or interfaces:** `src/meeting-capture/pipeline.ts`, `src/meeting-capture/contract.ts`

**Acceptance criteria:**

- [ ] A test meeting yields segments with start/end/speaker-neutral text
  and track provenance; cancel stops the helper and leaves partial state
  resumable or cleanly absent (test with mocked helper).
- [x] Missing-helper and timeout paths surface reasons, never empty success.

**Verification:**

- [x] Automated: `npx vitest run tests/meeting-capture-supervisor.test.ts` passes (pipeline cases with mocked helper runner).
- [x] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: a recorded test meeting in the store.
  Steps: run transcription from the panel; cancel once, then complete.
  Expected: progress visible; final segments match the `015-06` quality verdict.

**Results / evidence:**

- Mocked-runner only 2026-12-17 — pipeline parse/error paths pass in `meeting-capture-supervisor` tests; real-engine execution awaits spike `015-06`. Manual case not run.

### Task 015-14: Speaker attribution fusion and confirmation model

**Description:** Fuse attribution sources in precedence order — UIA
captions/tile events (spike-chosen primary), local-mic track = owner,
diarization clusters only as provisional fallback — into `speakers.json`
with per-segment source + confidence/provisional flags. Corrections from
the UI (`015-18`) rewrite the map and re-stamp affected segments;
unconfirmed segments are excluded from "final" artifacts or marked.

**Dependencies:** `015-13`, `015-02`, `015-03`

**Files or interfaces:** `src/meeting-capture/pipeline.ts`, `src/meeting-capture/types.ts`

**Acceptance criteria:**

- [x] Precedence and provisional-flag rules proven by unit tests over
  synthetic source timelines (including disagreement and share-mode gaps).
- [x] A correction propagates to all segments of the remapped cluster (test).

**Verification:**

- [x] Automated: `npx vitest run tests/meeting-capture-attribution.test.ts` passes.
- [x] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: transcribed test meeting with ≥3 speakers.
  Steps: confirm/correct two speaker labels in the panel.
  Expected: artifacts afterward show confirmed names; untouched segments stay provisional.

**Results / evidence:**

- Done 2026-12-17 — `meeting-capture-attribution` tests pass (precedence, provisional flags, corrections). Manual case not run.

## Phase 4: Artifacts and daily register

### Task 015-15: Artifact generation per meeting type

**Description:** Implement `src/meeting-capture/artifacts.ts`: per-meeting-type
templates are **Reusable Prompts referenced by id** (D11 — no second template
store/editor; editing happens in the Reusable Prompts manager). Seed prompts:
daily accompaniment in the owner's Feito/Em andamento/Pontos de atenção/À Fazer
structure, detailed minutes, and a process step-by-step seed carrying the owner
example's document anatomy (header/title, diagnóstico with evidence table,
critérios incl. regression criterion, numbered steps with code blocks + expected
results, alternativas, roteiro-de-testes table, considerações, publicação/
rollback, "models, not executed — confirm names/types/permissions" disclaimer,
referências), referencing keyframe prints by timestamp. Map-reduce chunking for
long transcripts (~30 min blocks → synthesis), dispatch via the existing
idle-only + quota-pause guarded session prompt, mandatory timestamp citations,
provisional-until-speakers-confirmed lifecycle, and a prompt `id`+`revision`
snapshot recorded with each generation. Outputs land in the meeting folder's
`artifacts/`.

**Dependencies:** `015-14`, `015-12`, `015-21`, `015-22` (shared reference resolution)

**Files or interfaces:** `src/meeting-capture/artifacts.ts`, `src/meeting-capture/store.ts`, reusable-prompt records (`src/reusable-prompts/store.ts`), scheduled/provider guard reuse (`src/scheduled-prompts/main.ts`, `src/provider-usage/server.ts`)

**Acceptance criteria:**

- [x] Template rendering, chunking boundaries, and citation assembly proven
  by unit tests with a mocked dispatch (no live provider in CI).
- [ ] Quota-exhausted path pauses with reason and resumes without replay
  (mock-verified against the existing guard semantics).
- [x] Generation refuses "final" status while speaker attribution is unconfirmed.
- [ ] Reference resolution is by reusable-prompt `id`; a dangling reference
  (deleted/renamed prompt) pauses generation with a visible repair reason,
  and each run records the resolved `id`+`revision` snapshot (mock-verified).

**Verification:**

- [x] Automated: `npx vitest run tests/meeting-capture-artifacts.test.ts` passes.
- [x] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: confirmed test meeting (daily) and one process-detailing test call.
  Steps: generate each artifact type; edit a template seed and regenerate.
  Expected: daily entry in the owner's format; process doc lists steps with
  the confirmed prints at their narration timestamps; citations resolve.

**Results / evidence:**

- Partial 2026-12-17 — seeds/chunking/citations/draft-gate proven in `meeting-capture-artifacts` tests with mocked dispatch; synchronous dispatch seam gated (explicit failure, seed fallback). Manual cases not run.

### Task 015-16: Daily register accumulation and weekly synthesis

**Description:** Append confirmed daily entries to the project register
(`daily/<date>.md`) structured per person (Feito / Em andamento / Pontos de
atenção / À Fazer), carry still-open items visibly into subsequent days
without rewriting history, and compose the weekly synthesis artifact from
the week's registers through the same guarded generation path.

**Dependencies:** `015-15`

**Files or interfaces:** `src/meeting-capture/store.ts`, `src/meeting-capture/artifacts.ts`

**Acceptance criteria:**

- [x] Register append is idempotent per meeting (re-run does not duplicate)
  — test.
- [ ] Open-item aging computed from register entries only (no chat state) — test.
- [ ] Weekly synthesis cites the daily entries it composes (mock-verified).

**Verification:**

- [x] Automated: `npx vitest run tests/meeting-capture-store.test.ts tests/meeting-capture-daily-parse.test.ts` passes.

**User validation cases (manual):**

- [ ] Setup: two days of confirmed test dailies with one carried-over item.
  Steps: open day 2 register and generate the weekly synthesis.
  Expected: carried item still listed as open; synthesis matches the daily facts.

**Results / evidence:**

- Partial 2026-12-17 — idempotent append proven (store tests); daily parsing in `meeting-capture-daily-parse` tests. Cross-day aging and dedicated weekly synthesis not implemented. Manual case not run.

## Phase 5: Project panel UI

### Task 015-17: Capture settings section

**Description:** Add the Settings section (existing toolkit `SettingsPage`
composition, `src/gui.tsx:740-802`) for capture: on/off + current state with
pause/stop/discard, device selection, helper path fields with health
states, retention days, per-meeting-type **prompt references** (a picker
over Reusable Prompts — editing happens in the Reusable Prompts manager,
per D11, never a duplicated editor), and the provider/egress notice.
Host `ctx.ui` controls and `SettingsLayout` first per DESIGN.md; localized
labels; loading/empty/error/stale states.

**Dependencies:** `015-09`, `015-10`

**Files or interfaces:** `src/meeting-capture/ui/settings.tsx` (new), `src/gui.tsx`, `src/i18n.ts`, `DESIGN.md` (exception note if triggered)

**Acceptance criteria:**

- [ ] Every control binds to the `015-09` contracts; helper/device health
  shows unavailable-with-reason states (source-level test patterns mirroring
  existing settings tests).
- [x] No literal colors or non-host tokens introduced (DESIGN.md audit).

**Verification:**

- [x] Automated: `npm run typecheck` passes (no dedicated settings test file; GUI build below).
- [x] Automated: `npm run build:gui` passes.

**User validation cases (manual):**

- [ ] Setup: Desktop with updated plugin, one helper path deliberately wrong.
  Steps: open Settings → Toolkit → capture section; fix the path.
  Expected: unhealthy capability flagged with reason; saving persists across reload.

**Results / evidence:**

- Done (automated) 2026-12-17 — settings section wired in `gui.tsx`; typecheck + build:gui exit 0; native-control exception in DESIGN.md. Manual Desktop case not run.

### Task 015-18: Project panel (today, commitments, timeline, context)

**Description:** Add the project panel view: today's register per person,
open commitments with age, meeting timeline (open artifact/print strip),
speaker-map/keyframe confirmation surfaces, and the owner-editable
client/project context card. Reads only the `015-08` store via `015-09`
contracts; explicit loading/empty/error/stale states; container-query
responsive behavior per DESIGN.md.

**Dependencies:** `015-17`, `015-14`, `015-16`

**Files or interfaces:** `src/meeting-capture/ui/panel.tsx` (new), `src/gui.tsx`, `src/i18n.ts`

**Acceptance criteria:**

- [ ] Panel renders today/aging/timeline purely from store contents
  (fixture-driven UI test patterns mirroring existing panel tests).
- [ ] Confirmation actions write through the contract and refresh views
  without duplicating register entries.

**Verification:**

- [x] Automated: `npm run typecheck` passes (no dedicated panel test file; GUI build below).
- [x] Automated: `npm run build:gui` passes.

**User validation cases (manual):**

- [ ] Setup: project store with two days of test data.
  Steps: open the panel; confirm a speaker and a keyframe; edit the context card.
  Expected: states correct; edits persist; empty-project state is explicit, not blank.

**Results / evidence:**

- Done (automated) 2026-12-17 — Reuniões panel wired (today parsed from register, today-only commitments); typecheck + build:gui exit 0. Manual Desktop case not run.

## Phase 6: Documentation and settled verification

### Task 015-19: Documentation and spec disposition

**Description:** Add the README feature entry + section; write
`docs/meeting-capture.md` (setup of helpers/devices, indicator/consent
behavior, data layout and retention, limitations: Desktop-open-only,
Teams-only V1, provisional-until-confirmed, local-first with disclosed
provider egress); record any DESIGN.md exception actually taken; decide
whether a `spec/SPEC-*.md` is warranted now that the design has stabilized.

**Dependencies:** `015-17`, `015-18`

**Files or interfaces:** `README.md`, `docs/meeting-capture.md` (new), `DESIGN.md`, `spec/` (conditionally)

**Acceptance criteria:**

- [x] README/docs match shipped behavior exactly (commands, paths, states);
  no aspirational claims.
- [x] Doc links/anchors verified by the repo's existing checks.

**Verification:**

- [x] Automated: `npm test` passes (documentation-adjacent suites unaffected).
- [x] Automated: placeholder/conflict scan of touched docs clean.

**User validation cases (manual):**

- [ ] Setup: none.
  Steps: owner reads the guide cold and follows the setup section.
  Expected: setup completes without asking the author anything.

**Results / evidence:**

- Done 2026-12-17 — README/guide/DESIGN/reusable-prompts docs updated; `npm test` green at settled state. Cold-read manual case not run.

### Task 015-20: Settled verification and diff review

**Description:** After all edits are reconciled, run the full relevant
checks once at the settled state, review the final diff for scope creep,
and synchronize these records (evidence per task, risks/limitations,
completion boundary). Manual Desktop cases above are recorded as
owner-run/user-reported where the owner performed them.

**Dependencies:** `015-01`–`015-19`

**Files or interfaces:** Whole change set; `docs/updates/015-teams-meeting-capture/*`

**Acceptance criteria:**

- [x] `npm test`, `npm run typecheck`, `npm run build:gui` pass at the
  settled state (exact outcomes recorded).
- [ ] Diff contains only `015` scope; no unrelated files changed.
- [x] Remaining Desktop/manual validation explicitly listed as unverified-by-agent or user-reported.

**Verification:**

- [x] Automated: `npm test` — exit status recorded.
- [x] Automated: `npm run typecheck` — exit status recorded.
- [x] Automated: `npm run build:gui` — exit status recorded.

**User validation cases (manual):**

- [ ] Setup: Desktop with the final build.
  Steps: the per-task manual cases (`015-10`, `015-11`, `015-13`–`015-18`).
  Expected: each case's observable result as written there.

**Results / evidence:**

- Done (automated) 2026-12-17 — typecheck/build/full tests exit 0 at settled state (see checkpoint); diff reviewed (015 scope + concurrent 014 WIP preserved). Manual matrix not run.

## Implementation checkpoint — 2026-12-17 (settled state, local source scope)

Automated evidence at the settled state (after all lanes reconciled and
`gui.tsx` integration): `npm run typecheck` exit 0; `npm run build:gui`
exit 0 (bundle 460.77 kB); `npm test` exit 0 — 50 files, 583 passed,
1 skipped (run before the contract-normalization test below was added;
that file separately: `npx vitest run tests/meeting-capture-contract.test.ts`
exit 0, 3 passed). Focused lane evidence: core modules 43 tests passed
(store/scene-diff/attribution/seeds); supervisor+artifacts 31 passed;
scheduled core/main/UI + i18n + scheduled-ref 126 passed plus
provider-failover-scheduler 22 passed. Manual Desktop cases for every task
remain **not run** (owner-run/unverified-by-agent) unless stated.

Per-task disposition:

- `015-01` Records: done (see task evidence).
- `015-02`–`015-07` Spikes S1–S6: **not run** — they need owner test
  calls/devices. Live-capture choices stay configurable and
  capability-gated (health probes report unavailable with reasons; no
  fake recording/transcript/artifact is produced). Phase spike-gate
  checkpoint remains open.
- `015-08` Meeting store: automated criteria met (confinement, atomicity,
  idempotent daily append, audio-only prune — `meeting-capture-store`
  tests). Manual Desktop folder-inspection case not run.
- `015-09` Contracts/settings: met (`meeting-capture/contract.ts`,
  normalization tests above; schema round-trip exercised by wiring).
  Manual case N/A as written.
- `015-10` Supervisor: state-machine criteria met with mocked signals
  (`meeting-capture-supervisor` tests; tracked-PID kill/`killAllTracked`
  covered). Manual Desktop lifecycle case not run.
- `015-11` Audio/frames/presenter switch: **gated, not implemented live**
  — helper invocation seam + health exist; recorder/frame-sampler routes
  await spikes `015-04`/`015-05`. Criteria remain unchecked.
- `015-12` Scene-diff: met (`meeting-capture-scene-diff` tests).
- `015-13` Transcription job: mocked-runner criteria met (JSON parse,
  invalid/non-zero/missing-config paths in supervisor/pipeline tests);
  real-engine execution awaits spike `015-06`. Manual case not run.
- `015-14` Attribution fusion: pure-logic criteria met
  (`meeting-capture-attribution` tests). Manual confirmation-flow case
  not run.
- `015-15` Artifacts: seeds (daily/minutes/process-detail anatomy),
  chunking, citations, draft-until-confirmed, and reference-resolution
  semantics implemented and unit-tested with mocked dispatch
  (`meeting-capture-artifacts` tests). Synchronous LLM dispatch seam in
  plugin main is gated: generation resolves saved-prompt references with
  seed fallback and fails the job with an explicit reason when no
  dispatch seam is configured (never sends a transcript to an arbitrary
  session). Manual generation cases not run; criteria remain open on
  that seam.
- `015-16` Daily register: append/idempotency/aging-from-register logic
  in store + `daily-parse.ts` (`meeting-capture-daily-parse` tests);
  weekly synthesis as a dedicated composed flow is **not** implemented
  beyond kind-typed generation — criteria remain open. Manual case not run.
- `015-17` Settings UI: implemented and wired in `gui.tsx` (native-control
  exception recorded in `DESIGN.md`); automated GUI build passes. Manual
  Desktop case not run.
- `015-18` Project panel: implemented and wired (`Reuniões` tab; today
  parsed from the daily register via `parseDailyText`, open commitments
  derived from today's `todo` items with `daysOpen: 0` — cross-day aging
  needs multi-day register reads, follow-up). Manual case not run.
- `015-19` Documentation: met — README feature/section/links,
  `docs/meeting-capture.md`, `docs/reusable-prompts.md` rename + reference
  semantics, DESIGN.md exception row. Cold-read manual case not run.
- `015-20` Settled verification: automated criteria met (commands above);
  diff reviewed at checkpoint (015 scope plus concurrent Update 014 WIP
  in the same tree, untouched by 015 lanes except on settled scheduled
  changes). Manual matrix remains owner-run/unverified.
- `015-21`–`015-24` Phase 1B: automated criteria met
  (`meeting-capture-scheduled-ref` + scheduled suites + i18n tests;
  legacy embedded tasks preserved, resolver snapshot, dangling pause with
  repair, editor picker/conversion, Prompts salvos rename). Manual
  Desktop cases not run.

Known limitations carried forward: spikes `015-02`–`015-07` open;
synchronous artifact dispatch seam gated; weekly synthesis dedicated flow
not built; panel commitment aging is today-only; meeting-capture UI labels
are pt-BR literals pending i18n wiring; Desktop runtime/manual validation
unverified by agent.

## Corrective pass checkpoint — 2026-12-17

Settled automated evidence for tasks `015-25`–`015-30`:

- `npm test -- tests/meeting-capture-scheduled-ref.test.ts` — exit 0,
  14 tests passed.
- `npm test -- tests/scheduled-prompts-ui.test.ts` — exit 0, 32 tests
  passed.
- `npm test -- tests/reusable-prompts-ui.test.ts` — exit 0, 27 tests
  passed.
- `npm test -- tests/meeting-capture-ui.test.ts` — exit 0, 2 tests passed.
- `npm test -- tests/i18n.test.ts` — exit 0, 32 tests passed.
- Settled after final test edits: `npm test` — exit 0, 55 files passed,
  614 tests passed, 1 skipped; `npm run typecheck` — exit 0;
  `npm run build:gui` — exit 0, `dist/gui-experimental.cjs` 487.15 kB;
  `git diff --check` — exit 0. The generated `dist/gui-experimental.cjs`
  was restored after the build and is not part of the changes.
- Desktop manual validation for `015-25`–`015-30` was not performed by the
  agent. The reported picker failure's root cause remains unestablished.

## Visual corrective follow-up checkpoint — 2026-12-17

The owner reported that the preceding UI pass looked almost unchanged.
Two focused implementation lanes re-audited the actual source diff and made
the visible grouping more distinct while preserving labels, values,
callbacks, and behavior.

- RED evidence for prompt surfaces: `npm test -- tests/scheduled-prompts-ui.test.ts tests/reusable-prompts-ui.test.ts` — exit 1 before the UI edits (2 new visual-structure assertions failed; 59 passed).
- GREEN evidence for prompt surfaces: the same command after edits — exit 0, 2 files and 61 tests passed.
- Capture/panel RED: `npm test -- tests/meeting-capture-ui.test.ts` — exit 1 before edits, 2 expected failures.
- Capture/panel GREEN: the same command after edits — exit 0, 1 file and 2 tests passed.
- Settled verification after all source/test edits: `npm test` — exit 0, 55 files passed, 616 tests passed and 1 skipped; `npm run typecheck` — exit 0; `npm run build:gui` — exit 0, bundle output 487.79 kB; `git diff --check` — exit 0. The generated `dist/gui-experimental.cjs` was restored and is not part of the changes.
- README and update records were synchronized after the source checks. No product source/test edits followed the settled verification.
- Desktop rendering and owner-run visual validation are still pending; the cause of the reported saved-prompt load failure remains unestablished.

## Saved-prompt initialization retry follow-up checkpoint — 2026-12-17

- RED: `npm test -- tests/scheduled-prompts-main.test.ts` — exit 1,
  36 tests passed and 3 failed because the new initialization/retry seams did
  not yet exist.
- A second RED run of the same command — exit 1, 39 tests passed and 1 failed:
  listing failures were still propagated but not yet recorded in the Desktop
  log. A third RED run — exit 1, 39 passed and 1 failed — showed the log
  reduced the store's lowercase `read-failed` code to a generic error type.
- Main GREEN: `npm test -- tests/scheduled-prompts-main.test.ts` — exit 0,
  40 tests passed after allowing only safe code characters, including the
  store's lowercase/hyphenated error codes.
- Focused GREEN: `npm test -- tests/scheduled-prompts-main.test.ts
  tests/meeting-capture-scheduled-ref.test.ts tests/scheduled-prompts-ui.test.ts
  tests/reusable-prompts-storage.test.ts` — exit 0, 4 files passed, 97 tests
  passed and 1 skipped.
- `npm run typecheck` initially exited 1 on TS2322 in the new fixture's
  readonly tags; the fixture now copies tags into the mutable stored record,
  and the rerun exited 0.
- Settled checks after the listing-diagnostic change: `npm test` — exit 0,
  55 files passed, 620 tests passed and 1 skipped; `npm run typecheck` — exit
  0; `npm run build:gui` — exit 0, `dist/gui-experimental.cjs` 488.55 kB;
  `git diff --check` — exit 0. The generated bundle was restored
  and is not part of the changes.
- Desktop validation was not run. The retry path now covers library
  initialization failures, but whether this was the reported Desktop failure
  remains unverified.

## Final checkpoint

- [ ] All required acceptance criteria have evidence; Desktop rendering and
  picker recovery remain owner-run and unverified.
- [x] Relevant documentation and update records are synchronized.
- [x] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- Corrective tasks `015-25`–`015-30` have local source/test evidence above,
  including the visual follow-up. Update `015` remains `in_progress`;
  live-capture and other prior gates and Desktop validation remain open.
  No install or commit was performed.
