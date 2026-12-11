# OpenCode Toolkit

OpenCode plugin adding useful tools and features for session management and productivity.

## Features

- Move the current session from the project submenu, session header, or command palette. The default shortcut is
  `mod+shift+m`.
- Follow the OpenCode interface language: English, Portuguese, Spanish, Italian, French, German, or Chinese (Simplified
  and Traditional). English is the fallback.

## Requirements

- OpenCode Desktop with GUI plugin support.
- Node.js 22.12 or newer and npm.

The OpenCode GUI plugin API is experimental and may change between releases.

## Local development

Install dependencies and build the GUI bundle:

```sh
npm install
npm run build
npm test
npm run typecheck
```

Add the absolute path to this repository to the `plugins` array in your global `opencode.json`:

```json
{
  "plugins": ["C:/path/to/opencode-toolkit"]
}
```

Rebuild after changes. For watch mode, run:

```sh
npx vite build --watch
```

## Move a session

With a session open, select **Move session to another project** from the current project's location menu, the session
header's **Actions** menu (three-line icon), or the command palette. The default `mod+shift+m` shortcut can be changed in
**Settings > Shortcuts**.
Choose a destination from the searchable project list; it lists projects known to the same OpenCode server and omits the
current project. OpenCode moves the session at a safe delivery boundary; if it is running, the move may wait until that
boundary.

The move changes the session's project directory; it does not move project files.

## Install from GitHub

Build the GUI bundle and commit `dist/gui-experimental.cjs` along with the source. The bundle is included in this repository
so OpenCode can load the plugin from Git without running a build during installation.

After pushing the repository, install it with the OpenCode CLI:

```sh
opencode plugin add github:OWNER/opencode-toolkit#main
```

Replace `OWNER` with the GitHub account or organization that owns the repository. The `main` branch target can receive
updates; review changes before running `opencode plugin update opencode-toolkit`.
