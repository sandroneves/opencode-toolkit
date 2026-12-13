# Update Plan — 004: User-Facing Documentation Restructure

## Update status

- **ID:** `004`
- **Status:** `completed`
- **Created:** `2026-12-12`
- **Last updated:** `2026-12-12`
- **Situation:** README and focused guides are complete; documentation checks passed. GitHub remains unchanged.
- **Next action:** No further local work. Publishing is outside this update and was not performed.
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related specs or updates:** None

## 1. Request, proposal, and scope

### Request and context

The user asked: “Eu preciso que você atualize completamente o GitHub para que ele fique no mesmo nível de qualidade. documental, estrutural, organizacional desse outro plugin de referência que eu te passei.” The reference is [slkiser/opencode-quota](https://github.com/slkiser/opencode-quota). The user previously limited the review to documentation, not code or functionality, and confirmed that local-only edits are acceptable.

### Objective

Make the OpenCode Toolkit's public documentation easier to identify, navigate, install, troubleshoot, and use for development, with the reference project's clarity and organization while keeping the content proportional to this repository's documented scope.

### Scope

- Included:
  - Refactor the root README into a clear project landing page with quick-start information and links to relevant guides.
  - Add focused user-facing guides for installation/updating, troubleshooting, and local development, using only facts already documented or directly supported by repository metadata.
  - Keep public documentation in English to match the existing repository convention.
  - Maintain this update's plan, execution evidence, history, and registry entry.
- Excluded:
  - Evaluating, changing, or testing source code or plugin functionality.
  - Inventing compatibility claims, supported behavior, or troubleshooting fixes not supported by existing documentation.
  - Publishing, committing, pushing, deploying, installing the plugin, or changing external GitHub state.

## 2. Procedure, conditions, and authorization

- **Required approvals:** None for the requested local documentation work.
- **Operations explicitly covered by the request:** Edit documentation in the current local repository.
- **Operations requiring separate approval or unavailable here:** GitHub publishing and other external changes. `git push` is blocked by the environment and will not be attempted.
- **Preconditions, environments, and rollback constraints:** Preserve unrelated existing working-tree changes. Keep all edits limited to Markdown documentation and update records; do not modify source, tests, build output, package configuration, or plugin installation state.

## 3. Analysis and decisions

### Current state and affected contracts

- The root `README.md` has the project description, requirements, Git-based installation, fallback installation/update paths, local development commands, and the session-move instructions.
- `docs/brand-guidelines.md` calls for direct, calm language, an independent-plugin disclaimer, and the exact project name.
- `package.json` confirms the documented local scripts `build:gui`, `test`, and `typecheck`; the development guide must not claim that these were run as part of this documentation task.
- The current [OpenCode Plugins documentation](https://opencode.ai/docs/plugins/) confirms the `plugins` configuration key and CLI command forms referenced in the guides.
- `LICENSE` identifies the license as MIT.
- `docs/updates/` contains internal planning records, not a user-facing documentation index.
- The working tree already contains unrelated modifications to `dist/gui-experimental.cjs`, `spec/SPEC-scheduled-prompts.md`, `src/scheduled-prompts/core.ts`, `src/scheduled-prompts/main.ts`, `tests/scheduled-prompts-main.test.ts`, and `vite.config.ts`. These must remain untouched and must not be represented as part of this update.
- During this task, the separate `003-scheduled-prompt-save` records and registry row were also updated in the shared working tree. Those changes were preserved and excluded from this documentation update.

### Alternatives and decisions

| Decision | Alternatives considered | Rationale and consequences |
|---|---|---|
| Keep the README as the entry point and move detailed procedures into a small set of focused guides. | Expand the README with all installation and contributor details; create a large multi-page manual. | A landing page plus three task-oriented guides gives the project a clear information hierarchy without copying the reference's provider/configuration-specific documentation that does not apply here. |
| Preserve documented scope and wording where behavior is not independently checked. | Infer new setup fixes or compatibility promises from the reference project. | Avoids introducing inaccurate claims; this task is documentation organization, not a code or behavior audit. |
| Make only local documentation changes. | Push the changes to GitHub. | The user approved local-only work; publishing is outside the available Git permission boundary. |

### Dependencies and risks

| Risk or dependency | Impact | Mitigation, owner, or evidence needed |
|---|---|---|
| Some install behavior is only described in the current README. | Rewriting could accidentally strengthen or change its claims. | Retain exact documented commands, caveats, and fallback conditions; do not add new behavior claims. |
| Existing unrelated working-tree changes are present. | A broad review or cleanup could disturb another task. | Review and stage no files; limit final diff inspection to the documentation paths in this update. |

### Open questions

- None. The local-only boundary and documentation-only scope are confirmed.

## 4. Phases and acceptance criteria

| Phase | Tasks in `execution.md` | Completion criteria / checkpoint |
|---|---|---|
| 1. Documentation structure and content | `004.1`, `004.2` | README is a clear landing page; focused guides cover the previously documented installation, troubleshooting, and development information without unsupported additions. |
| 2. Documentation verification | `004.3`, `004.4` | Internal links and command references are checked; final documentation diff is reviewed; update records contain exact evidence and the local-only boundary. |

## 5. Technical plan

| Module, file, or contract | Planned change | Dependencies and compatibility notes |
|---|---|---|
| `README.md` | Replace with a branded landing page, concise quick start, documented scope, and guide links. | Preserve current feature, requirement, and installation facts; retain the repository's English language convention. |
| `docs/installation.md` | Collect Git installation, clone fallback, archive fallback, and update procedures. | Preserve commands, Windows examples, and the documented distinction between plugin-managed and local-path updates. |
| `docs/troubleshooting.md` | Organize existing installation failure and recovery guidance into symptom/action entries. | Do not invent diagnostics or remedies. |
| `docs/development.md` | Move local checkout setup, build, test, typecheck, and watch commands into a contributor-oriented guide. | Script names must match `package.json`; commands are documented, not run for functional validation. |
| `docs/updates/README.md` and `docs/updates/004-user-facing-documentation/*` | Track this documentation update and its verification. | Follow the permanent-ID and synchronized-status rules. |

## 6. Completion boundary

- Required criteria:
  - Public README and focused guides are internally consistent and readable.
  - All previously documented installation and development instructions are retained in the README or linked guide pages.
  - The edits remain limited to documentation and update records.
- Required verification:
  - Check internal Markdown links and code-command references.
  - Run `git diff --check` on the documentation changes.
  - Inspect the final diff for scope, accuracy, and preservation of unrelated modifications.
- Documentation to update: `README.md`, the three new guide pages, this update's records, and the update registry.
- Rollback or cutover boundary: Local Markdown edits only; no installation, migration, publication, or cutover.
- Conditions for `completed`: Required documentation criteria are satisfied, focused checks pass or limitations are recorded, and final evidence is recorded in `execution.md` and `history.md`.
