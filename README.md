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

## Documentation

- [Installation and updates](docs/installation.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Local development](docs/development.md)
- [Visual identity](docs/brand-guidelines.md)

## License and affiliation

This project is licensed under the [MIT License](LICENSE). OpenCode Toolkit is
an independent community plugin and is not part of or affiliated with the
OpenCode team.
