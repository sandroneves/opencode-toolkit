# Spec: Toolkit Runtime Consolidation — V1

## Objective

Make the existing OpenCode Toolkit a single installable plugin package
with an OpenCode server part and a native Desktop GUI part. Retain session
moving and provide server RPC, window, and app lifecycles for the integrated
features. Keep the `opencode-toolkit` package identity. Do not deactivate
either standalone plugin as part of this module. The native GUI source
contract does not establish compatibility with any particular installed
Desktop build.

## Tech Stack

- OpenCode native GUI contract `1.21`, authored against
  `@opencode/plugin` 2.6.2.
- TypeScript for the server; CommonJS JavaScript and native host UI nodes for
  the GUI. The GUI has no bundling step.
- Node.js 22.12 or newer; npm.
- Vitest for repository tests.

## Commands

- GUI contract check: `npm run check:gui`
- Test: `npm test`
- Typecheck: `npm run typecheck`

## Project Structure

- `src/index.ts` — server `Plugin.define` entry for server-side providers
  and RPC registration.
- `gui/plugin.toml` — native GUI manifest and declared capabilities/stores.
- `gui/init.js`, `gui/window-ui.js` — native window entry and contributions.
- `gui/app.js`, `gui/app-setup.js` — app lifecycle and local-data/scheduler
  contracts.
- `gui/storage-helper.js` — fixed app-local helper for validated local file
  operations.
- `gui/runtime/` — checked-in CommonJS runtime modules used by the app half.
- `src/session-move.ts` and `src/project-menu-targets.ts` — existing
  session-moving behavior, retained without behavior changes.
- Feature modules provide server RPC and domain logic; local prompt and
  meeting data stays in the app half.
- `package.json` — exports the server entry and points
  `./gui-experimental` at `gui/plugin.toml`.
- `tests/` — Vitest tests for runtime composition and existing behavior.

## Code Style

Use the installed native GUI declarations and host UI APIs. Keep the server,
window, and app responsibilities separate. The GUI entries are CommonJS:

```js
module.exports = plugin.defineWindow(setupWindow)
module.exports = plugin.defineApp(setupApp)
```

Use native `ui.*` nodes and declared contributions in the window half.
Keep local prompt/meeting file operations in the app half; use explicit
`server: "local"` for Toolkit server RPCs.

## Testing Strategy

- Preserve and run the existing session-moving unit tests.
- Add focused tests proving server, GUI-window, and app setups are composed
  once and the existing command, menu action, and shortcut remain registered.
- Run `npm test`, `npm run typecheck`, and `npm run check:gui` after runtime
  changes.
- Runtime/manual verification in OpenCode Desktop is separate from local
  unit, typecheck, and native contract-check evidence.

## Boundaries

- Always: retain current session-moving behavior; expose server and native GUI
  parts from one `opencode-toolkit` package; make setup cleanup safe for
  timers and listeners introduced by feature modules.
- Ask first: change the installed plugin configuration or perform a
  cutover; read or write the local OpenCode database; remove either
  standalone plugin.
- Never: run two schedulers for the same tasks during cutover; change or
  delete legacy plugin data without a verified backup.

## Success Criteria

- The package exports its server part and native GUI manifest with separate
  window/app entries.
- The existing session-move command, project menu item, header action, and
  `mod+shift+m` shortcut remain available.
- Runtime setup for a feature is not registered twice when multiple
  windows are open.
- Native contract check, typecheck, and tests pass without changing session-move
  behavior.
- Neither original plugin is disabled or uninstalled by this module.

## Out of Scope (Deferred)

- Provider quota and local usage analytics; specified by `provider-usage`.
- Scheduled-task UI and execution behavior; specified by
  `scheduled-prompts`.
- Scheduled-task database migration; specified by
  `scheduled-data-migration`.

## Open Questions

- Exact Desktop runtime compatibility remains user-validated. Legacy storage
  source discovery and real-data migration remain governed by the
  `scheduled-data-migration` spec and Update 016.
