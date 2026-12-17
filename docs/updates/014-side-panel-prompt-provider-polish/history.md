# Update History — 014: Side Panel, Prompt Surfaces, and Provider Panel Polish

This is a chronological continuity record. Append entries; do not rewrite
earlier entries to make later work appear to have happened sooner. Keep
credentials, prompts, transcripts, and sensitive user data out of this file.

## 2026-12-16 — Update created from the 013 kickoff; plan drafted pending recon verification

- **Status:** `none` → `pending`
- **Phase / situation:** Planning. Created in the Update 013 chat from the
  owner's seven UI requests, then migrated to a dedicated new chat at the
  owner's instruction. **The 013 chat keeps its title
  (`Atualização 013 - Armazenamento e Limpeza - Concluída`) and must not be
  renamed for this update.** The dedicated 014 chat title is
  `Atualização 014 - Painéis, Prompts e Provedor - Pendente`.
- **Completed since prior entry:** Reserved ID `014`; drafted `plan.md` and
  `execution.md`. Recon findings recorded in plan §3: provider launcher
  (`src/gui.tsx:858`) is the only launcher without a count description;
  header button is Toolkit's own `ui.Menu` (`label={t("menu.sessionActions")}`,
  `src/gui.tsx:984`); `PanelTab` supports custom `label(state)` renderers
  with stable-object guidance; reusable filters use a 7fr/3fr grid
  (`reusable-prompts.css:43`); scheduled tasks have no `tags` field
  (`src/scheduled-prompts/types.ts:14`); scheduled root padding is
  `clamp(12px,4%,16px)` vs reusable fixed `12px`; provider tabs already
  carry `aria-selected` + an accent underline class
  (`dashboard.css:635`) that reads too subtle; accounts render flat
  (`dashboard.tsx:198`) with the in-use badge already computed (`:323`).
- **Decisions / blockers:** Defaults recorded in plan §3 (launcher count =
  all accounts; header label via catalog strings; stable tab objects with
  label renderers; flex-pinned filters; additive optional scheduled
  `tags`; 12 px standard padding; In-use + per-provider collapsible groups
  with duplicates allowed across views). Implementation gate: not ready —
  `014-02` recon verification and owner authorization outstanding.
- **Verification:** Read-only source/declaration inspection listed above;
  no code changed, no tests run.
- **Next action:** In the dedicated 014 chat: rename that chat (not this
  one), run `014-02`, then implement after explicit owner authorization
  recorded here.

## 2026-12-16 — Dedicated 014 chat: session renamed; recon verification (014-02) complete

- **Status:** `pending` → `pending` (recon only; implementation gate
  still closed)
- **Phase / situation:** Planning — stage gate in the dedicated chat.
  First action executed: THIS session renamed (sessionID omitted) to
  exactly `Atualização 014 - Painéis, Prompts e Provedor - Pendente`;
  the rename operation returned that title
  (`ses_d809d6bd5ffeZEDxRNIRPEc0Gi`). No other session was renamed; the
  013 chat title is untouched. Then task `014-02` ran read-only against
  plan §3. `DESIGN.md` §§3–5 re-checked before recon (spacing tokens
  §3.3, side-panel/tabs rows §4, keyboard-pattern and localization rules
  §5).
- **Completed since prior entry:** `014-02` evidence gathered and
  recorded in `execution.md`; one plan correction applied (below). No
  product code changed, no builds or tests run (stage-gate instruction).
