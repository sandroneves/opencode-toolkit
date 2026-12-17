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

- [ ] N/A — documentation-only; owner reviews the plan in this chat.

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

- [ ] Paths are confined to the meetings root (boundary/`realpath` checks
  proven by tests, including symlink-escape attempts).
- [ ] Retention deletes only audio past policy and never transcripts/artifacts.
- [ ] Atomic writes: interrupted write leaves the prior file intact (test).

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-store.test.ts` passes.
- [ ] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: after implementation in Desktop.
  Steps: create a meeting record from a test call; inspect the folder tree.
  Expected: layout matches the plan; context card editable from the panel later (`015-18`).

**Results / evidence:**

- Not run.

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

- [ ] Contracts cover every renderer↔main operation the UI tasks need; no
  media bytes in any payload.
- [ ] Invalid/legacy settings records normalize instead of throwing
  (test), mirroring scheduled-task restore behavior.

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-contract.test.ts` passes.
- [ ] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] N/A — covered by `015-17`/`015-18` Desktop cases.

**Results / evidence:**

- Not run.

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

- [ ] State transitions (lobby≠joined, back-to-back calls, discard path)
  proven by unit tests with mocked watcher events.
- [ ] Cleanup kills every spawned child PID (mock-verified) and leaves no
  poll timers; `windowsHide` on all spawns.

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-main.test.ts` passes.
- [ ] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: Desktop open with the updated plugin; Teams signed in.
  Steps: join a test call, pause, resume, stop early on a second call,
  discard a third; quit/reload the plugin mid-call.
  Expected: indicator/state matches each action; no recorder survives reload.

**Results / evidence:**

- Not run.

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

- Not run.

### Task 015-12: Settled-keyframe extraction (pure algorithm)

**Description:** Implement `src/meeting-capture/scene-diff.ts`: pure
functions computing accept/reject decisions from frame descriptors
(downscaled digests/mean-abs-diff vs. last accepted frame, persistence
check, minimum interval) and aligning accepted frames to transcript
segments (−2 s…+5 s narration window). Thresholds from spike `015-07`.

**Dependencies:** `015-07` (thresholds), Phase checkpoint

**Files or interfaces:** `src/meeting-capture/scene-diff.ts`

**Acceptance criteria:**

- [ ] Synthetic sequences (transition flash, popup, slow scroll, settled
  step) classified as specified in tests.
- [ ] Alignment assigns each accepted frame the segment active at its
  timestamp (test).

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-scene-diff.test.ts` passes.

**User validation cases (manual):**

- [ ] N/A — pure algorithm; end-to-end case lives in `015-15`.

**Results / evidence:**

- Not run.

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
- [ ] Missing-helper and timeout paths surface reasons, never empty success.

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-pipeline.test.ts` passes (mocked helper).
- [ ] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: a recorded test meeting in the store.
  Steps: run transcription from the panel; cancel once, then complete.
  Expected: progress visible; final segments match the `015-06` quality verdict.

**Results / evidence:**

- Not run.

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

- [ ] Precedence and provisional-flag rules proven by unit tests over
  synthetic source timelines (including disagreement and share-mode gaps).
- [ ] A correction propagates to all segments of the remapped cluster (test).

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-attribution.test.ts` passes.
- [ ] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: transcribed test meeting with ≥3 speakers.
  Steps: confirm/correct two speaker labels in the panel.
  Expected: artifacts afterward show confirmed names; untouched segments stay provisional.

**Results / evidence:**

- Not run.

## Phase 4: Artifacts and daily register

### Task 015-15: Artifact generation per meeting type

**Description:** Implement `src/meeting-capture/artifacts.ts`: owner-editable
Markdown templates (seeds: daily accompaniment in the owner's
Feito/Em andamento/Pontos de atenção/À Fazer structure, detailed minutes,
process step-by-step referencing keyframe prints), map-reduce chunking for
long transcripts (~30 min blocks → synthesis), dispatch via the existing
idle-only + quota-pause guarded session prompt, mandatory timestamp
citations, and provisional-until-speakers-confirmed lifecycle. Outputs land
in the meeting folder's `artifacts/`.

**Dependencies:** `015-14`, `015-12`

**Files or interfaces:** `src/meeting-capture/artifacts.ts`, `src/meeting-capture/store.ts`, scheduled/provider guard reuse (`src/scheduled-prompts/main.ts`, `src/provider-usage/server.ts`)

**Acceptance criteria:**

- [ ] Template rendering, chunking boundaries, and citation assembly proven
  by unit tests with a mocked dispatch (no live provider in CI).
- [ ] Quota-exhausted path pauses with reason and resumes without replay
  (mock-verified against the existing guard semantics).
