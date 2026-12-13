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
npm run build:gui
npm test
npm run typecheck
```

The repository defines these scripts:

| Command | Purpose |
| --- | --- |
| `npm run build:gui` | Build the GUI plugin bundle. |
| `npm test` | Run the automated test suite. |
| `npm run typecheck` | Run TypeScript type checking without emitting files. |

## Load the source checkout in OpenCode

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

For GitHub installation and update options, see
[Installation and updates](installation.md).

For OpenCode's plugin configuration and loading rules, see the
[OpenCode Plugins documentation](https://opencode.ai/docs/plugins/).
