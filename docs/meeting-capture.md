# Meeting capture and daily project panel

> **Status:** Implemented in the local source tree (Updates 015 and 016). Live
> Teams capture helpers (UIA watcher, two-track audio recorder, frame
> sampler) depend on the on-machine feasibility spikes (`015-02`–`015-07`
> in the update execution record), which have **not** run yet. The native GUI
> currently exposes meeting settings and local project records but does not
> start or validate live capture helpers. Do not treat saved paths or an
> armed setting as proof that capture is available. Native GUI Desktop
> visual/runtime behavior is owner-validation pending.

## What it does

The intended future flow is: detect a Microsoft Teams call, capture local
microphone + system audio and settled screen keyframes, transcribe locally,
attribute speakers (Teams UI signals first, human confirmation before
artifacts are final), then generate artifacts through owner-editable saved
prompts (Prompts salvos): a daily register entry (Feito / Em andamento /
Pontos de atenção / À Fazer), detailed minutes, or a step-by-step process
document with screen prints. The native GUI currently manages settings and
local project records; it does not start this capture pipeline.

The native **Reuniões** side panel shows the current project's today register
per person, open commitments, and meeting timeline. Its capture-settings group
stores helper paths, STT model, retention, and saved-prompt references per
meeting type. It does not make gated capture helpers available by itself.

## Scheduled prompts reference saved prompts

Since Update 015, a scheduled task stores a **reference** to a saved prompt
(`promptRef` with per-task variable values) instead of its own prompt text.
At dispatch time the current prompt text is resolved, variables are
substituted, and the resolved `id`+`revision` is recorded in the run
history. Editing the saved prompt changes future runs. If the referenced
prompt is deleted, the task pauses with a visible reason and can be
repaired from the editor — it never sends an empty prompt. Pre-existing
tasks with embedded text keep working unchanged; the editor offers a
one-time conversion that saves the text as a new library prompt and
switches the task to a reference.

## Data layout and retention

Meeting records live only on this machine, under the host-provided Toolkit app
data directory:

```text
<App.PluginDataDir()>/meetings/<projectKey>/
  project.json                 client/project context card
  daily/<YYYY-MM-DD>.md        daily registers (appended per meeting)
  meetings/<meetingId>/        meta.json, audio/, frames/, artifacts/
```

Capture settings are persisted separately in the native
`meeting-capture.settings.v1` app store. Existing files under the former
Desktop `userData` location are not moved automatically; use the Guided import
panel for recognized Toolkit data and retain a verified backup. The standalone
scheduled-prompts source remains unavailable until its identity and schema are
verified.

Audio retention defaults to **7 days** (`retentionDays` in capture settings;
the sweep deletes audio files only — transcripts and artifacts are the
long-lived record). Artifact generation sends transcript **text** to the
provider/model configured in OpenCode; audio and frames never leave the
machine through this feature. Speaker attributions stay marked provisional
until confirmed, and no sincerity/stress scoring of people is performed —
the panel tracks commitments and recorded progress only.

## Limitations (current)

- Capture exists only while OpenCode Desktop is open; there is no Windows
  service, tray app, or autostart.
- Live UIA/audio/frame helpers are gated capabilities pending the Update
  015 spikes. The native settings fields only persist configured helper paths;
  they do not launch or validate helpers. Do not treat a saved path as proof
  that capture is available.
- Synchronous artifact dispatch currently resolves saved prompts through
  seed templates as fallback and fails the generation job with a clear
  reason when no dispatch seam is configured, rather than sending a
  transcript to an arbitrary session.
- The native app now carries locale catalogs for the meeting and prompt
  surfaces; Desktop locale loading and translated rendering have not been
  verified in the target host.
- Passwords are never part of the design: process-detailing calls are
  expected never to type or show credentials on screen (owner premise,
  Update 015 D10).
