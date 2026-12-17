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
