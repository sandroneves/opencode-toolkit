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
- Reusable personal Markdown prompts are implemented in this source tree for
  the composer pill, the selected `/prompt` menu item, and the right-side
  manager. Desktop runtime compatibility is pending validation; do not treat
  these GUI paths as verified yet.
- Provider quotas with per-account usage, optional automatic account switching
  when a quota is exhausted, and quota-aware scheduled-prompt handling. See
  [Provider quotas and account failover](#provider-quotas-and-account-failover).
- Follow the OpenCode interface language: English, Portuguese, Spanish, Italian,
  French, German, or Chinese (Simplified and Traditional). English is the
  fallback.

## Requirements

- OpenCode Desktop with GUI plugin support.
- Node.js 22.12 or newer and npm.
- Git on `PATH` when installing from GitHub. A source-archive option is
  documented in the [installation guide](docs/installation.md).

The OpenCode GUI plugin API is experimental and may change between releases.

## Move a session

With a session open, select **Move session to another project** from the current
project's location menu, the session header's **Actions** menu (three-line
icon), or the command palette. The default `mod+shift+m` shortcut can be changed
in **Settings > Shortcuts**.

Choose a destination from the searchable project list; it lists projects known
to the same OpenCode server and omits the current project. OpenCode moves the
session at a safe delivery boundary; if it is running, the move may wait until
that boundary. The move changes the session's project directory; it does not
move project files.

## Reusable prompts

The source implementation adds a personal prompt library shared across chats.
Prompts are Markdown files under the Desktop `userData/opencode-toolkit/prompts`
directory, with a YAML front matter title and tags. Manage them from the
right-side panel or **Settings > Reusable prompts**; choose a saved prompt from
the composer pill, select the Toolkit entry in the `/prompt` slash menu, or use
the manager's **Use** action. Variable fields use `{{name}}`; values are
inserted into the current draft only, and the plugin never sends the prompt
automatically. See the [reusable prompts guide](docs/reusable-prompts.md) for
file format and data boundaries.

Desktop runtime and visual compatibility are explicitly unverified. In
particular, select the Toolkit `/prompt` menu entry rather than treating raw
Enter as a supported shortcut. Do not rely on this implementation until the
deferred Desktop validation gate is completed.

## Provider quotas and account failover

The Toolkit summarizes provider quotas per account in the composer pill and
side panel. In **Settings > Toolkit**, each provider can opt in to automatic
account switching: when an account's quota is confirmed exhausted (fresh
provider-reported limit or zero window — never a generic `429` or unknown
reading), the next eligible account is activated for future requests. Accounts
are prioritized by plan first (Plus, then other paid plans, then Free) and by
remaining quota within the same plan; exhausted or unknown-quota accounts are
never eligible. Activation is integration-wide for future requests and may
therefore affect other sessions using the same integration; isolated
per-session account binding is not available, and in-flight work is never
replayed.

If no account is eligible, the same per-provider policy applies: stop with a
quota notice (default), ask which exact provider/model to use, or prepare a
predefined exact provider/model pair for subsequent prompts in the session.
For scheduled prompts, an enabled quota pause prepares an eligible account
before dispatch or pauses only the affected task with its reason and manual
resume without replay; tasks without proven provider attribution are never
paused. See the [provider usage specification](spec/SPEC-provider-usage.md)
for the detailed behavior and boundaries.

## Documentation

- [Installation and updates](docs/installation.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Local development](docs/development.md)
- [Reusable prompts](docs/reusable-prompts.md)
- [Visual identity](docs/brand-guidelines.md)

## License and affiliation

This project is licensed under the [MIT License](LICENSE). OpenCode Toolkit is
an independent community plugin and is not part of or affiliated with the
OpenCode team.