- [ ] Generation refuses "final" status while speaker attribution is unconfirmed.

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-artifacts.test.ts` passes.
- [ ] Automated: `npm run typecheck` passes.

**User validation cases (manual):**

- [ ] Setup: confirmed test meeting (daily) and one process-detailing test call.
  Steps: generate each artifact type; edit a template seed and regenerate.
  Expected: daily entry in the owner's format; process doc lists steps with
  the confirmed prints at their narration timestamps; citations resolve.

**Results / evidence:**

- Not run.

### Task 015-16: Daily register accumulation and weekly synthesis

**Description:** Append confirmed daily entries to the project register
(`daily/<date>.md`) structured per person (Feito / Em andamento / Pontos de
atenção / À Fazer), carry still-open items visibly into subsequent days
without rewriting history, and compose the weekly synthesis artifact from
the week's registers through the same guarded generation path.

**Dependencies:** `015-15`

**Files or interfaces:** `src/meeting-capture/store.ts`, `src/meeting-capture/artifacts.ts`

**Acceptance criteria:**

- [ ] Register append is idempotent per meeting (re-run does not duplicate)
  — test.
- [ ] Open-item aging computed from register entries only (no chat state) — test.
- [ ] Weekly synthesis cites the daily entries it composes (mock-verified).

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-register.test.ts` passes.

**User validation cases (manual):**

- [ ] Setup: two days of confirmed test dailies with one carried-over item.
  Steps: open day 2 register and generate the weekly synthesis.
  Expected: carried item still listed as open; synthesis matches the daily facts.

**Results / evidence:**

- Not run.

## Phase 5: Project panel UI

### Task 015-17: Capture settings section

**Description:** Add the Settings section (existing toolkit `SettingsPage`
composition, `src/gui.tsx:740-802`) for capture: on/off + current state with
pause/stop/discard, device selection, helper path fields with health
states, retention days, template editors, and the provider/egress notice.
Host `ctx.ui` controls and `SettingsLayout` first per DESIGN.md; localized
labels; loading/empty/error/stale states.

**Dependencies:** `015-09`, `015-10`

**Files or interfaces:** `src/meeting-capture/ui/settings.tsx` (new), `src/gui.tsx`, `src/i18n.ts`, `DESIGN.md` (exception note if triggered)

**Acceptance criteria:**

- [ ] Every control binds to the `015-09` contracts; helper/device health
  shows unavailable-with-reason states (source-level test patterns mirroring
  existing settings tests).
- [ ] No literal colors or non-host tokens introduced (DESIGN.md audit).

**Verification:**

- [ ] Automated: `npx vitest run tests/meeting-capture-settings.test.ts` passes.
- [ ] Automated: `npm run build:gui` passes.

**User validation cases (manual):**

- [ ] Setup: Desktop with updated plugin, one helper path deliberately wrong.
  Steps: open Settings → Toolkit → capture section; fix the path.
  Expected: unhealthy capability flagged with reason; saving persists across reload.

**Results / evidence:**

- Not run.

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

- [ ] Automated: `npx vitest run tests/meeting-capture-panel.test.ts` passes.
- [ ] Automated: `npm run build:gui` passes.

**User validation cases (manual):**

- [ ] Setup: project store with two days of test data.
  Steps: open the panel; confirm a speaker and a keyframe; edit the context card.
  Expected: states correct; edits persist; empty-project state is explicit, not blank.

**Results / evidence:**

- Not run.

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

- [ ] README/docs match shipped behavior exactly (commands, paths, states);
  no aspirational claims.
- [ ] Doc links/anchors verified by the repo's existing checks.

**Verification:**

- [ ] Automated: `npm test` passes (documentation-adjacent suites unaffected).
- [ ] Automated: placeholder/conflict scan of touched docs clean.

**User validation cases (manual):**

- [ ] Setup: none.
  Steps: owner reads the guide cold and follows the setup section.
  Expected: setup completes without asking the author anything.

**Results / evidence:**

- Not run.

### Task 015-20: Settled verification and diff review

**Description:** After all edits are reconciled, run the full relevant
checks once at the settled state, review the final diff for scope creep,
and synchronize these records (evidence per task, risks/limitations,
completion boundary). Manual Desktop cases above are recorded as
owner-run/user-reported where the owner performed them.

**Dependencies:** `015-01`–`015-19`

**Files or interfaces:** Whole change set; `docs/updates/015-teams-meeting-capture/*`

**Acceptance criteria:**

- [ ] `npm test`, `npm run typecheck`, `npm run build:gui` pass at the
  settled state (exact outcomes recorded).
- [ ] Diff contains only `015` scope; no unrelated files changed.
- [ ] Remaining Desktop/manual validation explicitly listed as unverified-by-agent or user-reported.

**Verification:**

- [ ] Automated: `npm test` — exit status recorded.
- [ ] Automated: `npm run typecheck` — exit status recorded.
- [ ] Automated: `npm run build:gui` — exit status recorded.

**User validation cases (manual):**

- [ ] Setup: Desktop with the final build.
  Steps: the per-task manual cases (`015-10`, `015-11`, `015-13`–`015-18`).
  Expected: each case's observable result as written there.

**Results / evidence:**

- Not run.

## Final checkpoint

- [ ] All required acceptance criteria have evidence.
- [ ] Relevant documentation and update records are synchronized.
- [ ] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- Not run.
