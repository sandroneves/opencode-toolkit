<p align="center">
  <img src="assets/brand/open-code-toolkit-mark.svg" alt="" width="80">
</p>

# OpenCode Toolkit

An independent OpenCode plugin for session management and productivity.

## Quick start

Install the plugin from GitHub with OpenCode:

```sh
opencode plugin add github:sandroneves/opencode-toolkit#main
```

See [Installation and updates](docs/installation.md) for prerequisites,
alternative installation methods, and update instructions. If installation
doesn't work as expected, see [Troubleshooting](docs/troubleshooting.md).

## What it includes

- Move the current session from the project submenu, session header, or command
  palette. The default shortcut is `mod+shift+m`.
- Scheduled prompts can be searched by title or prompt text and filtered by
  their tags; their selector shares the reusable prompt manager's visible,
  right-aligned tag-filter behavior. Tags are organizational and do not change
  scheduling behavior. The editor separates chat and saved-prompt selection
  into distinct groups and keeps paired fields responsive.
- Reusable personal Markdown prompts are implemented in this source tree for
  the composer pill, the selected `/prompt` menu item, and the right-side
  manager, with title search and tag filtering. Both prompt panels keep the
  selected “All tags” option visible and align the tag selector to the right;
  controls stack in narrow panels. Desktop runtime compatibility is pending
  validation; do not treat these GUI paths as verified yet. The editor gives
  the prompt body a larger writing area, separated from variable guidance.
