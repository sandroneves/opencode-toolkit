# Update History — 008: Toolkit Plugin Design System and Visual Audit

This is a chronological continuity record. Append entries; do not rewrite
earlier entries to make later work appear to have happened sooner. Keep
credentials, prompts, transcripts, and sensitive user data out of this file.

## 2026-12-13 — Update reserved; source audit started

- **Status:** `—` → `pending`
- **Phase / situation:** Conceptual scope recorded; read-only inventory and
  design-system research are in progress. No `DESIGN.md` existed at start.
- **Completed since prior entry:** Reserved permanent update ID `008`, set the
  session title to `Atualização 008 - Design System do Toolkit - Pendente`
  (rename returned that exact title), and recorded the user request verbatim
  in `plan.md`.
- **Decisions / blockers:** Scope is the Toolkit-owned GUI; OpenCode Desktop's
  host UI/tokens are the compatibility boundary. The user authorized review
  and definition, not a visual source-code refactor. A generic design search
  returned an FAQ/landing pattern and a disconnected palette; it was judged
  irrelevant to this embedded desktop plugin and will not be adopted.
- **Verification:** No document or source implementation yet. `DESIGN.md` path
  search returned no existing file. `package.json` and `package-lock.json`
  pin `@opencode/plugin` / `@opencode/client` to `2.5.1`; source inventory
  found the GUI, provider usage, scheduled prompts, and reusable prompts
  surfaces plus four feature CSS files.
- **Next action:** Complete the full UI source audit, then finalize token and
  component rules based on the actual pinned host API.

## 2026-12-13 — Static audit complete; design-system drafting started

- **Status:** `pending` → `in_progress`
- **Phase / situation:** Read-only UI audit is complete; root `DESIGN.md` is
  being drafted. The dedicated session title is
  `Atualização 008 - Design System do Toolkit - Em andamento`.
- **Completed since prior entry:** Audited the session Actions menu, provider
  usage/analytics, scheduled-prompt panel/editor/Settings, reusable-prompt
  manager/picker/dialog/Settings, styling, and localization. Recorded evidence
  and recommendations from the designer lane; reconciled host component
  contracts against the pinned `@opencode/plugin` 2.5.1 declaration.
- **Decisions / blockers:** The host API confirms `Ui.Button`,
  `Ui.IconButton`, `Ui.TextInput`, and `Ui.Select`, but its TypeScript
  declarations do not establish a complete typography scale or exhaustive CSS
  token registry. Design rules will inherit host typography and treat any
  unverified token as unknown until checked in the actual host themes. The
  work remains documentation-only; no visual refactor was authorized.
- **Verification:** Static path/source and declaration review only. No Desktop
  launch, visual-render check, or automated test was run. The designer lane
  reported no file edits; local source remains outside this update's write
  scope.
- **Next action:** Complete and cross-check `DESIGN.md`, then run
  documentation-scope `git diff --check` and verify update-record consistency.

## 2026-12-13 — Update 008 moved to a new session

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** The audit and `DESIGN.md` draft remain in the shared
  working tree; final documentation verification has not been completed.
- **Completed since prior entry:** Created a new session at the repository
  directory, ID `ses_d8e400ee6ffeYFMNInC1QuI73u`, and verified its title as
  `Atualização 008 - Design System do Toolkit - Em andamento`. Restored the
  previous session, ID `ses_d9249355affekKMBSRf3yTCZ1m`, to the completed
  update-005 title `Atualização 005 - Biblioteca de Prompts - Concluída`.
- **Decisions / blockers:** The new 008 session is currently blank. An attempt
  to seed a handoff message was stopped by the configured shell safety rule
  before execution; that restriction was not bypassed. The user must open the
  new session and provide the handoff prompt before work continues there.
- **Verification:** `tools.opencode.session.rename` returned the exact 005 and
  008 titles. `opencode api get
  /api/session/ses_d8e400ee6ffeYFMNInC1QuI73u` returned the new session ID,
  title, and repository directory. Handoff prompt: not sent.
- **Next action:** In the new 008 session, read `AGENTS.md`,
  `docs/updates/008-toolkit-design-system/plan.md`, `execution.md`,
  `history.md`, and `DESIGN.md`; finish documentation verification without
  modifying UI source or claiming a Desktop visual review.

## 2026-12-13 — Current-source audit resumed

- **Status:** `in_progress` → `in_progress`
- **Phase / situation:** Resumed read-only analysis of the current plugin UI
  because the user clarified that the prior session was still in the code
  analysis phase. The first audit draft had not separately enumerated several
  integration surfaces.
- **Completed since prior entry:** Rechecked `src/gui.tsx`, provider usage
  tabs/dashboard, scheduled prompt registration, relevant UI tests, and the
  locally installed OpenCode GUI declarations. Added separate audit entries
  for the composer quota pill/popover, bottom quota strip, move-session command,
  and session-location submenu. Confirmed the click-only tabs, hard-coded
  Portuguese icon-button names, and `window.confirm` findings against current
  source. Updated plan, checklist, registry situation, and this record.
- **Decisions / blockers:** The pinned declaration files are present locally:
  `node_modules/@opencode/plugin/dist/gui/host-apis.d.ts` and
  `registries.d.ts`. They confirm host component contracts, including the
  composer-pill frame behavior, but do not prove rendered Desktop behavior or
  provide an exhaustive theme-token registry/text scale. No runtime or visual
  verification was performed. No feature source was changed.
- **Verification:** Read-only source/declaration/test review; no automated
  tests run. Documentation diff checks and complete reference/token
  cross-check remain open.
- **Next action:** Finish source-reference and host-contract cross-checks in
  `DESIGN.md`; then run documentation-only verification and record the
  evidence. Keep Desktop render review explicitly unverified.

## 2026-12-13 — Static audit and design documentation completed

- **Status:** `in_progress` → `completed`
- **Phase / situation:** The planned static audit, design-system document, and
  documentation-only verification are complete. Desktop visual review remains
  unverified and is outside the evidence claimed here.
- **Completed since prior entry:** Added the omitted current-source surfaces to
  the evidence matrix, reconciled the component and token claims with the
  locally installed 2.5.1 declarations and repository CSS, and synchronized
  the update registry, plan, execution checklist, and session title.
- **Decisions / blockers:** No UI source changes, tests, Desktop launch,
  rendered screenshot review, contrast measurement, or accessibility scan
  were performed. UI adoption and visual validation require a separately
  scoped follow-up.
- **Verification:** `git diff --check` passed for the 008 documentation files.
  A local-path/Markdown-link check for `DESIGN.md` found no missing references.
- **Next action:** None for the documentation-only scope. Any implementation
  or rendered Desktop review is a separate follow-up.