- **Confirmations (file/line evidence):**
  - **`PanelTab.label` contract:** `registries.d.ts:161-162` (return the
    same object while unchanged, also across session switches) and
    `:167-180` (`title` is the accessible name and the trigger content
    when `label` is absent; `label(state)` receives reactive `active` /
    `preview` / `session: MountedSession`); `Panel.list` caching rule at
    `:304-308`. Plan §3 accurate.
  - **Launchers:** scheduled `description` at
    `src/scheduled-prompts/ui/register.tsx:123-130`, reusable at
    `src/reusable-prompts/ui/register.tsx:191-198`, both via
    `promptPanelLauncher` (`src/ui/prompt-panel-launcher.ts:16,34` —
    description installed as a live getter). Provider launcher
    `src/gui.tsx:858-864` passes no description; `usage` is a signal
    (`src/gui.tsx:73`), so either the scheduled factory pattern or a
    description getter reading `usage()?.accounts.length` works.
  - **Header button:** `src/gui.tsx:979-1016` (`session.header` slot,
    `ui.Menu`, `label={t("menu.sessionActions")}` at `:984`, compact
    icon trigger at `:985`). The 9 catalog values sit at
    `src/i18n.ts:2,30,55,80,105,130,155,180,205`.
  - **Old-label tests:** the *only* assertion of the old label is
    `tests/i18n.test.ts:71-73` (`pt-BR` → `"Ações"`). Test *names*
    mentioning Actions (`tests/scheduled-prompts-ui.test.ts:49`,
    `tests/reusable-prompts-registration.test.ts:37`,
    `tests/provider-usage-panel.test.ts:39`) assert no label text, and
    `tests/reusable-prompts-registration.test.ts:40` only locates the
    `session.header` slot by index. Renaming needs that one assertion
    updated deliberately, as the plan risk table says.
  - **Panel tab registrations:** provider stable object with title
    getter (`src/gui.tsx:840-851`, `list: () => [providerUsagePanelTab]`;
    stability locked by `tests/provider-usage-panel.test.ts:20-27` —
    note its regex ends the object at the first `\n    }`, so a `label`
    field must keep that shape or the test updated). Scheduled
    (`register.tsx:120`) and reusable (`register.tsx:188`) still inline
    a fresh object per `list()` call. No `label` renderer exists yet.
  - **Icon names (plan Q2 resolved):** `clock` and `file-document` are
    host `AppIconName` values (`icon-name.d.ts:2`); scheduled/reusable
    launchers already use them (`register.tsx:126` / `:194`). `quota`
    is *not* a host name — it is a plugin-declared icon
    (`src/gui.tsx:40` `pluginIcons`, `:1158` registration) accessed as
    `ctx.icons.quota` (`:861`); `Ui.Icon` accepts it via
    `name: IconName` (`host-apis.d.ts:1607-1619`). So `014-05` renders
    the provider tab icon from `ctx.icons.quota`, not a literal.
  - **Reusable filters:** grid `minmax(0,7fr) minmax(0,3fr)` with
    `width:100%` children (`reusable-prompts.css:43-54`), one-column
    collapse under `@container (max-width:460px)` (`:155-157`); markup
    at `manager.tsx:108-125`, filtered count `:93-97`. Note the reusable
    search is title-only (`ui/filter.ts:21`); the plan's scheduled
    title+prompt search is a deliberate deviation from that mirror.
  - **Scheduled prompts (no tags/search today):** `ScheduledTask`
    (`types.ts:14-31`) and `TaskInput` (`types.ts:33-50`) have no
    `tags`; `normalizeTask` (`core.ts:28-83`) sanitizes no tags; RPC
    `TaskInput` (`contract.ts:26-31`) and `ScheduledTaskSchema`
    (`contract.ts:12-25`, used for list/add/update at `:44-47`) have no
    tags field; editor `ScheduledPromptInput` (`editor.tsx:12-20`) and
    its `onSave` payload (`:96-104`) carry none; the panel has no
    search/tag UI (only the editor's session search,
    `editor.tsx:123`), renders `orderedTasks()` (`panel.tsx:75-78,283`)
    with toolbar total `tasks().length` (`:251`) and launcher total via
    `onCountChange(result.length)` (`:101`). Complete `014-07`
    touchpoints: `types.ts` (task + input), `core.ts` `normalizeTask`
    (sanitize: trim, case-insensitive dedupe like
    `src/reusable-prompts/core.ts:22-32`, drop non-strings/empties,
    default `[]`), `contract.ts` (optional `tags` on both schemas —
    otherwise the IPC boundary may strip them), `main.ts` `saveTask`
    (`:322-332` preserves id/createdAt/history/status/taskSessionID
    from the existing record but *not* tags, so the editor must always
    send tags on update), `ui/editor.tsx` (tags signal seeded from
    `props.task?.tags`, mirroring `manager.tsx:187,259-282`, included
    in `onSave`), `ui/panel.tsx` (query/tag signals + filtered memo,
    filter row mirroring `manager.tsx:108-125`, tags on the card
    pills row `:299-303`, split total-empty `:276-281` from no-matches
    like `manager.tsx:127-131`), and i18n (new keys in
    `scheduledPromptTranslations`, `SCHEDULED_PROMPTS_UI_KEYS` at
    `register.tsx:24-44`, canonical lists at `tests/i18n.test.ts:4-40`;
    `scheduledPromptKeys` is derived by `Object.keys` at
    `src/i18n.ts:643`, so the catalog-completeness test will demand the
    canonical-list update). `client.ts` needs no change.
  - **Storage compatibility mechanism (precise):** the storage schema
    is `Schema.Array(Schema.Unknown)` (`contract.ts:40`), so legacy
    records pass storage untouched; scheduleability is decided solely
    by `normalizeTask(raw, "restore")` in `scheduledTaskStorage`
    (`main.ts:451-469`): a throw puts the raw record in `unrecognized`,
    kept on disk and re-appended on every write (`:467`), never
    scheduled. Startup re-normalizes the same way (`main.ts:168`).
    Therefore tags must sanitize non-throwingly (absent/non-array/
    malformed → `[]`/dropped), following the quota-field precedent
    (`core.ts:58-65`; `tests/provider-failover-scheduler.test.ts:162-182`
    drops malformed values) and the existing incompatible-record tests
    (`tests/scheduled-prompts-main.test.ts:42-72`). Plan risk confirmed
    and pinpointed.
  - **Spacing:** reusable root `padding:12px`, `gap:12px`
    (`reusable-prompts.css:1-8`); scheduled root
    `padding: clamp(12px,4%,16px)` (`scheduled-prompts.css:9`) with
    `gap:16px` (`:5`). Headers already match (12px bottom padding +
    border on both). Divergence = root padding **and** root gap.
  - **Provider panel:** native tab buttons with roving tabindex and
    Arrow/Home/End handling (`panel.tsx:24-32,38-71`), icons
    `speed-test` (`:51`) / `window-analytics` (`:68`); active style is
    accent text + 2px bottom border only (`dashboard.css:635-638` over
    transparent base `:608-624`). Accounts render flat
    (`dashboard.tsx:198-215`) from `sortAccounts` (`format.ts:244-246`,
    active-first); in-use = `account.active` (`rpc.ts:18`), driving the
    "Em uso" badge (`dashboard.tsx:321-324`) and check (`:350-353`);
    `best` is `bestID() === account.id` (`:205`). Grouping key exists:
    `providerID`/`providerName` (`rpc.ts:14-15`, card fallback "OpenAI"
    at `dashboard.tsx:316`).
  - **CSS-source test patterns:** `readFileSync` + per-selector block
    regexes — `tests/reusable-prompts-ui.test.ts:201-207,227-233,308-314`,
    `tests/scheduled-prompts-ui.test.ts:100-106,122-142`,
    `tests/provider-usage-layout.test.ts:5-10` (`rule()` helper),
    `tests/provider-usage-ui-adoption.test.ts:129-138` (internal
    Cotas/Uso tabs left-aligned — note this covers `PanelTabs`, not the
    host side-panel strip of item 3); pure-function patterns in
    `tests/reusable-prompts-ui.test.ts:47-71` and
    `tests/prompt-panel-launcher.test.ts:37-58` (live description
    getter). No test currently asserts the window-title or header icon.
