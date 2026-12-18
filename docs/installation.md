# Installation and updates

[← OpenCode Toolkit](../README.md)

This guide covers installing OpenCode Toolkit from GitHub, using a local source
checkout, and updating either kind of installation.

## Requirements

- OpenCode Desktop with GUI plugin support.
- Node.js 22.12 or newer and npm.
- Git available on `PATH` for Git-based installation.

If Git is unavailable, or the configured local plugin folder does not contain
Git metadata, use the [source archive method](#install-or-update-from-a-source-archive).

## Install through the OpenCode CLI

Run:

```sh
opencode plugin add github:sandroneves/opencode-toolkit#main
```

Update this CLI-managed installation with:

```sh
opencode plugin update 'github:sandroneves/opencode-toolkit#main'
```

The repository includes the built GUI bundle, so a normal Git-based install or
update does not need a local build.

## Use a local Git clone

If Git-based installation fails during repository preparation, clone the
repository into a global plugin directory and configure that clone explicitly.
For example, in PowerShell:

```powershell
$pluginDir = "$env:USERPROFILE\.config\opencode\plugins\opencode-toolkit"
git clone https://github.com/sandroneves/opencode-toolkit.git $pluginDir
```

Add the clone's absolute path to the global `opencode.json` or `opencode.jsonc`
`plugins` array. For example:

```json
{
  "plugins": ["file:///C:/Users/your-name/.config/opencode/plugins/opencode-toolkit"]
}
```

Replace `your-name` with the Windows profile folder. A local-path installation
is not updated by `opencode plugin update`. Update the clone with:

```powershell
git -C "$env:USERPROFILE\.config\opencode\plugins\opencode-toolkit" pull --ff-only origin main
```

## Install or update from a source archive

Use this method if Git is unavailable or the configured plugin folder has no
`.git` metadata:

1. Download and extract the latest `main` archive from
   <https://github.com/sandroneves/opencode-toolkit/archive/refs/heads/main.zip>.
2. Back up the configured plugin directory, then replace its contents with the
   extracted `opencode-toolkit-main` directory at the same path.
3. If `package-lock.json` changed, run `npm ci` in the plugin directory. The
   repository includes the built GUI bundle, so a build is not needed for a
   normal update.
4. Run `/reload` in OpenCode or restart the desktop app to load the updated
   plugin.

Keep the backup until OpenCode loads the plugin successfully. The archive
method updates a local-path installation; it does not change the global plugin
configuration.

## OpenCode documentation

For current details on plugin configuration and CLI commands, see the
[OpenCode Plugins documentation](https://opencode.ai/docs/plugins/).