- Provider quotas with per-account usage, optional automatic account switching
  when a quota is exhausted, and quota-aware scheduled-prompt handling. Its
  launcher shows the connected-account total; the side panel groups active
  accounts and collapsible provider groups. See
  [Provider quotas and account failover](#provider-quotas-and-account-failover).
- Follow the OpenCode interface language: English, Portuguese, Spanish, Italian,
  French, German, or Chinese (Simplified and Traditional). English is the
  fallback.
- Scheduled prompts reference **saved prompts** (formerly Reusable Prompts)
  instead of storing their own text: one edit in the library updates every
  schedule, manual use, and meeting-capture artifact template that points
  to it, with the resolved revision recorded per run.
- Meeting capture (experimental): arm recording for Teams meetings while
  Desktop is open, keep per-project meeting records and a daily register
  (Feito / Em andamento / Pontos de atenção / À Fazer) in the **Reuniões**
  panel. Capture Settings and daily-panel content are arranged in distinct,
  titled groups. Live capture helpers are capability-gated pending on-machine
  feasibility spikes; see [Meeting capture and daily project panel](docs/meeting-capture.md).
- **Settings > Toolkit** groups storage usage, cleanup policies and backup.
  Expand the inventory or retention rules, review eligible files in a cleanup
  dialog, schedule weekly maintenance, or open a separate backup dialog.
  See
  [Storage, cleanup, scheduling, and backup](#storage-cleanup-scheduling-and-backup).

## Storage, cleanup, scheduling, and backup

Open the Toolkit page in **Settings** and use **Refresh** under **Storage**
to inventory host storage on demand. The summary shows occupied space, not
the amount eligible for deletion. Expand the inventory for each plugin's cache key
with its total size, generation count, leftover staging installs, and
whether a loaded plugin instance is currently running from it, followed by
the sessions database, tool output, logs, snapshots, and remaining cache
entries. The first scan walks every file (about 18 s on a machine with
~148k cached files) and is then cached by the plugin server until the next
manual refresh or maintenance scan.

**Cleanup.** Choose **Review cleanup** to scan for eligible items:
staging installs older than 1 hour, plugin generations beyond the number
you keep (default 2), cache keys no configuration references anymore, tool
output older than the retention (default 30 days), and logs older than the
retention or beyond the size cap. Nothing is preselected. Expand categories
to see reasons and paths. The bar and subtotal reflect the selected share
of estimated bytes. Deletion is permanent; old logs and outputs cannot
be recovered by reinstalling a plugin. After confirmation, Toolkit checks
the selected paths again. If eligibility, reason or size changed, review
again before deleting. Sessions, settings, credentials and loaded plugin
caches are not cleanup targets.

Closing the dialog does not cancel a confirmed cleanup. Reopen it from
Settings during the same GUI session to see progress or the result until
acknowledged. Results separate removed, skipped and failed items; removed
size sums item sizes, not a measurement of free disk space.

**Cleanup policies.** Expand retention rules to adjust age, size and version
limits. Scheduled cleanup is off by default and report-only unless you switch
it to automatic and opt in per category (a category unlocks only after you
run a manual preview for it). Runs are weekly (or on startup when due),
capped per run, and recorded in the expandable history even after disabling
the schedule. Manual selection never enables automatic deletion.

**Backup.** Open the separate backup dialog. Enter an existing folder outside
your OpenCode folders and workspace, pick **Complete** or customize categories
(global configuration, sessions/projects data, Toolkit state, plugin
installation manifest; tool output, logs, full plugin caches, and
`auth.json` credentials are opt-in extras), then **Estimate** and **Start
backup**. Changing the destination or categories requires a new estimate.
Including credentials requires explicit acknowledgement. Each run creates a timestamped folder with SHA-256 checksums in
`manifest.json` (written last, `complete` or `partial`). Treat backup
folders that include `auth.json` as sensitive.

**Manual restore.** Stop the OpenCode service (`opencode service stop` or
quit Desktop), replace `~/.config/opencode` and/or
`~/.local/share/opencode` contents from the backup's `config/` and `data/`
folders, reinstall plugins listed in `plugin-manifest.json` with
`opencode plugin add <spec>`, then restart OpenCode. If the manifest says
`dbCopy: "live-triple"`, the database copy was taken live — prefer a backup
made with the service stopped for a guaranteed-consistent database.

## Requirements

- OpenCode Desktop with GUI plugin support.
- Node.js 22.12 or newer and npm.
- Git on `PATH` when installing from GitHub. A source-archive option is
  documented in the [installation guide](docs/installation.md).

The OpenCode GUI plugin API is experimental and may change between releases.

## Move a session

With a session open, select **Move session to another project** from the current
project's location menu, the session header's **Toolkit** menu (three-line
icon), or the command palette. The default `mod+shift+m` shortcut can be changed
in **Settings > Shortcuts**.

Choose a destination from the searchable project list; it lists projects known
to the same OpenCode server and omits the current project. OpenCode moves the
session at a safe delivery boundary; if it is running, the move may wait until
that boundary. The move changes the session's project directory; it does not
move project files.

## Prompts salvos (saved prompts)

The source implementation adds a personal prompt library shared across chats.
Prompts are Markdown files under the Desktop `userData/opencode-toolkit/prompts`
directory, with a YAML front matter title and tags. Manage them from the
right-side panel; choose a saved prompt from
the composer pill, select the Toolkit entry in the `/prompt` slash menu, or use
the manager's **Use** action. Search by title and filter by tag; when the panel
widens, the search expands while the tag filter stays at the right edge.
Launcher counts continue to show the full library total, not the filtered
results. Variable fields use `{{name}}`; values are inserted into the current
draft only, and the plugin never sends the prompt automatically. See the
[reusable prompts guide](docs/reusable-prompts.md) for file format and data
boundaries.

Desktop runtime and visual compatibility are explicitly unverified. In
particular, select the Toolkit `/prompt` menu entry rather than treating raw
Enter as a supported shortcut. Do not rely on this implementation until the
deferred Desktop validation gate is completed.

## Scheduled prompts

Scheduled prompts can be managed from the right-side panel. Add or remove
organizational tags in the editor; they appear on prompt cards. Search by title
or prompt text and filter by one tag. Filtering changes only the visible
results; toolbar and launcher counts continue to show the total scheduled
prompts. Existing saved prompts without tags remain valid, and tags do not
affect when or how a prompt runs. Its tag selector uses the same shared control
as saved prompts: “All tags” remains visible when selected, and the selector
stays right-aligned while the filters stack in a narrow panel.
Create and edit forms group the title and Etiquetas fields together; the
Portuguese-facing label is **Etiquetas**, while the internal field remains
`tags`.
The saved-prompt editor also gives the body a larger writing area and separates
variable guidance from the main text field.
Scheduled tasks reference saved prompts from the library. If the library cannot
be loaded, the editor reports the failure in a toast and offers a retry instead
of presenting the failed load as an empty library.
Desktop rendering and interaction for these new scheduled-prompt filters have
not been verified.

## Provider quotas and account failover

The Toolkit summarizes provider quotas per account in the composer pill and
side panel. The side panel separates active accounts into an **In use** group
and lists all connected accounts in collapsible provider groups. Its status and
action footer stays at the panel bottom while the account area scrolls above it.
In **Settings > Toolkit**, each provider can opt in to automatic
account switching: when an account's quota is confirmed exhausted (fresh
provider-reported limit or zero window — never a generic `429` or unknown
reading), the next eligible account is activated for future requests. Accounts
are prioritized by plan first (Plus, then other paid plans, then Free) and by
remaining quota within the same plan; exhausted or unknown-quota accounts are
never eligible. Activation is integration-wide for future requests and may
therefore affect other sessions using the same integration; isolated
per-session account binding is not available, and in-flight work is never
replayed.

Provider footer anchoring, group and tab appearance still require Desktop
validation, including both themes and narrow/zoomed layouts.
The quota heading uses the same neutral title/subtitle and divider treatment
as the detailed usage view.

If no account is eligible, the same per-provider policy applies: stop with a
quota notice (default), ask which exact provider/model to use, or prepare a
predefined exact provider/model pair for subsequent prompts in the session.
For scheduled prompts, an enabled quota pause prepares an eligible account
before dispatch or pauses only the affected task with its reason and manual
resume without replay; tasks without proven provider attribution are never
paused. See the [provider usage specification](spec/SPEC-provider-usage.md)
for the detailed behavior and boundaries.

## Meeting capture and the daily project panel

With OpenCode Desktop open, arm meeting capture in **Settings > Toolkit**
and open the **Reuniões** side panel for the current project: today's
register per person, open commitments, and the meeting timeline. Records
(their transcripts, artifacts, and daily registers) accumulate per project
under the plugin's meetings folder on this machine, with short configurable
audio retention. Artifact prompts are saved prompts referenced by meeting
type (daily, minutes, process detail) — edit them once in the Prompts
salvos library and every future generation uses the new text; speaker
attributions remain provisional until confirmed.

Live Teams capture (UIA call detection, two-track audio, screen keyframes)
is gated behind on-machine feasibility spikes that have not run yet, so
unconfigured helpers report unavailable with a reason instead of recording
anything. See [Meeting capture and daily project panel](docs/meeting-capture.md)
for setup, data layout, retention, and limitations. Desktop runtime
compatibility for the new surfaces is pending owner validation. Capture
Settings and the daily Reuniões panel use distinct titled groups, with
per-person details kept within the day's group rather than nested cards.

## Documentation

- [Installation and updates](docs/installation.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Local development](docs/development.md)
- [Prompts salvos (saved prompts)](docs/reusable-prompts.md)
- [Meeting capture and daily project panel](docs/meeting-capture.md)
- [Visual identity](docs/brand-guidelines.md)

## License and affiliation

This project is licensed under the [MIT License](LICENSE). OpenCode Toolkit is
an independent community plugin and is not part of or affiliated with the
OpenCode team.