- **Correction applied to plan §3 (and the matching §5 provider row):**
  the draft claimed section-title icons come from a dashboard
  section-title component at `dashboard.tsx:466`. Verified false: there
  is no such component; `:466` is `WindowCard`'s per-window title icon
  (clock/calendar chosen at `:430`). The actual icon+title sites are
  the Dashboard header (`dashboard.tsx:113-119`), the analytics header
  (`analytics-view.tsx:161-164`), and `WindowCard` (`:465-467`). §3 now
  targets item 7a at the two view headers. **Owner clarification needed
  at approval:** do the per-window clock/calendar icons also go?
  Default recorded in §3: keep them (they distinguish 5-hour vs weekly
  windows). This changes `014-09` wording/scope, not its identity.
  Minor wording note (no plan edit): §5's "(8 locales)" undercounts —
  scheduled/provider catalogs carry 9 locale values each
  (`src/i18n.ts:229-230`, `scheduleLocaleField` `:652`).
- **Decisions / blockers:** No new blockers. Plan Q2 closed (icons
  above); Q1 (host strip alignment of custom `label` content) remains
  an owner visual gate in `014-05` — the declaration permits the label
  but says nothing about strip layout. Readiness assessment: **ready
  for owner approval**, with the single 7a clarification above.
  Implementation gate: still closed — `014-03`–`014-11` await the
  owner's explicit authorization recorded in this chat.
- **Verification:** Read-only declaration/source/test inspection listed
  above plus the session rename. No product code changed; no
  builds/tests run (per stage-gate instruction); Desktop rendering not
  observed.
