# Execution — 003: Scheduled Prompt Save and GitHub Reinstall

- [x] `003-01` — Saving keeps the selected server and session across list changes; rejected writes have a separate localized message.
  - `npm.cmd test -- tests/scheduled-prompts-ui.test.ts`: reproduced the missing protections with two failing assertions, exit 1. `npm.cmd test`: 115 tests passed after the fix and locale test update, exit 0.
  - `npm.cmd run typecheck` and `npm.cmd run build:gui`: passed, exit 0.
  - Isolated headless Chrome test (`node --input-type=module`): the previous editor switched the selected chat after a search filtered it out. The corrected editor passed creation with a one-minute interval, and editing through delayed/changed session lists while preserving destination and busy policy. The harness used synthetic form data, without Desktop IPC or prompt dispatch.
- [x] `003-02` — Removed Toolkit registration, legacy directory and managed cache from active discovery; ran `opencode plugin add 'github:sandroneves/opencode-toolkit#main'` on the published revision. It failed with `git dep preparation failed`, exit 1. Restored the prior cache and configuration, reloaded, and confirmed `a23fecf` with `opencode plugin list` and `opencode plugin check`, exit 0.
- [ ] `003-03` — Verify create/edit in the Desktop host using the corrected GitHub revision and synthetic data.
