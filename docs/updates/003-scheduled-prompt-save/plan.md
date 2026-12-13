# Update Plan — 003: Scheduled Prompt Save and GitHub Reinstall

- **ID:** `003`
- **Status:** `in_progress`
- **Created:** `2026-12-12`
- **Last updated:** `2026-12-13`
- **Situation:** The fixes are committed and GitHub `main` is at `50d2587`, but the active Desktop plugin remains at `82decf1` and reports an update available.
- **Next action:** Update the installed plugin to the published revision, verify it is current, then confirm the synthetic Desktop save/edit check before closing `003-09`.
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related spec:** [Scheduled Prompts](../../../spec/SPEC-scheduled-prompts.md)

The user reports that saving scheduled prompts still fails with a destination displayed in the picker. Fix create and edit through the same editor, then perform a clean GitHub plugin install test. No scheduled data deletion, live prompt dispatch, repository publication, or changes to other plugins are authorized.

Follow-up: tasks sometimes run despite a save error and disappear on update. Test storage through the canonical JSON codec and require durable writes before scheduler changes. Retain past one-time tasks on reload and isolate incompatible records. Support direct idle-only delivery by checking pending forms, permissions and inboxes rather than relying on a second agent to forward messages through a shell. Do not alter host policy or user tasks.

The editor currently reads its destination from a dynamic native select; late loads and filtered or refreshed options can replace the selection. The panel also reports the same missing-fields message for rejected writes. Preserve the explicit server/session choice across changes to the options, keep task identity when editing, and distinguish input validation from save failures. Verify with a focused regression, the full suite, typecheck, and the GUI build.

Back up the Toolkit config and installation artifacts before removing them from discovery; retain scheduler data. Test `plugin add` against current GitHub `main` without the old managed cache. Restore the prior installation if the test fails. Completion requires evidence of the corrected revision loading from GitHub and verification of scheduled prompt saving in the Desktop host. Publication is a separate dependency: at kickoff, GitHub still points to `a23fecf`, without the local packaging correction.