- **Next action:** Owner reviews this recon (and answers the 7a
  per-window-icon clarification), then explicitly authorizes
  implementation in this dedicated chat; only then start `014-03`.

## 2026-12-16 — Owner authorized implementation

- **Status:** `pending` → `in_progress`
- **Phase / situation:** The owner explicitly requested implementation in
  the dedicated 014 chat. The actual session was renamed to
  `Atualização 014 - Painéis, Prompts e Provedor - Em andamento`; the
  rename operation returned that exact title. The 013 chat remains
  untouched.
- **Completed since prior entry:** Began the approved local implementation
  of tasks `014-03`–`014-10`. The per-window clock/calendar icon question
  was not separately answered; implementation follows the plan's stated
  default to retain those icons because they distinguish quota windows.
- **Decisions / blockers:** `014-02` recon is complete. Local source,
  tests, documentation, and GUI build are within this authorization.
  Installation, publishing, committing, and pushing remain out of scope.
- **Verification:** Status records and session title updated; no product
  implementation verification yet.
- **Next action:** Implement the approved feature tasks in disjoint
  source/test lanes, reconcile their changes, then run final checks.

## 2026-12-16 — Initial localization and documentation changes

- **Status:** `in_progress`
- **Phase / situation:** Implementation is proceeding in three disjoint
  lanes for launcher/tabs, prompt surfaces, and provider panel behavior.
  The current owner is handling shared translations and documentation.
- **Completed since prior entry:** Updated `menu.sessionActions` to
  `"Toolkit"` in all nine locale catalogs. Added the scheduled-prompt
  search/tag/filter labels in all nine locales. Updated the main README and
  DESIGN.md for the new menu label, filters/tags, provider grouping,
  launcher counts, and shared panel conventions.
- **Decisions / blockers:** Provider group headings reuse existing localized
  `"Em uso"` and connected provider names/counts; no extra provider-group
  translation key is needed. The scheduled UI key list in
  `register.tsx` will be synchronized after the launcher/tab lane finishes
  its changes to that file.
- **Verification:** `npm test -- tests/i18n.test.ts` first exited `1` with
  the expected two RED failures (old `Actions` translation and missing
  scheduled keys), then exited `0` with `22 passed` after the catalog
  update. No full suite or GUI build run yet.
- **Next action:** Reconcile the three implementation lanes, synchronize
  the scheduled UI key list, and run focused checks before final validation.

## 2026-12-16 — Local implementation and automated closeout complete

- **Status:** `in_progress` → `completed`
- **Phase / situation:** Tasks `014-03`–`014-11` completed for local source
  scope. The dedicated 014 session title was changed to
  `Atualização 014 - Painéis, Prompts e Provedor - Concluída`; the 013 chat
  remains untouched.
- **Completed since prior entry:** Added localized connected-account launcher
  counts and stable labeled tabs; renamed the session-header menu; aligned
  reusable/scheduled prompt filters and spacing; added optional scheduled
  prompt tags with search/filtering and legacy compatibility; added provider
  account groups and strengthened the selected tab state. README, DESIGN.md,
  registry, plan, and execution evidence are synchronized. Provider source
  review resolved the host-icon and 12px-count findings.
- **Verification:** `npm test -- tests/update-014-launchers-tabs.test.ts`
  passed (4 tests); `npm test -- tests/i18n.test.ts` passed (23 tests);
  prompt-surface focused tests passed (105 tests); provider focused tests
  passed (43 tests). The default `npm test` run exited 1 with four
  `quota-adapters.test.ts` timeouts at the 5-second limit; rerunning that file
  alone passed 19 tests. The full serial run,
  `npm test -- --maxWorkers=1`, passed 43 files / 479 tests with 1 skipped.
  `npm run typecheck`, `npm run build:gui`, and `git diff --check` passed.
  Desktop rendering, host tab alignment, theme contrast, narrow/zoom layout,
  and group interaction remain unverified.
- **Decisions / blockers:** Local-source completion is recorded without
  claiming full visual/runtime verification. The parallel timeout was not
  reproduced in isolation or with one worker; no unrelated quota test changes
  were made. Installation, commit, publishing, and push remain outside scope.
- **Next action:** None for the local source scope. The owner may perform the
  Desktop cases listed in `execution.md`.

## 2026-12-16 — Post-closeout storage-cleanup crash fix

- **Status:** remains `completed` for Update 014's local source scope.
- **Situation:** The owner shared a Desktop screenshot of a Toolkit runtime
  exception. Stack inspection located it in the existing storage-cleanup
  settings labels, not in the new Update 014 panel-tab labels.
