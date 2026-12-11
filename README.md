# OpenCode Toolkit

OpenCode plugin adding useful tools and features for session management and productivity.

## Features

- Move the current session to another project from the project menu.
- Use the OpenCode interface language: English, Portuguese, or Spanish. English is the fallback.
- Choose a folder with the native directory picker in OpenCode Desktop when connected to a local server. For browser
  sessions or remote servers, enter the absolute path visible to the server.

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

With a session open, open the current project's location menu in the session header and choose **Move session to another
project**. Select an existing project folder. OpenCode moves the session at a safe delivery boundary; if it is running,
the move may wait until that boundary.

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
