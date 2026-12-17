# Update History — 015: Teams Meeting Capture and Daily Project Panel

This is a chronological continuity record. Append entries; do not rewrite
earlier entries to make later work appear to have happened sooner. Keep
credentials, prompts, transcripts, and sensitive user data out of this file.

## 2026-12-16 — Validation discussion and recon

- **Status:** `pending` → `pending`
- **Phase / situation:** Owner raised the feature idea in this session and
  asked for feasibility validation before any planning commitment.
- **Completed since prior entry:** None (first entry).
- **Decisions / blockers:** Two read-only recon lanes completed: (1) toolkit
  extension points — capture-capable runtime exists only on the GUI side
  (Electron main/renderer), the server plugin cannot access mic/screen,
  background timers and one-shot `execFile` spawning are proven, long-lived
  child supervision and all audio/screen/transcription code are net-new;
  (2) external stack — plugin-as-supervisor + external helpers is the
  workable shape; two-track audio (mic + WASAPI loopback) required; local
  batch STT feasible; diarization yields clusters, not identities; screen
  capture deferred in the first assessment; "sincerity evaluation" rejected
  on scientific/LGPD grounds in favor of commitment tracking.
- **Verification:** Read-only recon only (source inspection with file/line
  evidence; official docs and upstream READMEs fetched). No tests, builds,
  or product changes. Not run for product verification.
- **Next action:** Owner reacts to the first assessment.

## 2026-12-16 — Owner corrections: Teams-screen speaker ID, auto-start, screen as core

- **Status:** `pending` → `pending`
- **Phase / situation:** Owner corrected the first assessment on three
  points and added day-to-day context (tech lead: frequent developer
  meetings and client alignment meetings; process-detailing calls where the
  key user or the owner executes the process on screen and literal prints
  are needed for the step-by-step documentation).
- **Completed since prior entry:** Teams-specific feasibility lane:
  speaker identification from the Teams screen is spike-feasible, with
  UIA captions (Windows, community-evidenced) and UIA tile speaking state
  (macOS-measured, Windows inferred) ahead of OCR; Graph/bot routes require
  tenant-admin action infeasible unilaterally in a client tenant. Call-start
  detection via UIA content markers is feasible; title-only detection is
  refuted. Window-scoped capture via Electron `desktopCapturer` (primary)
  or ffmpeg `gfxcapture` (fallback) is feasible; settled-keyframe
  extraction aligned to narration needs no vision model.
- **Decisions / blockers:** Screen capture promoted from optional to core
  (window-scoped, keyframes only). Owner confirmed capture living only
  while OpenCode is open is acceptable, and stated passwords are never
  typed or left visible during calls (recorded as context, plan D10). The
  owner's daily-note format (Feito / Em andamento / Pontos de atenção /
  À Fazer) and the requested project panel (today per person, aging
  commitments, timeline, client context) entered scope. Client-identifying
  details from the owner's example were kept out of these records.
- **Verification:** Read-only research (official Microsoft/Electron/FFmpeg
  docs first; community claims marked). Nothing measured on the owner's
  machine yet. Not run for product verification.
- **Next action:** Draft the conceptual+technical plan (this update).

## 2026-12-16 — Plan drafted (015-01)

- **Status:** `pending` → `pending`
- **Phase / situation:** Conceptual plan completed first (§§1–4, 6 of
  `plan.md`), then the technical plan (§5) and the linked checklist with
  stable task IDs `015-01`–`015-20`. Phase 0 is structured as spike gates
  (`015-02`–`015-07`) so no engine choice rests on unverified recon.
- **Completed since prior entry:** Task `015-01` — ID `015` reserved, this
  folder created from `_template/`, registry synchronized (next ID `016`),
  and this dedicated session renamed to
  `Atualização 015 - Captura Teams e Painel Diário - Pendente` (rename
  returned that exact title).
