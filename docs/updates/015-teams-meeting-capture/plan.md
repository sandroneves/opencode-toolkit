# Update Plan — 015: Teams Meeting Capture and Daily Project Panel

## Update status

- **ID:** `015`
- **Status:** `in_progress`
- **Created:** `2026-12-16`
- **Last updated:** `2026-12-17`
- **Situation:** Owner declared the current Desktop feedback batch complete
  and authorized the corrective pass. Conceptual scope and technical
  sequencing for `015-25`–`015-30` are closed; Q7 is resolved (no inline
  load-error text, use a discrete toast plus a retry action/state).
  Initial implementation and settled automated checks passed, but the owner
  reported the resulting interface looked almost unchanged. A second visual
  corrective pass has made the prompt and capture/panel groupings more
  perceptible. A code-side follow-up makes saved-prompt library initialization
  lazy and retryable, coalesces concurrent requests, and records sanitized
  diagnostics for initialization and list failures; automated checks pass,
  while Desktop validation remains open. This does not establish the root
  cause of the originally reported Desktop picker failure.
  Source inspection mapped `015-29` to the capture Settings component and the
  separate daily Reuniões side-panel component; there is no daily-panel
  Settings block.
- **Next action:** Owner validates saved-prompt loading/retry and the updated
  UI in Desktop, then reports any remaining gaps; keep the UI acceptance
  criteria open until observed.
  Continue only the separately gated live-capture work when its prerequisites
  are available.
