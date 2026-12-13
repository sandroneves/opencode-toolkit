# Update Plan — 003: Scheduled Prompt Save and GitHub Reinstall

- **ID:** `003`
- **Status:** `in_progress`
- **Created:** `2026-12-12`
- **Last updated:** `2026-12-12`
- **Situation:** Editor regression verified locally. Clean install of published `a23fecf` failed; previous installation restored.
- **Next action:** Once the corrections reach GitHub `main`, repeat the clean install and verify create/edit in Desktop.
- **Execution:** [execution.md](execution.md)
- **History:** [history.md](history.md)
- **Related spec:** [Scheduled Prompts](../../../spec/SPEC-scheduled-prompts.md)

The user reports that saving scheduled prompts still fails with a destination displayed in the picker. Fix create and edit through the same editor, then perform a clean GitHub plugin install test. No scheduled data deletion, live prompt dispatch, repository publication, or changes to other plugins are authorized.

The editor currently reads its destination from a dynamic native select; late loads and filtered or refreshed options can replace the selection. The panel also reports the same missing-fields message for rejected writes. Preserve the explicit server/session choice across changes to the options, keep task identity when editing, and distinguish input validation from save failures. Verify with a focused regression, the full suite, typecheck, and the GUI build.

Back up the Toolkit config and installation artifacts before removing them from discovery; retain scheduler data. Test `plugin add` against current GitHub `main` without the old managed cache. Restore the prior installation if the test fails. Completion requires evidence of the corrected revision loading from GitHub and verification of scheduled prompt saving in the Desktop host. Publication is a separate dependency: at kickoff, GitHub still points to `a23fecf`, without the local packaging correction.