- **Decisions / blockers:** Decisions D1–D10 recorded in `plan.md`.
  Outstanding for owner approval: Q5 (audio-retention default proposal of
  7 days after artifact confirmation; D8 substitution of commitment
  tracking for sincerity evaluation), and the spike outcomes (Q1) that gate
  Phase 1. Implementation gate: **Not ready**.
- **Verification:** Folder/registry read-back and placeholder scan after
  writing (see `execution.md` `015-01` evidence). No automated product
  tests run — documentation-only change.
- **Next action:** Owner reviews `plan.md`; on approval, authorize Phase 0
  spikes (`015-02`–`015-07`) with informed test-call participants.

## 2026-12-16 — Owner's example artifact and prompt-library direction

- **Status:** `pending` → `pending`
- **Phase / situation:** During plan review the owner supplied an example
  of the desired generated document (a technical-procedure artifact:
  diagnóstico with evidence table, critérios incl. regression criterion,
  numbered steps with code + expected results, alternativas,
  roteiro-de-testes table, considerações, publicação/rollback, explicit
  "models, not executed" disclaimer, referências) and two requests: the
  model must be convertible into a prompt saved in Reusable Prompts and
  used from there; and Scheduled Prompts should point to Reusable Prompts
  by reference instead of embedding prompt text.
- **Completed since prior entry:** Verified against current code that
  scheduled tasks embed `prompt` text (`src/scheduled-prompts/types.ts:17`),
  run records store no snapshot (`types.ts:6-12`), and reusable records
  carry `id`+`revision` (`src/reusable-prompts/store.ts:41-43`). Plan
  amended: request item 9, decision D11, open question Q6, the technical
  table's artifacts row, and tasks `015-15`/`015-17` (templates are library
  references; settings holds a picker, not an editor). The example's client
  content was not copied into these records — only its document anatomy.
- **Decisions / blockers:** D11 (library as single source of truth;
  reference by `id`+`revision` snapshot; dangling reference pauses with
  repair path; legacy embedded tasks untouched) proposed in the plan,
  subject to owner approval. Sequencing constraint: the scheduled-side
  refactor touches the same types/editor Update 014 is actively changing,
  so it is recorded as a follow-up after 014 settles (Q6); only
  capture-side referencing is inside 015.
- **Verification:** Documentation edits only; placeholder/sensitive-data
  scan of this folder re-run after the amendment. No product tests run.
- **Next action:** Owner confirms understanding of the example→prompt →
  library flow and the D11 sequencing; with plan approval, authorize
  Phase 0 spikes (`015-02`–`015-07`).

## 2026-12-16 — Owner: scheduled-reference refactor enters 015 scope; library renamed "Prompts salvos"

- **Status:** `pending` → `pending`
- **Phase / situation:** Owner confirmed the example→prompt→library flow
  and directed that the scheduled-prompt reference refactor be added to
  **this** update's scope (superseding the proposed follow-up sequencing),
  and that the prompt library's user-facing name become **Prompts salvos**
  (English: Saved prompts).
- **Completed since prior entry:** Q6 resolved in favor of inclusion.
  Plan amended: request item 9 owner-decision paragraph, two new Scope
  bullets, D11 sequencing sentence, Phase 1B row in §4, scheduled-refactor
  and rename rows in §5. Execution amended: new Phase 1B with tasks
  `015-21` (model + legacy compat), `015-22` (dispatch resolution,
  snapshot, dangling pause), `015-23` (editor picker + legacy conversion),
  `015-24` (unify user-facing name); `015-15` now depends on `015-21`/
  `015-22` for the shared resolver. Grounding for the rename: menu label
  already reads Saved prompts/Prompts salvos (`src/i18n.ts:6,34`) while
  panel/command wording still says reusable (`:505,510`) — `015-24`
  unifies strings only; internal keys/paths/format unchanged.