- **Dedicated session title:** `Atualização 015 - Captura Teams e Painel Diário - Em andamento`
  (use the [label for the current status](../README.md#dedicated-session-title))
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** Patterns reused from
  [013 — OpenCode Storage Monitor and Cleanup](013-opencode-storage-monitor-cleanup/plan.md)
  (background jobs, caps/audit, file hygiene),
  [005 — Reusable Prompt Library](005-reusable-prompt-library/plan.md)
  (owner-editable Markdown prompt templates and the confined file store in
  `src/reusable-prompts/store.ts`), and the scheduled-prompts/quota machinery
  (`src/scheduled-prompts/`, `src/provider-usage/`) for idle-only,
  quota-aware artifact generation. No dedicated spec exists yet; this update
  is the origin. A `spec/` document is created only if the design stabilizes
  beyond this plan (task `015-19` decides).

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

The owner (a tech lead, working inside a client's Microsoft Teams tenant)
asked on 2026-12-16 to validate and then plan a new Toolkit feature. In
substance, from the discussion (voice-dictated; corrected by the owner where
the first interpretation was wrong):

1. **Automatic meeting capture.** With OpenCode open on the machine, the
   plugin should capture meetings without the owner having to remember to
   press record. The owner explicitly accepts that capture lives only while
   OpenCode is open.
2. **Identify who is speaking.** The owner challenged the first feasibility
   assessment ("isn't it possible to identify on the Teams screen who is
   talking?") — the active-speaker tile/name on screen is a legitimate
   identification source, not only audio diarization.
3. **Automatic start from Teams.** The owner likewise asked whether a Teams
   call starting can be identified on screen, rather than relying on process
   presence alone.
4. **Screen capture is core, not optional.** In process-detailing calls the
   key user (or the owner) shows their screen and executes the process
   manually; literal screen prints are needed to document the detailed
   step-by-step. The owner further explained that passwords are never typed
   or left visible during calls — that premise is recorded as context in §3,
   not used as a safety mechanism.
5. **Daily accompaniment of developers.** The owner runs frequent meetings
   with developers and client alignment meetings. What matters daily is a
   1–2 line summary per developer: what was done, what is in progress, what
   is pending/attention-worthy — instead of manual notes.
6. **A focused panel/modal per project.** The owner described a visual panel
   gathering client/project information, a productivity view, the project's
   continuous history, and an easy daily summary. The owner's existing
   daily-note format is: *Feito* (done) / *Em andamento* (in progress) /
   *Pontos de atenção* (attention points) / *À Fazer* (to do).
7. **Per-project history.** Meeting records should accumulate in a folder per
   project so past meetings can be retrieved and later meetings can build on
   them (including tracking each person's stated activities and commitments
   over time).
8. **Generated artifacts from owner-defined prompts.** At the end of a
   meeting, a user-defined prompt generates the meeting artifact(s): the
   detailed minutes ("ata") and a step-by-step process map; possibly other
   forms by meeting purpose.
9. **Prompt library as the single source (added 2026-12-16 during plan
   review).** The owner supplied an example of the desired generated
   document — a technical-procedure artifact with numbered sections,
   evidence/reference tables, explicit criteria (including a regression
   criterion), a step-by-step with code blocks and expected results,
   alternatives, a test-script table, technical considerations,
   publication/rollback guidance, an explicit "models, not executed"
   disclaimer, and references — and asked that this model be convertible
   into a prompt saved in Reusable Prompts and used from there. The owner
   also proposed that Scheduled Prompts point to Reusable Prompts by
   reference instead of storing prompt text inside each scheduled task.
   Disposition: decision D11 and open question Q6 (§3). The example's
   client content is not reproduced in these records; only its document
   anatomy is used, as a seed-template structure. **Owner decision
   (2026-12-16, later the same day): the scheduled-prompt reference
   refactor is included in this update's scope** (not deferred), scheduled
   prompts stop storing their own prompt text and reference a saved
   library prompt instead, and the library's user-facing name becomes
   **"Prompts salvos" / "Saved prompts"** (the menu label already uses it,
   `src/i18n.ts:6,34`; panel/command wording still says "reusable",
   `:505,510` — unification is task `015-24`). Internal module/storage
   identifiers (`reusable-prompts/`, i18n keys, `.md` format) do not change.

Open points from the original request that discussion settled or reframed:
"sincerity evaluation" of people was challenged on scientific and LGPD
grounds during validation and is replaced (subject to plan approval) by
evidence-based commitment tracking across meetings — commitments made,
deadlines, completions, and decision changes, always grounded in artifacts.
Garble-dictated terms were interpreted as voice transcription, speaker
identification (diarization), and generated artifacts (minutes/process
documents).

Sensitive client details from the owner's working example (names, accounts,
paths, credential locations) are deliberately **not** reproduced in these
records.

### Objective

Let a tech lead working in Microsoft Teams run meetings without manual
capture or note-taking, and convert each meeting into trustworthy,
retrievable project records: an attributed transcript, a minutes artifact,
a step-by-step process document with screen prints when a process was shown,
and a daily register entry in the owner's existing format — accumulated per
project in a folder the Toolkit panel can present as today's status, open
commitments, and project timeline.

### Scope

- Included (tasks in `execution.md`):
  - Phase-gated feasibility spikes on the owner's machine for every
    unproven capability (§4, tasks `015-02`–`015-07`), with recorded
    pass/fail evidence and fallbacks.
  - Automatic arming/recording around Microsoft Teams calls while OpenCode
    Desktop is open, driven by Teams window/UI state (spike-chosen signal),
    with a visible recording indicator and one-action pause/stop.
  - Window-scoped screen capture (Teams window when receiving a share; the
    shared window/screen when the owner presents, after a one-click confirm),
    reduced locally to **settled keyframes** aligned to narration timestamps;
    no continuous-video retention.
  - Two-track audio capture (local microphone + system-audio loopback) via
    an external helper process, supervised by the plugin.
  - Local batch speech-to-text (pt-BR) with segment timestamps; speaker
    attribution primarily from Teams UI signals (live captions and/or
    participant-tile state, spike-chosen), microphone track identifying the
    local user, audio diarization only as a provisional cross-check/fallback;
    human-confirmed speaker mapping before artifacts are treated as final.
  - Owner-editable prompt templates per meeting type — seeds for *daily
    accompaniment*, *detailed minutes*, and *process step-by-step* (with
    prints) — generating artifacts through the existing session-prompt path
    with idle-only and quota-pause guards, map-reduce chunking for long
    meetings, and timestamp citations into the transcript.
  - Per-project meeting store under the plugin's bounded data root
    (`userData/opencode-toolkit/meetings/<projectKey>/`), reusing the
    reusable-prompts file-store hygiene; audio retention short and
    configurable; transcripts/artifacts retained as the long-lived record.
  - A project panel surface (Settings section + project panel view) showing:
    today's daily register per person, open commitments aging across days,
    meeting history timeline, and an owner-maintained client/project context
    card; plus capture settings (helper paths, devices, retention, templates,
    provider/egress notice).
  - Weekly synthesis composed from daily registers (same register format),
    as a generated artifact — no external sending.
  - Scheduled Prompts stop storing prompt text: a scheduled task references
    a saved library prompt by `id` (plus per-task variable values), resolves
    it at dispatch time with a per-run snapshot, and pauses with a repair
    path on a dangling reference; legacy embedded-text tasks keep working
    with an optional convert action (tasks `015-21`–`015-23`, decision D11).
  - User-facing rename of the reusable-prompt library to **Prompts salvos /
    Saved prompts** across surfaces and locales (task `015-24`); internal
    identifiers and storage format unchanged.
- Excluded:
  - Any capture while OpenCode is closed; Windows service/tray/daemon or
    autostart registration.
  - Microsoft Graph / Teams bot / transcript APIs (tenant-admin app
    registration and consent make them infeasible unilaterally in a client
    tenant; Graph is not pursued even opportunistically in V1).
  - Full-desktop continuous video recording or retaining non-keyframe frames.
  - Cloud speech-to-text, cloud vision models, or speaker-voiceprint
    enrollment by default; local VLM is explicitly not required by the MVP.
  - Sincerity, stress, personality, or truthfulness scoring of people, and
    any automated decision about a person. Commitment tracking records
    observable statements vs. later recorded progress only.
  - Zoom/Google Meet and other platforms in V1 (Teams-on-Windows only);
    generic manual recording is a possible later update, not this scope.
  - Sending artifacts anywhere (e-mail, Jira, chat) — artifacts stay in the
    local project store; sharing is the owner's manual act.
  - Installing, publishing, committing, or reloading the Desktop host as
    part of planning or spikes.

## 2. Procedure, conditions, and authorization

- Required approvals:
  - Owner approval of this plan (conceptual + technical) before spikes.
  - Explicit owner authorization to begin Phase 0 spikes, recorded in
    `history.md`. Test calls for spikes involve other people; the owner
    ensures participants in those test calls are informed that capture is
    being tested.
- Implementation gate: **Open** — the owner authorized implementation on
  2026-12-16 in this session (recorded in `history.md`). Spike evidence
  (`015-02`–`015-07`) remains outstanding and gates live-capture choices
  only, per-capability. See the
  [implementation gate](../README.md#planning-and-implementation-gate);
  this record does not restate or broaden it.
- Operations explicitly covered by the current request:
  - This validation discussion and read-only repository/web recon.
  - Creating and synchronizing these update records (`015`) and the
    registry, and renaming this dedicated session.
- Operations requiring separate approval:
  - Running the Phase 0 spikes (they execute capture/UIA/audio experiments
    on the owner's machine and may create short test recordings).
  - Any local product implementation (Phase 1+), which additionally depends
    on spike outcomes recorded as decisions before Phase 1 starts.
  - Downloading helper binaries/models (ffmpeg, Python packages, Whisper
    models, .NET UIA helper) beyond what the owner approves per spike.
  - Installing/publishing the updated plugin, committing, or pushing.
- Preconditions, environments, and rollback constraints:
  - Target environment is the owner's Windows machine with OpenCode Desktop
    open and the client Teams tenant accessible for test calls.
  - Spikes are isolated experiments: they must not modify product source;
    throwaway scripts/recordings live outside the repo or in ignored temp
    space and contain no client data beyond what a test call shows.
  - Rollback for later implementation phases is removing the
    `meeting-capture` module/registrations and deleting the meetings data
    root; no migration of existing Toolkit data is involved.

## 3. Analysis and decisions

### Current state and affected contracts

Repository recon (2026-12-16, read-only) established:

- **Two runtimes.** Server plugin (`src/index.ts`, `Plugin.define({setup})`)
  runs in the OpenCode server process (Node-like, no Electron/DOM);
  GUI plugin (`src/gui.tsx`) runs renderer + Electron **main** components
  (`src/scheduled-prompts/main.ts`, `src/reusable-prompts/main.ts`), composed
  via `src/setup.ts:44-61`. Mic/screen/Electron APIs are reachable only from
  the GUI side; the server plugin cannot capture anything.
- **Background lifetimes are proven but Desktop-bound.** A 15 s tick in
  Electron main (`src/scheduled-prompts/main.ts:320`, disposed `:440-446`)
  and a 60 s server interval (`src/storage-usage/server.ts:528-537`) run only
  while the host lives; there is no daemon/autostart precedent. The official
  plugin docs likewise sanction `setInterval` polling with cleanup.
- **Process spawning exists, long-lived supervision does not.**
  `execFile` (no shell, `windowsHide`, explicit timeouts) is used for
  `sqlite3` backup (`src/storage-usage/server.ts:44`) and provider CLIs
  (`src/provider-usage/quota-adapters.ts:355`). No `spawn`, streaming stdio,
  PID supervision, or crash-restart precedent — a recorder/watcher child
  must be built new, with cleanup killing children by tracked PID.
- **Persistence mechanisms available.** Host KV storage `ctx.storage`
  (optional, in-memory fallback; `src/storage-usage/server.ts:58-61`);
  main-process schema storage `ctx.storage.store`
  (`src/scheduled-prompts/main.ts:475`); and real files under Electron
  `userData` with the reusable-prompts store (`src/reusable-prompts/store.ts`:
  absolute-path + boundary confinement with `realpath`/`lstat` checks,
  serialized mutations, atomic write-temp-then-rename). Per-project folders
  are plausible via that store rooted at
  `<userData>/opencode-toolkit/meetings/<projectKey>/`; project identity is
  available via `ctx.client.project.list()` / `session.project.worktree`
  (`src/gui.tsx:896-930`). No per-project keying exists today.
- **LLM generation path.** Artifact generation can reuse the scheduled
  dispatch: text-only `session.prompt` (`src/scheduled-prompts/core.ts:178-205`),
  idle-only gating by session-tree inspection (`main.ts:81-132`), and the
  provider quota pause (`failoverPrepareScheduled`, decision at
  `src/provider-usage/server.ts:367-383`). There is no attachment/multimodal
  path in this dispatch — transcripts travel as text; screen prints are
  referenced by path/timestamp, not sent as images, in V1. Today scheduled
  tasks embed their prompt text (`ScheduledTask.prompt`,
  `src/scheduled-prompts/types.ts:17`) and `RunRecord` stores no prompt
  snapshot (`types.ts:6-12`), while reusable-prompt records already carry
  `id` + `revision` (`src/reusable-prompts/store.ts:41-43`) — the identity
  a reference-by-id design needs (see D11).
- **Job pattern.** The storage backup's fire-and-forget cancellable job with
  progress polling (`src/storage-usage/server.ts:347-409`, GUI poll at
  `src/gui.tsx:263-277`) is the reusable shape for transcription/generation
  jobs. Weekly cleanup caps/audit (`src/storage-usage/schedule.ts:23-26,54-95`)
  is the precedent for retention policies.
- **GUI surfaces.** `SettingsPage` id `"toolkit"` composes sections
  (`src/gui.tsx:740-802`); side `Panel`, `ComposerPill`, menu items and
  host dialogs/toasts exist (`:803-1083`). DESIGN.md requires host controls
  and `SettingsLayout` first, host theme tokens only (no literal fallbacks),
  localized labels including aria, and explicit loading/empty/error/stale
  states. No folder-picker API exists — native text inputs with server
  validation are the precedent (`src/storage-usage/ui/storage-settings.tsx`;
  DESIGN.md:201).
- **Dependencies.** `@opencode/plugin@2.5.1`, `@opencode/client@2.5.1`,
  `solid-js`; no `engines` field; scripts are `test`, `typecheck`,
  `build:gui` only (`package.json:13-22`). There is **no** audio, screen,
  transcription, or OS-permission code anywhere in `src/` today, and the
  pinned `electron.d.ts` shim declares only `app.getPath("userData")` —
  whether the plugin main context exposes `desktopCapturer` is unverified
  and is spike `015-05`'s first question.

External feasibility recon (2026-12-16, official docs first) established:

- The plugin server docs list **no** audio/screen/process APIs (an
  unverified negative — absence, not a documented prohibition); the working
  model is *plugin as supervisor, capture/STT/diarization in external
  helper processes spawned by absolute path*, consistent with the repo's
  own `execFile` usage.
- **Two audio tracks are required** on Teams/Zoom-style calls: remote voices
  arrive via speakers, so mic-only captures bleed. Stock ffmpeg has no
  native WASAPI loopback in stable builds (upstream trac #9408); options are
  a Python WASAPI sidecar, a loopback DirectShow filter, or a virtual cable
  (driver install, device-switch fragility — last resort). Bluetooth
  headsets commonly drop to HFP quality when the mic opens.
- **Local STT is viable batch-first.** faster-whisper (official README:
  same Whisper accuracy, Silero VAD, word timestamps, CPU int8 workable,
  GPU much faster) or whisper.cpp (no-Python native binary). No official
  pt-BR WER benchmark was verified during recon — the spike measures the
  owner's own calls with large-v3/turbo-class models.
- **Speaker identification has three local routes**, in preferred order:
  (1) Teams UIA — live captions expose speaker-attributed text controls on
  Windows per a community recorder project (author-claimed, fake-tree
  tests); participant-tile "speaking" state is measured on macOS (Teams
  26289, ~2 Hz sampling, 25–40% double-highlight samples) and only inferred
  for Windows (Chromium exposes DOM classes as UIA `ClassName`; cold-tree
  behavior on Windows is unproven — Chrome 138 made native UIA default).
  (2) Audio diarization (sherpa-onnx offline: pyannote-segmentation ONNX +
  speaker embeddings, CPU, no HF gate; pyannote proper is HF-gated) —
  outputs clusters, not identities, and needs the mic track + manual mapping.
  (3) Visual border + OCR (Tesseract `por`) — brittle fallback only.
  Graph Communications/transcript APIs require tenant-admin toggles and
  consent that default **off**, plus in-tenant app registration for
  meeting-scoped consent — infeasible for an external consultant acting alone.
- **Call-start detection:** window-title-only detection is refuted by
  measurement (titles churn on navigation; pre-join vs joined differ only
  by localized phrasing). Reliable markers are UIA content
  (`hangup-button`, `call-duration-custom` elapsed timer, microphone/roster/
  share controls), polled with targeted finds (full-tree walks can take
  seconds) and a 10–30 s end-debounce for back-to-back meetings. Calendar
  signals say *scheduled*, not *joined* — arm-only, and Graph `Calendars.Read`
  user-consentability is tenant-dependent.
- **Window-scoped capture (Windows/Node/Electron):** Electron
  `desktopCapturer` window sources joined to HWND are the primary path;
  ffmpeg ≥8.1 `gfxcapture` by `hwnd=` is the fallback; `gdigrab` by title is
  to be avoided (title churn, black frames on HW-accelerated WebView2).
  While the owner presents, Teams shows a minimized presenter window — the
  capture target must switch to the shared window/screen; Teams exposes no
  API for which HWND was picked, so detection + one-click confirm is the UX.
- **Keyframe extraction without a vision model is feasible:** 1 fps
  sampling, mean-abs-diff vs. last *accepted* frame, accept only changes
  that persist ("settled" frame), align to the transcript segment active at
  that timestamp (narrator announces a step ~1–3 s before performing it),
  human confirmation from a thumbnail strip. Estimated keyframe-only storage
  ~10–140 MB/h vs ~0.5–1.4 GB/h for retained 1 fps JPEG (spike `015-07`
  replaces estimates with measurements).
- **Artifact generation** via `session.prompt`/experimental text generation
  is the best-supported piece; long meetings need map-reduce chunking and
  mandatory timestamp citations as the hallucination brake. With a cloud
  provider the transcript leaves the machine — that egress must be visible
  in settings and off by default is *not* assumed (the configured provider
  is the owner's choice, disclosed in UI).
- **LGPD/consent constraints (engineering input, not legal advice):** voice
  linked to a person is personal data; voiceprints are sensitive biometric
  data. Defensible design: visible recording indicator, notice to
  participants, short rolling buffers that commit only on confirmed call
  state ("listening" ≠ "storing"), no voiceprint enrollment by default,
  short audio retention with transcripts as the long-lived record, local
  storage only, and artifact outputs framed as commitment records — never
  truthfulness scores (voice-stress/deception inference is scientifically
  unsupported; automated decisions about people attract LGPD art. 20 review).

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| D1. Teams-on-Windows only in V1 | Generic recorder for all platforms | Owner's daily context is Teams in a client tenant; platform-specific UI signals (UIA) are the accuracy source. Zoom/Meet would need their own spikes — deferred to a follow-up update. |
| D2. Plugin supervises; capture runs in GUI main + external helpers | Server-plugin capture; renderer `getUserMedia` | Server has no Electron/mic/screen access (repo recon). Renderer media is tied to mounted GUI lifetime. GUI main owns lifecycle, retries, and `ctx.onCleanup` child-kill; helpers are spawned by configured absolute path (sqlite3 precedent), each capability gated individually when its helper is missing. |
| D3. Speaker ID primary = Teams UIA (captions and/or tile state), spike-gated | Audio diarization primary; visual+OCR primary; Graph API | Captions/tiles give names directly and are layout-independent; diarization gives nameless clusters; OCR is brittle on small translucent labels; Graph needs tenant-admin action infeasible unilaterally. Spike `015-03` picks the primary with ground truth; the others remain fallbacks in that order. |
| D4. Auto-start = UIA content markers + end-debounce; no calendar in V1 | Title/process detection; calendar-triggered | Title-only is refuted; process presence is all-day. Content markers distinguish lobby from joined call. Calendar adds a tenant-consent story for an "armed" signal only — deferred. |
| D5. Window-scoped capture, settled keyframes only, no retained video | Full-desktop video; 1 fps retention | Process prints are the deliverable; window scope limits incidental capture, keyframes cut storage ~10×, and the rolling buffer is deleted after diffing. Presenter-mode target switch needs one-click user confirm (no Teams API for the picked HWND). |
| D6. Local batch STT (faster-whisper or whisper.cpp, spike-chosen) | Cloud STT; realtime captions-only pipeline | Batch fits post-meeting artifact generation, keeps audio on-machine, and reuses the cancellable-job pattern. Realtime chunked captions are a later add-on (silence-hallucination risk without VAD). |
| D7. Artifacts via existing text-only session dispatch + idle/quota guards; map-reduce + timestamp citations; templates owner-editable per meeting type **as Reusable Prompts referenced by id** (D11) | New provider-specific generation path; images sent to a vision model; a second template store inside meeting-capture | Reuses proven quota-pause/idle-only behavior; prints are referenced by timestamp/path. Drafts stay *provisional* until the speaker mapping is human-confirmed. Templates live only in the Reusable Prompts library — meeting-capture stores references, never copies (D11). |
| D11. Reusable Prompts library is the single source of truth for prompt text; scheduled tasks and capture jobs reference prompts by `id` (+ `revision` snapshot per run) instead of embedding text | Keep embedded prompt text per scheduled task (current, `types.ts:17`) | One edit propagates to manual composer use, schedules, and meeting artifacts — the owner's stated goal. Costs and safeguards: delete/rename leaving a dangling reference ⇒ task pauses with reason and a repair picker (reusing the quota-pause pattern), never silent failure; silent content change ⇒ the resolved text/revision is snapshotted into each run record for audit; legacy embedded tasks keep working unchanged, with an optional later "convert to reusable" action. **Sequencing (owner decision 2026-12-16):** the scheduled-side refactor is **included in this update's scope** (tasks `015-21`–`015-23`), resolving Q6 in favor of inclusion. Coordination constraint recorded, not a deferral: 014 is actively changing the same scheduled types/editor, so Phase 1B tasks start only once 014's scheduled-model changes are settled in the tree; capture-side referencing (`015-15`) reuses the same resolution mechanism. |
| D8. "Sincerity" evaluation rejected; commitment tracking instead | Build sincerity/stress scoring; drop people-tracking entirely | Deception inference from voice/text has no scientific basis and creates LGPD/behavioral harms. The owner's actual daily need — per-developer done/in-progress/to-do and attention points, accumulated across days — is observable and is exactly what the daily register + panel provide. **Subject to plan approval.** |
| D9. Store under `userData/opencode-toolkit/meetings/<projectKey>/`; audio short-retention, transcripts/artifacts long-lived; `ctx.storage` holds only a small index | Meeting folders inside each project workspace; audio retained indefinitely | Bounded store reuses confinement/atomic-write hygiene and keeps client material out of repos by default. Trade-off: records don't travel with a cloned workspace — accepted for V1, revisit if the owner wants export. Proposal: audio deleted N days after artifacts are confirmed (default 7, configurable) — owner confirms at approval. |
| D10. Passwords-never-on-screen is owner context, not a mechanism | Treat screen capture as credential-risky and exclude screens | Owner states passwords are never typed/visible in these calls. Design still minimizes exposure (window scope, keyframes only, local storage), but the feature does not depend on redaction machinery in V1. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Windows UIA tree is cold/thin until assistive tech wakes Chromium; caption/tile markers absent or different in pt-BR new Teams | Primary speaker-ID and auto-start signals fail | Spike `015-02` (cold dump across lobby→joined→captions→share→leave) and `015-03` (ground-truth attribution ≥90% or captions path clean) gate Phase 1; fallbacks in D3 order (diarization + manual mapping) keep the feature viable degraded. |
| Plugin main context may not expose `desktopCapturer` (pinned shim declares only `userData`) | Window capture unavailable from plugin code | Spike `015-05` settles exposure first; fallback is ffmpeg `gfxcapture hwnd=` helper (D2), at higher supervision cost. |
| WASAPI loopback requires a sidecar/driver whose behavior varies per machine; Bluetooth HFP quality collapse | System-audio track missing/garbled; remote speech unintelligible | Spike `015-04` on the owner's actual devices; device selection in settings; capability gated with a visible reason when no loopback source exists (mic-only degraded mode). |
| Speaker misattribution feeding people-records | Wrong person credited with commitments — the highest-trust risk | Artifacts provisional until human-confirmed mapping; UIA+diarization disagreement surfaces as "unconfirmed"; panel shows attribution source. |
| Silent/false auto-start records personal/non-meeting audio | Privacy harm, trust loss | Rolling buffer commits only on confirmed call markers; visible indicator; one-action pause/stop/discard; 10–30 s end-debounce. |
| Orphaned helper processes after Desktop/plugin shutdown | Recorder keeps running unattended | Tracked PIDs; `ctx.onCleanup` kills children; `windowsHide`; no detached processes without explicit PID registry (toolkit-global rule from recon). |
| Model/helper downloads (Whisper weights, Python/.NET helpers) blocked or heavy on a corporate machine | STT/UIA/audio capabilities unavailable | Helpers discovered by configured absolute paths (sqlite3 precedent); settings show per-capability health; spikes record exact install footprint before Phase 1 commits to an engine. |
| Cloud LLM egress of transcripts (and citation of keyframes) from a client tenant | Client-data exposure beyond the machine | Settings disclose the configured provider/model used for generation; local-only STT by default; no external sending of artifacts. Tenant policy check remains the owner's responsibility before real client use. |
| Quota exhaustion mid-generation | Artifacts delayed/partial | Reuse scheduled quota-pause semantics: pause with reason, resume without replay; map-reduce chunks are individually resumable. |
| Scope creep into generic monitoring | Chilling effect in measured meetings; legal exposure | Indicator + notice by design; commitment records only (D8); no voiceprints; retention caps with audit precedent from storage-usage. |

### Open questions

- **Q1 (live-capture capability gate; does not block UI corrective pass):** Spike outcomes `015-02`–`015-07`
  on the owner's machine — UIA markers present cold? attribution accuracy?
  loopback route? `desktopCapturer` exposure? STT engine/model and speed?
  keyframe recall/sizes? Owner provides test-call partners; participants in
  test calls must know capture is being tested.
- **Q2 (resolved by V1 implementation):** Helpers are owner-installed and
  discovered by configured paths; the Toolkit does not bundle or download
  them. Per-capability health reports missing/unavailable helpers.
- **Q3 (resolved by V1 implementation):** Settings configuration is placed
  in Settings → Toolkit; the project daily/history experience is a separate
  Reuniões side panel. Both surfaces are implemented.
- **Q4 (live-STT capability gate; does not block UI corrective pass):**
  Owner machine GPU presence/size — sizes STT model
  defaults and whether any local vision add-on is ever realistic. Spike
  `015-06` records it; not asked separately.
- **Q5 (resolved by owner authorization on 2026-12-16):** Audio retention
  defaults to 7 days after artifact confirmation (configurable), and
  sincerity scoring is replaced by evidence-based commitment tracking.
- **Q6 (resolved 2026-12-16 by owner decision):** D11's scheduled-side
  reference refactor is inside this update's scope (Phase 1B,
  `015-21`–`015-24`), sequenced after Update 014's scheduled-model changes
  settle in the tree. Retained here as the resolution record.
- **Q7 (resolved 2026-12-17 by owner):** Remove the inline
  “Não foi possível carregar os prompts salvos” message. On a genuine load
  failure, show a discrete toast and leave a retryable unavailable picker
  state; distinguish it from a successfully loaded empty library.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 0. Records and feasibility spikes | `015-01`–`015-07` | `015-01` records done (this plan). Spikes `015-02`–`015-07` each produce recorded pass/fail evidence on the owner's machine; every unproven capability lands on a chosen primary + fallback before Phase 1. No product source changed by spikes. |
| 1. Meeting store and contracts | `015-08`–`015-09` | Per-project store with confinement/retention and the meeting-folder layout; IPC contracts + settings model with per-capability health; unit tests for store paths/retention pass. |
| 1B. Scheduled prompts reference the prompt library | `015-21`–`015-24` | Scheduled tasks store a saved-prompt reference (not text), resolve + snapshot at dispatch, pause-with-repair on dangling references, legacy tasks untouched; library user-facing name unified to Prompts salvos/Saved prompts. Starts only after Update 014's scheduled-model changes settle. |
| 1C. Owner Desktop corrective pass | `015-25`–`015-30` | Implement the completed feedback batch: `015-25` saved-prompt picker load failure and retry feedback, `015-26` scheduled-modal heading/copy/scroll/layout, `015-27` right-edge tag-filter alignment, `015-28` saved-prompt form layout plus Etiquetas terminology, `015-29` capture Settings and daily Reuniões panel organization, and `015-30` Use/Edit button visual parity in Prompts salvos. Q7 is resolved; no task remains blocked on that choice. |
| 2. Capture supervisor | `015-10`–`015-12` | Armed→recording→processing state machine detects Calls via spike-chosen UIA markers, commits the rolling buffer only on confirmed call state, records two audio tracks + settled keyframes, switches target on presenter mode with confirm, exposes indicator/pause/stop, and provably kills helper children on cleanup (mocked tests + manual Desktop case). |
| 3. Transcription and attribution pipeline | `015-13`–`015-14` | Batch STT job (progress/cancel) yields timestamped segments; attribution fuses UIA (primary) + mic track + diarization fallback into a correctable speaker map; unconfirmed attributions stay marked provisional. |
| 4. Artifacts and daily register | `015-15`–`015-16` | Per-meeting-type templates (owner-editable) generate minutes, process-with-prints, and daily-register entries with timestamp citations via idle/quota-guarded dispatch and map-reduce for long meetings; weekly synthesis composes daily registers. |
| 5. Project panel UI | `015-17`–`015-18` | Settings section (status/devices/helpers/retention/templates/egress notice) and project panel (today per person, aging commitments, timeline, client context card, keyframe-strip confirmation) follow DESIGN.md host-control rules with loading/empty/error/stale states and localized labels. |
| 6. Documentation and settled verification | `015-19`–`015-20` | README feature section + `docs/meeting-capture.md` guide; DESIGN.md notes for any justified native-control exception; `npm test`, `npm run typecheck`, `npm run build:gui` pass at the settled state; manual Desktop validation matrix recorded as owner-run/unverified-by-agent where applicable. |

No percentage-based completion is used; each phase closes on its listed
observable criteria and the evidence recorded in `execution.md`.

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `src/meeting-capture/types.ts` (new) | Meeting/session/segment/speaker/keyframe/gallery types; meeting-type enum (`daily`, `minutes`, `process-detail`); retention + capability-health types (task `015-08`) | Pure types; spike outcomes (`015-02`–`015-07`) finalize engine-specific fields before Phase 1. |
| `src/meeting-capture/store.ts` (new) | Per-project store under `<userData>/opencode-toolkit/meetings/<projectKey>/` reusing reusable-prompts confinement/atomic-write/serialized-mutation patterns; layout `project.json` (context card), `daily/<date>.md`, `meetings/<stamp-slug>/{meta.json,audio/,frames/,transcript.segments.json,speakers.json,artifacts/}`; retention sweep with caps/audit like storage cleanup (tasks `015-08`, `015-16`) | No change to prompts store; shares its hygiene, not its root. Project key from `ctx.client.project.list()` worktree identity; unknown-project meetings land in an `inbox` bucket the panel can reassign. |
| `src/meeting-capture/contract.ts` (new) | `Ipc.define` schemas (Effect, following `src/scheduled-prompts/contract.ts:41-56`) for renderer↔main: capture state/events, pad/pause/stop/discard, device/helper health, job progress/cancel, speaker-map corrections, panel queries (`015-09`) | Request/response + small events only; media bytes never cross IPC — files on disk, metadata over IPC. |
| `src/meeting-capture/main.ts` (new) | GUI-main setup (`ctx.onCleanup`): supervisor state machine (`015-10`), UIA watcher helper spawn/poll at 1–2 s targeted finds with end-debounce, rolling audio/frame buffers with commit-on-confirm, presenter target-switch detection + confirm, tracked-PID child supervision and kill-on-dispose; frame sampler via spike-chosen route (`015-05`) | Mirrors scheduled-main lifecycle (`main.ts:440-446,510-512`) extended with child supervision (new). Registered in `src/gui.tsx` composition only after Phase 1. |
| `src/meeting-capture/scene-diff.ts` (new) | Pure settled-keyframe algorithm: downscale diff vs last accepted frame, persistence check, min-interval, timestamp alignment window (−2 s…+5 s vs narration) (task `015-12`) | Pure functions over frame descriptors/digests — unit-tested with synthetic sequences; no image bytes required by tests. |
| `src/meeting-capture/pipeline.ts` (new) | Batch STT job (progress/cancel, storage-backup pattern), VAD segmenting, optional diarization cross-check, attribution fusion + correction model (tasks `015-13`–`015-14`) | Helper engines spike-chosen (`015-04`, `015-06`); invoked by absolute path with timeouts; missing helper ⇒ capability unavailable state, job never fakes output. |
| `src/meeting-capture/artifacts.ts` (new) | Resolves per-meeting-type **Reusable Prompts by reference** (seeded library prompts; the process-detail seed carries the owner example's anatomy: header/title, diagnóstico with evidence table, critérios incl. regression criterion, numbered steps with code + expected results, alternativas, roteiro de testes table, considerações, publicação/rollback, "models, not executed" disclaimer, referências), variable substitution from meeting metadata, map-reduce chunking, dispatch through existing idle/quota-guarded session prompt, timestamp-citation assembly, provisional→confirmed lifecycle, weekly synthesis (tasks `015-15`–`015-16`) | Per D11: no second template store or editor — editing happens in the Reusable Prompts manager; each generation records the resolved prompt `id`+`revision` snapshot alongside the artifact. Reuses `failoverPrepareScheduled` quota guard and idle-only checks; drafts stored in the meeting folder, never auto-sent. |
| Helpers (external, spike-chosen paths) | UIA watcher (FlaUI/.NET or Python `uiautomation` — spike `015-02` decides), WASAPI loopback recorder (Python sidecar or ffmpeg filter — spike `015-04`), STT engine (faster-whisper or whisper.cpp — spike `015-06`); all invoked via configured absolute paths with health checks | Not committed binaries in V1 (Q2). Same trust posture as the existing `sqlite3` assumption; settings surface the resolved path + health per capability. |
| `src/gui.tsx`, `src/meeting-capture/ui/*` (new) | Settings section under the existing toolkit `SettingsPage` composition (`gui.tsx:740-802`): capture status/indicator actions, device + helper-path fields (native text inputs, DESIGN.md:201), retention, template editors, provider/egress notice. Project panel view: today-per-person, aging commitments, timeline, client context card, keyframe strip + speaker-map confirmation. Host `ctx.ui` controls/`SettingsLayout` first; device picker is the anticipated justified native-control exception, documented in DESIGN.md (tasks `015-17`–`015-18`) | Follows DESIGN.md:149,79-83,204-223,235-237 (tokens, states, localization). No host-chrome CSS hacks. |
| `src/scheduled-prompts/{types,core,main,contract}.ts` + editor UI | Task model: `prompt: string` → prompt reference (`promptId` + per-task variable values), legacy embedded text still normalized/executable; dispatch resolves the saved prompt at run time, records `id`+`revision` snapshot in `RunRecord`, dangling reference pauses with reason (existing pause machinery); editor replaces the prompt textarea with a library picker (+ convert-legacy action) (tasks `015-21`–`015-23`) | Backward-compatible schema normalization mirroring `scheduledTaskStorage` restore; internal i18n keys unchanged. Depends on Update 014's scheduled changes (tags) being settled first. |
| `src/i18n.ts` | New-label keys for capture/panel surfaces in all supported locales, English fallback; unify remaining "reusable" user-facing wording to Saved prompts/Prompts salvos (panel title, command description, empty states — menu label already renamed, `:6,34` vs `:505,510`) (task `015-24`) | Internal keys (`reusable.*`, `menu.reusablePrompts`) and storage untouched; aria labels included. |
| `src/scheduled-prompts/ui/{editor,panel}.tsx`, `src/scheduled-prompts/ui/scheduled-prompts.css`, `src/ui/prompt-surfaces.css`, `src/i18n.ts` | Corrective Scheduled Prompts modal pass (tasks `015-25`–`015-27`): repair saved-prompt listing; mode-specific headings and launcher wording; remove subtitle; bound modal height + vertical scroll; responsive paired 70/30 fields and search/picker rows; remove stray filter; align tag filter to content right edge; consistent Etiquetas label. | Keep legacy scheduled task behavior, picker references, accessibility, focus, narrow-width behavior. Q7 controls only non-inline feedback for a failed saved-prompt load; do not represent failure as empty. |
| `src/reusable-prompts/ui/{manager,prompt-card}.tsx`, `src/reusable-prompts/ui/reusable-prompts.css`, `src/i18n.ts` | Prompts salvos corrections (tasks `015-27`, `015-28`, `015-30`): right-pin tag filter; title/Etiquetas row at 70/30 in create and edit; standardize Portuguese field label; make Usar visually match Editar without changing actions. | Preserve prompt storage/schema (`tags` internally), accessibility, and existing manager behavior. |
| `src/meeting-capture/ui/{settings,panel}.tsx`, scoped styles, focused tests, `DESIGN.md` | Reorganize capture Settings and the separate daily Reuniões side panel into visibly distinct, single-layer host-surface groups with consistent title/content spacing (task `015-29`), presentation only. Remove nested person cards inside the “today” group so card boundaries do not repeat. | Keep existing values and control behavior. Follow `DESIGN.md`; no new tokens, decorative effects, or host-chrome overrides. |
| Focused tests under `tests/` | Regression coverage for saved-prompt list contract, modal states/labels/responsive layout, tag-filter alignment in both surfaces, settings grouping, and Use/Edit button parity (tasks `015-25`–`015-30`). | Mock IPC/store; no live provider or meeting capture required. Desktop appearance still needs owner validation. |
| `tests/meeting-capture-*.test.ts` (new) | Unit tests: store confinement/retention, scene-diff persistence/alignment, attribution fusion precedence, template rendering, supervisor state transitions with mocked helpers (no live provider/OS calls in CI) | Mirrors `tests/reusable-prompts-storage.test.ts` and scheduled-main test styles. Live-device/Teams behavior is spike/manual evidence, never CI. |
| `README.md`, `docs/meeting-capture.md`, `DESIGN.md` | Feature entry + section in README (mandatory for user-visible features); guide covering setup (helpers/devices), indicator/consent behavior, data layout/retention, limitations (Desktop-open-only, Teams-only, provisional-until-confirmed); DESIGN.md exception note if the device picker lands native | Documentation finalized in `015-19` against the shipped behavior, not aspirational text. |

Compatibility notes: additive only — no existing contracts change.
Server plugin (`src/index.ts`) is untouched except reusing its already
registered quota RPC. If spike `015-05` finds `desktopCapturer` unreachable
from plugin main, the capture route falls back to the ffmpeg helper without
changing contracts above (sampler is behind the supervisor boundary).

## 6. Completion boundary

- Required criteria:
  - All spike decisions recorded with evidence (Phase 0 checkpoint) before
    Phase 1 choices are frozen.
  - End-to-end on the owner's machine: a Teams daily produces a confirmed
    daily-register entry; a process-detailing call produces minutes/a
    step-by-step document with confirmed keyframe prints; records appear in
    the per-project panel (today, aging commitments, timeline).
  - No orphan helper processes after plugin/Desktop shutdown; rolling
    buffers never commit without confirmed call state.
  - Unconfirmed speaker attributions are visibly provisional in every
    artifact and panel surface.
- Required verification: automated unit tests per module (listed per task
  in `execution.md`), plus `npm run typecheck` and `npm run build:gui` at
  the settled state; user-run manual Desktop cases per task (capture
  lifecycle, presenter switch, pause/discard, panel states) recorded as
  user-reported, never agent-claimed.
- Documentation to update: `README.md` feature list + section,
  `docs/meeting-capture.md`, `DESIGN.md` exception note if triggered, and
  these update records (`execution.md` evidence, `history.md` checkpoints).
- Rollback or cutover boundary: remove the `meeting-capture` module and its
  registrations; delete `<userData>/opencode-toolkit/meetings/` if the owner
  wants the records gone. No existing data migration or cutover is involved.
- Conditions for `completed`: all required criteria above met with evidence
  in `execution.md`. Following repo precedent, the local source scope may
  close as `completed` with owner-run Desktop validation explicitly recorded
  as unverified-by-agent; it must never be described as integral or fully
  verified in that state. If the owner stops the update earlier, close as
  `cancelled` and record the remaining gaps.
