# Execution Checklist — 004: User-Facing Documentation Restructure

Plan: [plan.md](plan.md) · History: [history.md](history.md)

Keep task IDs stable. Mark an item complete only when its acceptance criteria
have evidence. Use `N/A` only with a brief reason. Record exact commands,
outcomes, and exit status; distinguish automated checks from manual,
installation, migration, and cutover verification.

## Phase 1: Documentation structure and content

### Task 004.1: Restructure the project README

**Description:** Make the root README a clearly identified landing page that summarizes the documented project scope and links to task-focused guides.

**Dependencies:** None

**Files or interfaces:** `README.md`

**Acceptance criteria:**

- [x] The project name and purpose are stated in readable text at the top.
- [x] The README retains the existing requirements and primary session-move instructions.
- [x] Installation, troubleshooting, and development details link to their focused guides.
- [x] The README identifies the project as an independent plugin and links to the license.

**Verification:**

- [x] Review Markdown structure and verify all local guide links.
- [x] Compare the rewritten README against the original facts in the pre-change documentation.

**Results / evidence:**

- Inspected the original and rewritten README; the project name, purpose, requirements, session-move instructions, independence statement, and MIT license reference are retained or made clearer.
- Local link and anchor verification is recorded under Task 004.3.

### Task 004.2: Add focused documentation guides

**Description:** Create task-oriented guides that preserve the current install/update fallbacks, documented troubleshooting steps, and local development commands.

**Dependencies:** `004.1`

**Files or interfaces:** `docs/installation.md`, `docs/troubleshooting.md`, `docs/development.md`

**Acceptance criteria:**

- [x] The installation guide preserves Git-managed, local-clone, and source-archive instructions and their documented limitations.
- [x] Troubleshooting contains only known symptoms and remedies from existing documentation.
- [x] The development guide uses script names present in `package.json` and retains the documented local configuration/watch workflow.
- [x] Every new page links back to the README and uses the repository's existing English documentation convention.

**Verification:**

- [x] Check each command and path against the original README or package metadata.
- [x] Check local links between the README and guide pages.

**Results / evidence:**

- Confirmed `build:gui`, `test`, and `typecheck` in `package.json`; retained installation/development commands from the original README; checked `plugins` and CLI command forms against the current OpenCode Plugins documentation.

## Phase 2: Documentation verification

### Task 004.3: Check links and documentation consistency

**Description:** Verify the internal Markdown references and ensure the README and guides do not contradict one another.

**Dependencies:** `004.1`, `004.2`

**Files or interfaces:** `README.md`, `docs/installation.md`, `docs/troubleshooting.md`, `docs/development.md`

**Acceptance criteria:**

- [x] All local file links resolve.
- [x] Relative links to anchors point to headings present in the target page.
- [x] Repeated commands and requirements agree across pages.

**Verification:**

- [x] Run a focused local-link check and record its exact command and outcome.
- [x] Run `git diff --check` and record its exit status.

**Results / evidence:**

- `node C:\Users\sandr\AppData\Local\Temp\opencode\verify-docs-004.js` — PASS; exit 0. Checked local Markdown links and heading anchors, the README image path, the documented npm script names, and trailing whitespace across eight Markdown files.
- `git diff --check -- README.md docs/updates/README.md` — PASS; exit 0. Git reported LF-to-CRLF normalization warnings for the two tracked Markdown files; no whitespace errors.
- A compact `node -e` retry failed with exit 1 because PowerShell stripped quotes from the native command arguments. The same checks passed when run from the temporary script file above; this was a command-quoting issue, not a documentation failure.

### Task 004.4: Review scope and record completion evidence

**Description:** Review the documentation-only diff and synchronize this update's registry, plan, execution, and history.

**Dependencies:** `004.3`

**Files or interfaces:** `docs/updates/README.md`, `docs/updates/004-user-facing-documentation/*`

**Acceptance criteria:**

- [x] No source, test, build, or configuration files are changed by this update.
- [x] Pre-existing unrelated working-tree modifications remain untouched and excluded from this update.
- [x] No code, feature, install, host runtime, or external GitHub publication checks are claimed.
- [x] Registry, plan, execution, and history have the same final status and next action.

**Verification:**

- [x] Inspect `git status --short` and the documentation-path diff.
- [x] Record any checks not run and why.

**Results / evidence:**

- `git status --short` and `git diff -- README.md docs/updates/README.md` — reviewed. This update changes Markdown documentation only. Existing source/test/build changes and the concurrent `003-scheduled-prompt-save` documentation changes remain untouched.
- The local test suite, typecheck, and GUI build were not run because this update changes documentation only and the user requested no code or functionality evaluation.

## Phase checkpoint: Documentation structure and content

- [x] README and three task-focused guides are complete.

**Evidence and remaining work:**

- Completed; focused link, anchor, asset, command-name, whitespace, and diff checks passed.

## Final checkpoint

- [x] All required acceptance criteria have evidence.
- [x] Relevant documentation and update records are synchronized.
- [x] Remaining risks, limitations, migration, and cutover state are recorded.

**Completion evidence:**

- Local documentation update complete. No GitHub publication, commit, push, install, or runtime verification was performed.