- **Decisions / blockers:** Coordination precondition stands — Phase 1B
  starts after Update 014's scheduled-model changes settle in the tree
  (014 is editing the same types/editor). Internal identifiers deliberately
  not renamed (invisible churn, storage-format risk for zero user value).
- **Verification:** Documentation edits only; sensitive-data/placeholder
  scan of this folder re-run after the amendment. No product tests run.
- **Next action:** Owner reviews the amended plan (incl. D8, Q5, D11/Phase
  1B); on approval, authorize Phase 0 spikes (`015-02`–`015-07`).

## 2026-12-16 — Owner authorized implementation

- **Status:** `pending` → `in_progress`
- **Phase / situation:** Owner said "vc já pode implementar essa
  atualização" in this session. That is the implementation authorization
  for the local source scope of this update; it is recorded here once and
  is not re-asked per task.
- **Completed since prior entry:** Status synchronized across registry,
  plan, and this history; dedicated session renamed to
  `Atualização 015 - Captura Teams e Painel Diário - Em andamento`
  (rename returned that exact title). Remaining approvals D8/Q5 were
  folded into the authorization by the owner's directive; defaults in the
  plan apply (commitment tracking instead of sincerity scoring; audio
  retention 7 days after artifact confirmation, configurable).
- **Decisions / blockers:** Spikes `015-02`–`015-07` need owner test calls
  with participants and stay pending as per-capability gates — live
  capture choices remain configurable/fallback-based until they run.
  Everything not dependent on them proceeds: Phase 1B scheduled
  references on top of the settled-in-tree 014 scheduled changes, meeting
  store/contracts, pure scene-diff/attribution/template logic, supervisor
  with mocked/configured helpers, and the panel/settings UI.
- **Verification:** Not run yet for product code.
- **Next action:** Implementation lanes per `execution.md`; focused checks
  per lane, then settled final checks (`015-20`).

## 2026-12-17 — Implementation checkpoint (settled local source scope)

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Four parallel lanes (scheduled-reference refactor
  + rename; meeting-capture core; supervisor/pipeline/artifacts; UI
  components) completed and were reconciled by the orchestrator, plus
  `gui.tsx` integration (main composition, Settings section, `Reuniões`
  panel tab), `listProjects`/`saveProject` contract additions, a tolerant
  daily-register parser (`daily-parse.ts`), README/guide/DESIGN updates.
  Two typecheck repairs were returned to their owning lanes; one
  formatting fix (single-line `guiMainSetups`) was made during integration.
  A transient typecheck error in concurrent Update 014 WIP files
  (`reusable-prompts/ui/manager.tsx`) appeared and cleared when that
  session settled its edit; no 015 file was involved.
- **Completed since prior entry:** Tasks `015-08`, `015-09`, `015-10`
  (mocked), `015-12`, `015-14`, `015-17`, `015-18`, `015-19`, `015-21`–
  `015-24` automated criteria met (evidence in `execution.md` checkpoint).
  Partial/gated: `015-11` (live helpers await spikes), `015-13` (mocked
  runner only), `015-15` (pure generation done; synchronous dispatch seam
  gated with explicit failure), `015-16` (register done; dedicated weekly
  synthesis not built). Spikes `015-02`–`015-07` not run (need owner test
  calls). Manual Desktop validation not run by the agent anywhere.
- **Decisions / blockers:** Capability gating per plan: unavailable
  helpers/dispatch report reasons, never fake output. Panel commitments
  currently derive from today's register (`daysOpen: 0`); multi-day aging
  and i18n wiring for meeting-capture labels are follow-ups. Update stays
  `in_progress` — not `completed` — because spike gates, live-helper
  wiring, dispatch seam, weekly synthesis, and manual Desktop validation
  remain open.
- **Verification:** At the settled state: `npm run typecheck` exit 0;
  `npm run build:gui` exit 0; `npm test` exit 0 (50 files, 583 passed,
  1 skipped); `tests/meeting-capture-contract.test.ts` exit 0 (3 passed,
  added after the full run). Focused lane runs recorded in `execution.md`.
