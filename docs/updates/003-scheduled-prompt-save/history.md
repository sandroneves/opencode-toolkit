# History — 003: Scheduled Prompt Save and GitHub Reinstall

## 2026-12-12

- Opened as `in_progress`. The screenshot shows a filled create form and a generic save error; source inspection confirmed that both missing fields and IPC write failures use that message.
- GitHub `main` and the installed Toolkit point to `a23fecf`. The previous local packaging changes are uncommitted. No publication was requested.
- Reproduced the editor's destination switch in Chromium; the corrected editor kept the selected server and session and submitted the expected create and edit payloads.
- Clean GitHub install failed on the published commit with the known npm preparation error. The previous managed installation was restored and verified. The older legacy plugin directory is held outside discovery with the configuration backup in `Temp/opencode/toolkit-reinstall-33f750f8c6f34611b494798cb97aa560`.
- Situation: Editor regression verified locally. Clean install of published `a23fecf` failed; previous installation restored. Next action: repeat the clean install and verify create/edit in Desktop once the corrections reach GitHub `main`.

## 2026-12-12 — Post-update investigation

- GitHub install verified at `82baea8`; storage and idle-only fixes are local. The Desktop plugin list showed the same revision. A separate isolated `plugin add` succeeded without staging a managed cache.
- The actual storage codec rejected an undefined child session ID. An early in-memory mutation left a runnable task even though the write failed. Restore also rejected past one-time records before recovery. Local fixes cover both failure modes; no real records were read or migrated.
- An intermediate agent's shell command was rejected, not the scheduler's client call. Added pending-input checks for direct idle-only delivery without changing permissions. Next: verify saving and retention in Desktop after publication.
