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

The GUI ships as the native `gui/plugin.toml` manifest and CommonJS modules;
there is no GUI bundle to build. OpenCode must grant the declared `process`
and `server-write` capabilities for local-file helpers and Toolkit server
RPCs. The native source contract does not guarantee compatibility with every
installed Desktop build.

## What it includes

- Move the current session from the project submenu, session header, or command
  palette. The default shortcut is `mod+shift+m`.
- Open Scheduled Prompts or the Saved Prompts manager directly from the session
  action menu; manager navigation is separate from inserting a prompt with
  `/prompt`.
- Scheduled prompts can be searched by title or prompt text and filtered by
  their tags; their selector shares the reusable prompt manager's visible,
  right-aligned tag-filter behavior. Tags are organizational and do not change
  scheduling behavior. The editor separates chat and saved-prompt selection
  into distinct groups and keeps paired fields responsive.
- Reusable personal Markdown prompts are implemented in this source tree for
  the `/prompt` picker command and right-side manager, with title search and
  tag filtering. Scheduled and saved prompt panels keep the selected “All
  tags” option visible and align the tag selector to the right; controls stack
  in narrow panels. Desktop runtime compatibility is pending validation; do
  not treat these GUI paths as verified yet.
- Provider quotas with per-account usage, optional automatic account switching
  when a quota is exhausted, and quota-aware scheduled-prompt handling. Quota
  summaries appear in the composer pill and bottom strip; account actions and
  detailed usage are in separate panels. See
  [Provider quotas and account failover](#provider-quotas-and-account-failover).
- Follow the OpenCode interface language: English, Portuguese, Spanish, Italian,
  French, German, or Chinese (Simplified and Traditional). English is the
  fallback.
- Scheduled prompts reference **saved prompts** (formerly Reusable Prompts)
  instead of storing their own text: one edit in the library updates every
  schedule, manual use, and meeting-capture artifact template that points
  to it, with the resolved revision recorded per run.
- Meeting capture (experimental): manage settings and keep per-project meeting
  records and a daily register
  (Feito / Em andamento / Pontos de atenção / À Fazer) in the **Reuniões**
  panel. Capture settings and daily-panel content are arranged in distinct,
  titled groups within that panel. Live capture helpers are capability-gated
  pending on-machine feasibility spikes; see
  [Meeting capture and daily project panel](docs/meeting-capture.md).
- Guided local-data import previews recognized prompt/meeting files and
  verified integrated Toolkit state before a verified backup and separate
  confirmation are required. Imported tasks remain paused and capture remains
  disarmed; standalone scheduled-plugin import stays unavailable until its
  source identity and schema are verified.
- **Provider and storage settings** contains storage policies and backup, in
  addition to provider quota preferences and failover.
  Expand the inventory or retention rules, review eligible files in a cleanup
  dialog, schedule weekly maintenance, or open a separate backup dialog.
  See
  [Storage, cleanup, scheduling, and backup](#storage-cleanup-scheduling-and-backup).

## Storage, cleanup, scheduling, and backup

Open **Provider and storage settings** and use **Refresh** under **Storage**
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

**Backup.** Open the separate backup dialog. Select an existing folder in the
workspace for this backup, pick **Complete** or customize categories
(global configuration, sessions/projects data, Toolkit state, plugin
installation manifest; tool output, logs, full plugin caches, and
`auth.json` credentials are opt-in extras), then **Estimate** and **Start
backup**. Changing the destination or categories requires a new estimate.
The confirmation and result show the workspace-relative folder rather than an
absolute path. Including credentials requires explicit acknowledgement. Each
run creates a timestamped folder with SHA-256 checksums in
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

The native OpenCode GUI plugin API is experimental and may change between
releases. The current source targets GUI contract `1.21` using
`@opencode/plugin` and `@opencode/client` `2.6.2`; those declarations are not
proof that the installed Desktop build supports it.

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

The native source implementation adds a personal prompt library shared across
chats. Prompts are Markdown files under the Toolkit app's
`App.PluginDataDir()/prompts/` directory, with a YAML front matter title and
tags. Manage them from the right-side panel or the session action menu. Invoke
the picker with the Toolkit **Insert a saved prompt** `/prompt` command or use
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

Scheduled prompts can be managed from the right-side panel or opened directly
from the session action menu. Add or remove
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

The Toolkit shows quota summaries in the composer pill and bottom strip, with
account status/actions in the provider panel and local history in a separate
detailed-usage panel. In **Provider and storage settings**, each provider can
opt in to automatic
account switching: when an account's quota is confirmed exhausted (fresh
provider-reported limit or zero window — never a generic `429` or unknown
reading), the next eligible account is activated for future requests. Accounts
are prioritized by plan first (Plus, then other paid plans, then Free) and by
remaining quota within the same plan; exhausted or unknown-quota accounts are
never eligible. Activation is integration-wide for future requests and may
therefore affect other sessions using the same integration; isolated
per-session account binding is not available, and in-flight work is never
replayed.

Quota views load from the server associated with their session, then refresh
every two minutes while that server's quota data is in use. Session idle and
successful-execution events are coalesced; credential updates refresh
immediately. When a fresh response confirms a quota-window reset, the Toolkit
stores only server/account reset timestamps and shows a localized provider and
window notice, without account identity or prompt content.

The native panel layout and bottom strip still require Desktop validation,
including both themes and narrow/zoomed layouts.

If no account is eligible, the same per-provider policy applies: stop with a
quota notice (default), ask which exact provider/model to use, or prepare a
predefined exact provider/model pair for subsequent prompts in the session.
For scheduled prompts, an enabled quota pause prepares an eligible account
before dispatch or pauses only the affected task with its reason and manual
resume without replay; tasks without proven provider attribution are never
paused. See the [provider usage specification](spec/SPEC-provider-usage.md)
for the detailed behavior and boundaries.

## Meeting capture and the daily project panel

With OpenCode Desktop open, open the **Reuniões** side panel for the current
project. Its capture-settings group holds the current settings. The panel also
shows today's register per person, open commitments, and the meeting timeline.
Records
(their transcripts, artifacts, and daily registers) accumulate per project
under `App.PluginDataDir()/meetings/` on this machine, with short configurable
audio retention. Artifact prompts are saved prompts referenced by meeting
type (daily, minutes, process detail) — edit them once in the Prompts
salvos library and every future generation uses the new text; speaker
attributions remain provisional until confirmed.

The host supplies the app data directory; Toolkit does not choose or expose an
absolute profile path. Existing files under the legacy Desktop `userData`
location are not moved automatically. Use the guided import panel for
recognized Toolkit data; the standalone scheduled-prompts import remains
disabled until its source identity and schema are verified. Imported tasks
remain paused and meeting capture remains disarmed.
The preview shows supported file and Toolkit-record counts without contents.
Its verified SQLite backup is a copy of the entire selected OpenCode database,
which can include unrelated plugin data. The backup also contains copies of
the selected Toolkit prompt and meeting files; meeting files may contain
transcripts. Choose a trusted destination and store the backup securely. Only
the verified Toolkit records shown in the preview are imported. Keep the
selected source and destination paths stable while the operation runs; path
checks cannot prevent a concurrent local process from replacing an ancestor
path. An interrupted import can be retried with the same source and database
after backup verification; the app resumes only when the destination still
matches its pending import and stops without overwriting changed data. A
different source remains blocked until the pending import is resolved. If its
original source cannot be recovered, the app has no safe in-app reset; stop and
seek maintainer help rather than editing the pending Store data manually.

Live Teams capture (UIA call detection, two-track audio, screen keyframes)
is gated behind on-machine feasibility spikes that have not run yet. The
native GUI does not start or validate capture helpers; saved paths or an armed
setting are not proof that capture works. See
[Meeting capture and daily project panel](docs/meeting-capture.md)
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