- **Next action:** Owner runs the manual Desktop cases listed per task in
  `execution.md` and provides test calls for spikes `015-02`–`015-07`;
  then wire live helpers (`015-11`), dispatch seam (`015-15`), and weekly
  synthesis (`015-16`) in a follow-up pass.

## 2026-12-17 — Execution checkboxes reconciled with evidence

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner observed many unchecked items in
  `execution.md` despite the settled implementation. Audit found three
  categories: automated acceptance/verification lines already evidenced
  by the lane runs and settled checks (now marked), per-task
  `Results / evidence: Not run` placeholders superseded by the checkpoint
  (now replaced per task), and genuinely open items (spikes
  `015-02`–`015-07`, spike-gate checkpoint, manual Desktop cases, gated
  criteria in `015-11`/`015-13` live path/`015-15` dispatch seam/`015-16`
  aging+weekly, `015-17`/`015-18` source-test criteria, `015-20`
  diff-scope criterion while concurrent 014 WIP shares the tree, and the
  final all-criteria item) which remain unchecked.
- **Completed since prior entry:** 63 automated/N/A checkbox lines marked
  with evidence; verification lines corrected where the planned test-file
  names differ from the files actually created (`015-10`, `015-13`,
  `015-16`, `015-17`, `015-18`); 17 per-task evidence entries written.
  Counts after reconciliation: 70 checked, 62 unchecked (all in the open
  categories above).
- **Decisions / blockers:** No checkbox was marked for spikes, manual
  validation, or gated capabilities — those still block `completed`.
- **Verification:** Documentation-only reconciliation; checkbox/evidence
  counts verified by scan. No product code changed in this entry.
- **Next action:** Owner commits the 015 scope (separating concurrent 014
  WIP), runs the manual Desktop cases, and provides test calls for the
  spikes.

## 2026-12-17 — Owner-reported validation finding: scheduled saved-prompt picker is empty

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner is validating the Desktop build and asked
  that findings be recorded as pending items while they continue reporting
  issues; corrective work starts only after the owner says the list is
  complete.
- **Completed since prior entry:** Added task `015-25` to
  `execution.md`. Updated the manual validation result for `015-23` to
  reflect this user-reported failure. Updated plan situation/next action
  and added a collect-then-correct phase row.
- **Decisions / blockers:** User-reported reproduction: in the Scheduled
  Prompts editor, clicking/opening the saved-prompt dropdown yields no
  options and shows **"Não foi possível carregar os prompts salvos."**
  Screenshot supplied in chat. Root cause is unknown and deliberately not
  investigated yet; no implementation change started, per owner's
  instruction to collect the remaining findings first.
- **Verification:** Documentation-only record update; no code, tests, or
  build run.
- **Next action:** Continue collecting owner-reported findings. After the
  owner says the list is complete, investigate and implement `015-25` and
  other collected corrections in one pass.

## 2026-12-17 — Owner-reported validation findings: Scheduled Prompts modal UI

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner added more Desktop findings and explicitly
  reiterated that this is still collection/analysis only; do not start
  implementation until they finish reporting issues.
- **Completed since prior entry:** Added task `015-26` to
  `execution.md` and extended plan Phase 1C to include it. Recorded the
  requested corrections: "Criar prompt" → "Agendar prompt"; modal viewport
  height + vertical scrolling; remove redundant heading/subtitle; title and
  tags in a 70/30 row with hint inside the tag field; fix overlapping
  search controls/excess whitespace; conversation and saved-prompt search
  left of their respective pickers; remove extra dropdown/filter below
  saved-prompt search; schedule type/interval and destination/busy policy
  paired; responsive stacking; apply same compact pattern to analogous
  fields in the modal.
