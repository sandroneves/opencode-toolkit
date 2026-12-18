# Local development

[← OpenCode Toolkit](../README.md)

This guide is for developing from a source checkout. It is not needed when
installing the plugin through `opencode plugin add`.

## Requirements

- Node.js 22.12 or newer.
- npm.
- OpenCode Desktop with GUI plugin support.

## Install dependencies and run checks

From the repository root:

```sh
npm install
npm run check:gui
npm test
npm run typecheck
```

The repository defines these scripts:

| Command | Purpose |
| --- | --- |
| `npm run check:gui` | Validate the native manifest/package layout and type-check GUI JavaScript against the SDK declarations. |
| `npm test` | Run the automated test suite. |
| `npm run typecheck` | Run TypeScript type checking without emitting files. |

The native GUI is CommonJS source under `gui/`, loaded from `gui/plugin.toml`;
there is no GUI bundling or watch-build step. Local prompt and meeting file
operations use the app's `PluginDataDir` and the fixed helper launched through
the host Process service. Tests use synthetic data; they do not touch the
active OpenCode profile.

## Load the source checkout in OpenCode

Add the absolute path to this source checkout to the `plugins` array in your
global `opencode.json`. Replace the example path with the repository's actual
location; on Windows, forward slashes are valid:

```json
{
  "plugins": ["C:/path/to/opencode-toolkit"]
}
```

Run the checks above after changes. Loading this checkout into Desktop is a
separate manual compatibility check; the source contract and type-check do not
prove that a particular Desktop build discovers or loads the manifest.

For GitHub installation and update options, see
[Installation and updates](installation.md).

For OpenCode's plugin configuration and loading rules, see the
[OpenCode Plugins documentation](https://opencode.ai/docs/plugins/).
