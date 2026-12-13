# Spec: Toolkit Runtime Consolidation — V1

## Objective

Make the existing OpenCode Toolkit a single installable plugin package
with an OpenCode server part and a Desktop GUI part. Retain session moving
and provide the shared server RPC and GUI/main-process lifecycles needed by
the provider-usage and scheduled-prompts modules. Keep the
`opencode-toolkit` package identity. Do not deactivate either standalone
plugin as part of this module.

## Tech Stack

- OpenCode GUI plugin API `@opencode/plugin` 2.5.1.
- TypeScript, SolidJS, and Vite.
- Node.js 22.12 or newer; npm.
- Vitest for repository tests.

## Commands

- Build: `npm run build:gui`
- Test: `npm test`
- Typecheck: `npm run typecheck`

## Project Structure

- `src/index.ts` — server `Plugin.define` entry for server-side providers
  and RPC registration.
- `src/gui.tsx` — GUI `Plugin.define` entry, composing window setup and
  Desktop main-process setup.
- `src/session-move.ts` and `src/project-menu-targets.ts` — existing
  session-moving behavior, retained without behavior changes.
- Feature modules provide server, GUI, GUI-main, and RPC setup functions
  to the appropriate package part in their respective specs.
- `package.json` — exports the server entry and
  `./gui-experimental` bundle as parts of one plugin package.
- `tests/` — Vitest tests for runtime composition and existing behavior.
- `dist/gui-experimental.cjs` — built package entry used by OpenCode.

## Code Style

Follow the current TypeScript/SolidJS style and use the installed
`@opencode/plugin` contracts. Keep package parts declarative and delegate
feature-specific behavior to modules. Example shape:

```tsx
export default GuiPlugin.define({
  setup(ctx) {
    setupToolkitGui(ctx)
    setupFeatureGuis(ctx)
  },
  main(ctx) {
    setupDesktopMainFeatures(ctx)
  },
})
```

The server part separately registers server-only features and RPC
implementations under the package's `opencode-toolkit` identity.

## Testing Strategy

- Preserve and run the existing session-moving unit tests.
- Add focused tests proving server, GUI-window, and Desktop main setups
  are composed once and the existing command, menu action, and shortcut
  remain registered.
- Run `npm test`, `npm run typecheck`, and `npm run build:gui` after runtime
  changes.
- Runtime/manual verification in OpenCode Desktop is separate from local
  unit, typecheck, and bundle-build evidence.

## Boundaries

- Always: retain current session-moving behavior; expose server and GUI
  parts from one `opencode-toolkit` package; make setup cleanup safe for
  timers and listeners introduced by feature modules.
- Ask first: change the installed plugin configuration or perform a
  cutover; read or write the local OpenCode database; remove either
  standalone plugin.
- Never: run two schedulers for the same tasks during cutover; change or
  delete legacy plugin data without a verified backup.

## Success Criteria

- The package exports its server part and one GUI bundle containing the
  composed Desktop GUI and main setups.
- The existing session-move command, project menu item, header action, and
  `mod+shift+m` shortcut remain available.
- Runtime setup for a feature is not registered twice when multiple
  windows are open.
- Build, typecheck, and tests pass without changing existing session-move
  behavior.
- Neither original plugin is disabled or uninstalled by this module.

## Out of Scope (Deferred)

- Provider quota and local usage analytics; specified by `provider-usage`.
- Scheduled-task UI and execution behavior; specified by
  `scheduled-prompts`.
- Scheduled-task database migration; specified by
  `scheduled-data-migration`.

## Open Questions

- None for this module. The actual legacy database namespaces and migration
  write procedure remain open for the `scheduled-data-migration` spec.