- **Decisions / blockers:** Owner also explicitly requested removal of the
  inline "Não foi possível carregar os prompts salvos" message. The
  underlying picker-load failure remains `015-25`; plan Q7 records the
  unresolved behavior choice so a failed load is not mislabeled as an empty
  library while the rejected inline message stays absent. Screenshots are
  user-provided evidence; no root cause investigation or code change has
  started. All findings are gated on the owner saying the feedback list is
  complete.
- **Verification:** Documentation-only update; no code/tests/build run.
- **Next action:** Continue collecting findings and wait for the owner's
  explicit signal that the list is complete before beginning the corrective
  pass for `015-25`–`015-26` and any later tasks.

## 2026-12-17 — Owner clarification and additional tag-filter finding

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner refined the requested scheduled-modal
  copy/layout change and reported a cross-surface tag-filter alignment
  issue; collection-only phase continues.
- **Completed since prior entry:** Clarified task `015-26`: remove the
  "Novo prompt agendado" heading entirely; do not rename that heading to
  "Agendar prompt" (that wording applies only to the create-action button).
  Added task `015-27` for the "Todas as etiquetas" filter to align flush
  with the content container's right edge in both Prompts salvos and
  Prompts agendados, with the search taking remaining left space and
  responsive behavior preserved. Plan Phase 1C range extended.
- **Decisions / blockers:** User-reported that the tag-filter dropdown
  still leaves visible trailing space at the right edge in both surfaces;
  screenshot supplied in chat. No code investigation or implementation
  started; owner asked to keep collecting findings.
- **Verification:** Documentation-only update; no code/tests/build run.
- **Next action:** Continue collecting findings; after the owner explicitly
  says the list is complete, implement `015-25`–`015-27` together (plus
  later recorded tasks).

## 2026-12-17 — Owner clarification: retain and rename scheduled form heading; apply layout to saved prompts

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner corrected the prior interpretation of the
  Scheduled Prompts form heading and added the corresponding requirement
  for the Prompts salvos create/edit form.
- **Completed since prior entry:** Corrected task `015-26`: the form
  heading remains; create mode says **"Agendar prompt"**, edit mode says
  **"Editar agendamento do prompt"**, and only the explanatory subtitle is
  removed. The separate launcher/create action also changes from
  **"Criar prompt"** to **"Agendar prompt"**. Added task `015-28` for the
  saved-prompt create/edit title+Etiquetas 70/30 row and standardized
  Portuguese labels to **"Etiquetas"** across both forms, preserving
  internal `tags` identifiers. Phase 1C extended through `015-28`.
- **Decisions / blockers:** Edit-heading wording recorded as
  "Editar agendamento do prompt", matching the owner's suggested phrasing.
  If the owner meant the alternate wording "Editar prompt agendado", it
  can be corrected before implementation. Collection-only instruction
  remains in force.
- **Verification:** Documentation-only update; no code/tests/build run.
- **Next action:** Continue collecting feedback; wait for the owner's
  explicit signal that the list is complete before implementing
  `015-25`–`015-28` and any later tasks.

## 2026-12-17 — Owner-reported Settings organization finding

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner moved validation to the Settings areas for
  Teams capture and the daily panel, described the current organization as
  cluttered, and explicitly chose to record the issue only while continuing
  to collect findings.
- **Completed since prior entry:** Added task `015-29`: visually group
  related capture/daily-panel settings into clear blocks; normalize
  heading-to-content spacing and preserve existing fields/behavior. Phase
  1C extended through `015-29`.
- **Decisions / blockers:** No UI inspection or source modification
  started. Implementation remains deferred until the owner says the
  feedback list is complete.
- **Verification:** Documentation-only update; no code/tests/build run.
- **Next action:** Continue collecting owner findings; after the explicit
  completion signal, implement `015-25`–`015-29` and any later recorded
  tasks as a corrective pass.