- **Root cause and fix:** Cleanup category IDs `orphan-keys` and `tool-output`
  were interpolated into storage translation keys, while the catalog only
  defined camelCase variants. Portuguese rendering indexed a missing
  translation array at locale slot `1`. Added localized keys matching both
  category IDs and regression coverage for all five cleanup categories.
- **Verification:** The focused i18n test reproduced the exact TypeError
  before the fix (two category cases failed) and passed all five category
  cases afterward. `npm test -- tests/i18n.test.ts` passed (28 tests);
  `npm test -- --maxWorkers=1` passed 43 files / 484 tests, with 1 skipped;
  `npm run typecheck` and `npm run build:gui` passed. Desktop reload/manual
  confirmation was not performed; the rebuilt artifact was not installed.
- **Next action:** Owner reloads the rebuilt Toolkit and confirms the
  scheduled-cleanup category switches render without a runtime error.

## 2026-12-17 — Post-closeout prompt tag-filter parity fix

- **Status:** remains `completed` for Update 014's local source scope.
- **Situation:** The owner reported that reusable prompt tags were not
  right-aligned and the scheduled-prompt dropdown appeared blank while closed.
- **Root cause and fix:** Scheduled prompts used an empty string as the
  selected “All tags” option value, while reusable prompts already used a
  non-empty sentinel. Extracted a shared `PromptTagFilter` and value codec,
  applied one shared right-aligned responsive layout, and synchronized the
  selector labels across locales. The filters now stack in narrow panels.
- **Verification:** `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts`
  exited 1 before the fix because the shared codec was missing, the scheduled
  markup/layout differed, and pt-BR labels were inconsistent. After the fix,
  `npm test -- tests/reusable-prompts-ui.test.ts tests/scheduled-prompts-ui.test.ts tests/i18n.test.ts`
  passed 85 tests, and `npm run typecheck` passed. Final suite/build results
  are recorded in `execution.md`. Desktop rendering remains unverified.
- **Next action:** Owner checks both prompt panels in Desktop, confirming
  “All tags” appears while each dropdown is closed, both selectors align at
  the right edge, and the controls stack in a narrow panel; also confirm the
  scheduled-cleanup category labels render without an error.

## 2026-12-17 — Filter tag option scope confirmed

- **Decision:** The owner confirmed the scheduled and reusable dropdowns
  should share presentation and behavior, while each continues to list tags
  from its own collection.
- **Next action:** Owner performs the Desktop validation cases recorded above.

## 2026-12-17 — Post-closeout provider quota footer anchoring

- **Situation:** The owner reported that collapsing the **Em uso** group made
  the quota status/action footer move upward instead of staying at the panel
  bottom.
- **Root cause and fix:** The quota tab content frame only used a flex-column
  layout in the side-panel-specific rule. The ComposerPill quota frame could
  therefore remain content-sized, despite `.codex-footer` already being a
  sibling of the scrollable `.codex-body`. Applied the flex-column frame and
  flexible dashboard child to both surfaces; the account body alone scrolls,
  and header/footer are non-shrinking.
- **Verification:** The new focused regression test failed before the fix
  because the quota frame had no flex layout. Afterwards,
  `npm test -- tests/provider-usage-ui-adoption.test.ts tests/update-014-provider-groups.test.ts tests/provider-usage-layout.test.ts`
  passed 25 tests. Final suite/build evidence is in `execution.md`.
  Desktop rendering remains unverified.
- **Next action:** Owner checks the quota footer in Desktop while expanding
  and collapsing groups, including a short panel where the account body must
  scroll.

## 2026-12-17 — Post-closeout quota heading parity

- **Situation:** The owner requested the Cotas title/subtitle heading match
  the detailed Usage heading, specifically without a differently colored
  horizontal band.
- **Change:** Reused the existing title/subtitle classes and aligned the
  quota header with detailed Usage: neutral background, shared muted divider,
  centered header contents, and matching 14px inset.
- **Verification:** Added a regression assertion for the neutral surface,
  divider, alignment, and inset. Initial test failed because the quota header
  still had its own background band. The focused provider tests passed 26
  cases; the full suite passed 54 files / 605 tests with 1 skipped, and
  typecheck, GUI build, and diff check passed (exact commands in
  `execution.md`). Desktop visual comparison remains unverified.
- **Next action:** Owner compares the two headings in Desktop, in both themes.
