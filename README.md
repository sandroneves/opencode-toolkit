<h1 align="center">
  <img src="assets/brand/social-preview.png" alt="OpenCode Toolkit — session management and productivity tools for your OpenCode workflow." width="100%">
</h1>

OpenCode plugin adding useful tools and features for session management and productivity.

## Features

- Move the current session from the project submenu, session header, or command palette. The default shortcut is
  `mod+shift+m`.
- Follow the OpenCode interface language: English, Portuguese, Spanish, Italian, French, German, or Chinese (Simplified
  and Traditional). English is the fallback.

## Requirements

- OpenCode Desktop with GUI plugin support.
- Git available on `PATH` for installation from GitHub.
- Node.js 22.12 or newer and npm.

The OpenCode GUI plugin API is experimental and may change between releases.

## Install from GitHub

The built GUI bundle, `dist/gui-experimental.cjs`, is included in this repository
so OpenCode can load the plugin from Git without building it during installation.
The development build uses `build:gui` because npm treats a script named `build`
as a reason to prepare a Git dependency during installation.
For a CLI-managed installation, run:

```sh
opencode plugin add github:sandroneves/opencode-toolkit#main
```

Update this installation with:

```sh
opencode plugin update 'github:sandroneves/opencode-toolkit#main'
```

If Git-based installation fails during repository preparation, clone the
repository into a global plugin directory and configure that clone explicitly.
For example, in PowerShell:

```powershell
$pluginDir = "$env:USERPROFILE\.config\opencode\plugins\opencode-toolkit"
git clone https://github.com/sandroneves/opencode-toolkit.git $pluginDir
```

Then add the clone's absolute path to the global `opencode.json(c)`, for example
`file:///C:/Users/your-name/.config/opencode/plugins/opencode-toolkit` (replace
`your-name` with the Windows profile folder). A local-path installation is not
updated by `opencode plugin update`; update that clone with:

```powershell
git -C "$env:USERPROFILE\.config\opencode\plugins\opencode-toolkit" pull --ff-only origin main
```

If Git is unavailable or the local plugin folder has no `.git` metadata, use the
GitHub source archive instead:

1. Download and extract the latest `main` archive from
   `https://github.com/sandroneves/opencode-toolkit/archive/refs/heads/main.zip`.
2. Back up the configured plugin directory, then replace its contents with the
   extracted `opencode-toolkit-main` directory at the same path.
3. If `package-lock.json` changed, run `npm ci` in the plugin directory. The
   repository includes the built GUI bundle, so a build is not needed for a
   normal update.
4. Run `/reload` in OpenCode (or restart the desktop app) to load the updated
   plugin.

Keep the backup until OpenCode loads the plugin successfully. The archive
method updates a local-path installation; it does not change the global plugin
configuration.

## Local development

The local plugin path below is for developing from a source checkout. It is not
needed when installing the plugin with `opencode plugin add` above.

Install dependencies and build the GUI bundle:

```sh
npm install
npm run build:gui
npm test
npm run typecheck
```

Add the absolute path to this source checkout to the `plugins` array in your
global `opencode.json`. Replace the example path with the repository's actual
location; on Windows, forward slashes are valid:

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