## 2026-12-17 — Owner-reported saved-prompt button visual parity

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner added a visual correction in the Prompts
  salvos surface while continuing the validation-feedback collection.
- **Completed since prior entry:** Added task `015-30`: make the **Usar**
  button match the adjacent **Editar** button's design/layout, preserving
  their distinct labels, actions, and accessibility. Phase 1C extended
  through `015-30`.
- **Decisions / blockers:** Screenshot supplied in chat shows the current
  Usar/Edit design mismatch. No code inspection or implementation started;
  owner has not yet said the feedback list is complete.
- **Verification:** Documentation-only update; no code/tests/build run.
- **Next action:** Continue collecting feedback; after the owner explicitly
  says the list is complete, implement `015-25`–`015-30` and any later
  recorded tasks.

## 2026-12-17 — Feedback batch closed; corrective pass authorized

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner said the current feedback list is complete,
  asked to close the conceptual/technical plan, and authorized beginning
  implementation of the UI corrections.
- **Completed since prior entry:** Tasks `015-25`–`015-30` consolidated
  into the corrective phase; plan §3 decisions reconciled: Q2 helper
  distribution and Q3 surface order are resolved by the implemented
  configurable-helper/Settings+Reuniões design; Q5's 7-day audio retention
  and commitment-tracking decision was already authorized on 2026-12-16;
  Q6 remains resolved. Plan §5 now maps the corrections to source files,
  tests, dependencies, and compatibility notes. Existing user-reported
  evidence entries updated from "waiting for feedback list" to
  "corrective batch authorized."
- **Decisions / blockers:** Q1/Q4 remain separate machine-specific
  feasibility gates for live capture/STT (`015-02`–`015-07`); they do not
  block the UI corrective pass. Q7 is the one remaining decision that
  affects this pass: how to communicate a saved-prompt list load failure
  after removing the rejected inline message. Plan proposes a concise
  toast + retryable unavailable state (recommended) versus silent failure.
  Implementation is authorized, but waits for this narrow UX decision
  before touching the picker error path.
- **Verification:** Plan/execution/history/registry documentation updated;
  no source code changed and no tests/build run in this checkpoint.
- **Next action:** Owner answers Q7. Then implement tasks `015-25`–`015-30`
  with focused checks; leave live capture spikes gated separately.

## 2026-12-17 — Q7 resolved; corrective implementation started

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Owner selected the discrete toast plus retry
  behavior for saved-prompt load failures. The authorized implementation
  batch `015-25`–`015-30` has started.
- **Completed since prior entry:** Q7 closed in the plan and execution
  criteria. Source review confirmed the capture Settings UI
  (`meeting-capture/ui/settings.tsx`) and the daily project view
  (`meeting-capture/ui/panel.tsx`) are separate surfaces; task `015-29`
  now names both rather than describing a nonexistent daily-panel Settings
  block. UI work is split across the scheduled prompts, saved prompts, and
  meeting-capture surface files.
- **Decisions / blockers:** No product decision remains open for
  `015-25`–`015-30`. Live capture spikes `015-02`–`015-07` remain gated on
  owner-machine evidence and are outside this corrective pass.
- **Verification:** Repository source/contracts and `DESIGN.md` inspected;
  no final checks run yet. Focused tests are assigned per surface and will
  be run after each lane; final project checks run after all writers are
  reconciled.
- **Next action:** Complete the three UI implementation lanes, reconcile
  shared translations/styles, then run settled typecheck, full tests, GUI
  build, and diff validation. Desktop visual validation remains owner-run.

## 2026-12-17 — Corrective UI implementation and settled verification

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Tasks `015-25`–`015-30` are implemented and passed
  settled automated checks. The overall update remains in progress because
  Desktop validation and the previously recorded machine-specific/live
  capability gates remain open.
