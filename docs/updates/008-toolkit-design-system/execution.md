# Execution Checklist — 008: Toolkit Plugin Design System and Visual Audit

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Complete this checklist alongside the technical plan before implementation.
This update is authorized for read-only source review and design documentation;
feature source changes are explicitly excluded.

## Phase 1: Inventory and audit

### Task 008-01: Review every Toolkit-owned UI surface

**Description:** Inventory the session Actions menu, provider usage screens,
scheduled-prompt UI, reusable-prompt UI, Settings integrations, dialogs, and
feature styles. Record evidence-backed visual and interaction findings.

**Dependencies:** None

**Files or interfaces:** `src/gui.tsx`, `src/provider-usage/ui/`,
`src/scheduled-prompts/ui/`, `src/reusable-prompts/ui/`, `src/i18n.ts`,
`tests/`, package manifests, pinned GUI API declarations.

**Acceptance criteria:**

- [x] All first-party GUI surfaces and stylesheets are listed with source paths.
- [x] Findings cover hierarchy, spacing/density, typography, host token use,
  surfaces/radii, component states, icons, localization, accessibility, and
  responsive/compact contexts.
- [x] Every finding states severity and evidence; source evidence is separated
  from user-reported and unverified runtime behavior.
- [x] Copy/localization findings are reported separately from visual findings.

**Verification:**

- [x] Read each listed source/style module; cross-check component/token names
  against the `@opencode/plugin` 2.5.1 declarations and tests.
- [x] Do not launch Desktop or claim rendered visual verification.

**User validation cases (manual):**

- [x] N/A — this phase is source audit only; no runtime behavior is changed.

**Results / evidence:**

- Read-only audit completed by the designer lane; findings reconciled against
  the repository's `src/gui.tsx`, provider usage, scheduled prompt, reusable
  prompt, and localization sources, plus the installed
  `node_modules/@opencode/plugin/dist/gui/host-apis.d.ts` for API v2.5.1.
- Findings and their dispositions are being captured in root `DESIGN.md`.
- Static source evidence only; no Desktop runtime or rendered-visual
  verification was performed.
- Direct declaration review confirmed host `Ui.Button`, `Ui.IconButton`,
  `Ui.TextInput`, and `Ui.Select` APIs, plus icon dimensions. It did not
  confirm a complete host text-size scale or exhaustive theme-variable list;
  the system must not claim either.
- Follow-up review of the current `src/gui.tsx` found additional first-party
  surfaces that were not separately named in the first audit draft: the
  composer quota pill/popover (`137–216`), bottom quota strip (`217–221`,
  `447–469`), move-session command (`254–312`), and session-location submenu
  (`347–412`). These are now separately represented in `DESIGN.md`.
- Confirmed the declaration files exist locally at
  `node_modules/@opencode/plugin/dist/gui/host-apis.d.ts` and
  `registries.d.ts`. The latter documents host-owned composer-pill framing,
  placement, focus, and dismissal; it does not establish rendered behavior in
  Desktop. Relevant UI tests were inspected for layout, icon, Settings, and
  prompt-state contracts; they do not cover every visual/accessibility finding.
- The code review confirms the existing findings for click-only tabs
  (`src/provider-usage/ui/panel.tsx:19–44`), hard-coded Portuguese accessible
  names (`src/provider-usage/ui/dashboard.tsx:227–243`), and native scheduled
  prompt confirmation (`src/scheduled-prompts/ui/register.tsx:88–97, 119–130`).

## Phase 2: Design-system definition

### Task 008-02: Define the Toolkit plugin visual system

**Description:** Create root `DESIGN.md` as the actionable source of truth for
the Toolkit plugin's UI, grounded in the audit and host component/token
contracts.

**Dependencies:** `008-01`

**Files or interfaces:** `DESIGN.md`

**Acceptance criteria:**

- [x] Document design principles and host compatibility boundaries.
- [x] Define a three-layer token policy where semantic/component aliases map to
  supported host tokens; do not invent a disconnected palette or font stack.
- [x] Specify typography, spacing/density, surfaces/borders/radii, icon usage,
  component states, accessibility, localization, and compact/responsive
  behavior.
- [x] Provide patterns for the Actions menu, panels, Settings, dialogs/forms,
  quota/analytics displays, and empty/loading/error/success states.
- [x] Include an evidence-linked audit matrix, explicit exceptions, and a
  phased adoption checklist.
- [x] State that no feature source has been refactored or runtime-tested by
  this documentation update.

**Verification:**

- [x] Cross-check every host token/component name in the document against
  pinned source or existing repository usage.
- [x] Review all links, paths, and examples; use only verifiable references.

**User validation cases (manual):**

- [x] N/A — defining the system does not change the UI. A future implementation
  plan will include runtime validation scenarios.

**Results / evidence:**

- Cross-checked the host component contracts against the locally installed
  `@opencode/plugin` 2.5.1 declarations and token spellings against Toolkit CSS
  usage. The declarations do not establish that tokens exist in all supported
  themes; the document preserves this limitation.
- Checked all inline repository paths and local Markdown links in `DESIGN.md`;
  none were missing. `git diff --check` passed for the update's documentation
  files. No automated test or Desktop visual check was run.

## Phase 3: Review and handoff

### Task 008-03: Verify the design document and close the audit

**Description:** Check the audit's completeness, token accuracy, policy
consistency, record links, and the implementation boundary.

**Dependencies:** `008-01`, `008-02`

**Files or interfaces:** `DESIGN.md`, `docs/updates/README.md`,
`docs/updates/008-toolkit-design-system/`

**Acceptance criteria:**

- [x] Every planned UI surface appears in the audit matrix or has an explicit
  `N/A` reason.
- [x] All actionable findings have a disposition: system rule, deferred
  implementation, accepted exception, or unverifiable without runtime.
- [x] The registry, plan, execution, history, and session title agree on
  completion; no UI source changes are included.

**Verification:**

- [x] `git diff --check`
- [x] Verify local paths/links and exact host token/API names.

**User validation cases (manual):**

- [x] N/A — no product behavior is changed.

**Results / evidence:**

- `DESIGN.md` local links and inline repository paths resolve; component names
  were checked against the installed GUI declarations; candidate host CSS
  variables are documented as repository usage rather than guaranteed host
  theme contracts. `git diff --check` passed for the update documentation.
- No Toolkit UI source changed. Desktop rendering, contrast measurement, and
  automated accessibility scanning remain unverified and are not claimed.

## Phase checkpoint: Audit and system

- [x] Audit evidence is complete and all specified surfaces are accounted for.
- [x] `DESIGN.md` is usable as a source of truth for future Toolkit UI changes.
- [x] The adoption boundary remains explicit; no source refactor is implied.

**Evidence and remaining work:**

- Documentation-only verification passed: repository-path/link check and
  `git diff --check`. Runtime/UI verification was not part of this update and
  remains explicitly unverified.

## Final checkpoint

- [ ] All required acceptance criteria have evidence.
- [ ] Relevant documentation and update records are synchronized.
- [ ] Remaining risks and runtime limitations are recorded.

**Completion evidence:**

- Not run.