- **Completed since prior entry:** Scheduled prompt load failures now
  distinguish an unavailable library from a valid empty one, trigger a
  toast, disable the picker, and expose retry; create/edit copy, scrolling,
  responsive fields, and the tag hint were corrected. Saved-prompt
  title/tag fields use the responsive 70/30 row, filter alignment is shared
  across both prompt panels, Portuguese labels read “Etiquetas”, and Usar
  matches Editar's host button variant/size. Capture Settings and the
  separate daily Reuniões panel now use grouped sections with subtle
  host-token dividers. README and update records were synchronized.
- **Decisions / blockers:** Source inspection found no reproducible IPC
  signature mismatch. The main service's former “missing library → `[]`”
  ambiguity is corrected, but this does not establish the cause of the
  owner's Desktop exception; its root cause remains unknown. No Desktop
  visual/runtime validation was performed. Live-capture spikes
  `015-02`–`015-07` remain separate gates.
- **Verification:** Focused runs: `npm test -- tests/meeting-capture-scheduled-ref.test.ts`
  exit 0 (14 tests); `npm test -- tests/scheduled-prompts-ui.test.ts`
  exit 0 (32 tests); `npm test -- tests/reusable-prompts-ui.test.ts`
  exit 0 (27 tests); `npm test -- tests/meeting-capture-ui.test.ts`
  exit 0 (2 tests); `npm test -- tests/i18n.test.ts` exit 0 (32 tests).
  Settled checks: `npm test` exit 0 (55 files, 614 passed, 1 skipped);
  `npm run typecheck` exit 0; `npm run build:gui` exit 0 (487.15 kB
  bundle); `git diff --check` exit 0. Desktop manual cases remain
  unverified.
- **Next action:** Owner validates `015-25`–`015-30` in Desktop. Continue
  only the separate gates recorded in the plan; no commit or installation
  was performed.

## 2026-12-17 — Owner reports corrective UI looks almost unchanged

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** After reviewing the previous corrective result, the
  owner said “quase tudo igual”. The existing acceptance decisions still
  stand; the owner-observable visual result did not meet the request.
- **Completed since prior entry:** Started a second, focused UI review on
  scheduled/saved prompt surfaces and on capture Settings/daily-panel
  grouping. Each lane is comparing the prior source changes with the original
  implementation and will strengthen the actual visual hierarchy where the
  previous changes were too subtle.
- **Decisions / blockers:** No new product decision was introduced.
  `DESIGN.md` remains normative; no install, commit, or external action is
  authorized. Desktop screenshots/rendering are not available to the
  implementation lanes, so the final rendered result still requires owner
  validation.
- **Verification:** Previous settled automated checks are recorded above;
  this follow-up has not yet run its focused checks.
- **Next action:** Reconcile both visual lanes, run focused and settled
  project checks, record the exact results, then ask the owner to review the
  updated Desktop UI.

## 2026-12-17 — Visual rework direction confirmed

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** The visual rework is active in two non-overlapping
  lanes.
- **Completed since prior entry:** The capture/panel lane found that the
  previous change mainly converted wrappers to sections and added only a
  subtle top divider. Its revised direction is visibly distinct,
  single-layer host-surface groups with consistent padding; the inner
  per-person card treatment will be removed to prevent nested cards.
  The prompt-surface lane found the shared filter track remained capped at
  220 px, making the previous alignment adjustment nearly equivalent in
  practice; it is adding focused regression assertions before revising the
  visual treatment.
- **Decisions / blockers:** Preserve the existing requests and behavior;
  follow `DESIGN.md` and use host tokens, without palette or chrome
  invention. No Desktop rendering is available in this environment.
- **Verification:** The lanes are adding RED tests before implementation;
  no follow-up focused run has completed yet.
- **Next action:** Reconcile each lane's tests and source changes, then run
  settled verification and request owner validation in Desktop.

## 2026-12-17 — Visual corrective follow-up reconciled

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** The second visual pass is implemented and the
  settled automated checks pass. The owner-observable Desktop result still
  needs owner validation; the prior report that the interface looked almost
  unchanged is not treated as resolved by source inspection alone.
- **Completed since prior entry:** Scheduled chat and saved-prompt selection
  are now semantic bordered fieldset groups with localized legends. The
  saved-prompt editor gives its main text area more writing space and uses
  simple dividers between content and variable guidance. Capture Settings
  and daily-panel groups now use a clearer single-layer surface/border,
  uniform padding, and heading/content spacing; per-person details no longer
  add nested cards. `Use`/`Edit` already shared the same host variant and
  compact size in the starting source; regression assertions now protect the
  visual parity and distinct handlers. README and update records are
  synchronized.
- **Decisions / blockers:** No labels, stored data, callbacks, or interaction
  behavior changed. `DESIGN.md` remains normative. Desktop rendering is not
  available to this session; owner validation remains outstanding. The
  reported picker-load exception still has no established root cause.
- **Verification:** `npm test -- tests/scheduled-prompts-ui.test.ts
  tests/reusable-prompts-ui.test.ts` — RED before UI edits (exit 1; 2 new
  failures, 59 passed), GREEN after (exit 0; 61 passed).
  `npm test -- tests/meeting-capture-ui.test.ts` — RED before UI edits
  (exit 1; 2 expected failures), GREEN after (exit 0; 2 passed).
  Settled: `npm test` (exit 0; 55 files, 616 passed, 1 skipped),
  `npm run typecheck` (exit 0), `npm run build:gui` (exit 0; 487.79 kB),
  `git diff --check` (exit 0). Generated `dist/gui-experimental.cjs`
  restored after build.
- **Next action:** Owner reviews the updated Desktop surfaces, including
  narrow layouts and the distinct Use/Edit actions, and reports any
  remaining visual gap. Keep separate live-capture gates open.

## 2026-12-17 — Saved-prompt initialization retry follow-up

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Code-side gaps in initialization retry and failure
  diagnostics are addressed. The reported Desktop failure's root cause is
  still unknown, and Desktop validation remains open.
- **Completed since prior entry:** Scheduled Prompts now creates a lazy
  saved-prompt library proxy. Concurrent requests share initialization; a
  failed initialization is not cached, so the next picker retry attempts
  loading again. The failure is rethrown to the existing toast/retry path and
  only a sanitized error code/type is written to the Desktop log for
  initialization and list failures. Tests now cover retry/coalescing,
  diagnostic sanitization, and listing a real prompt from the shared
  temporary `userData` store through the scheduled service.
- **Decisions / blockers:** This closes the code-side retry gap but does not
  prove that initialization failure caused the owner's Desktop report. If the
  issue persists during manual validation, use the sanitized warning and the
  Desktop reproduction to continue diagnosis. No install, commit, or external
  action was performed.
- **Verification:** `npm test -- tests/scheduled-prompts-main.test.ts` —
  initial RED (exit 1; 3 missing-seam failures, 36 passed), then a second RED
  (exit 1; no list-diagnostic call, 39 passed), a third RED
  (exit 1; `read-failed` was reduced to generic `Error`, 39 passed), and
  final GREEN (exit 0; 40 passed). Earlier focused settled command covering
  scheduled main/service/UI and prompt store — exit 0 (4 files; 97 passed,
  1 skipped). `npm run typecheck` initially failed on a readonly-tag test
  fixture (TS2322); after correcting the fixture, the final run passed
  (exit 0). Final: `npm test` — exit 0 (55 files, 620 passed, 1 skipped);
  `npm run build:gui` — exit 0 (488.55 kB); `git diff --check` — exit 0.
  Generated bundle restored.
- **Next action:** Owner validates in Desktop: open the scheduled editor,
  confirm saved prompts load, select/save/reopen a prompt, and force/retry a
  failed load if reproducible; then review the remaining visual criteria.
  Report any failure and its sanitized warning code. Keep live-capture gates
  separate.
