# CODEMAP

Quick inventory: concept -> where. Folder READMEs list every file; this is the entry point.

## Packages

| Package | What |
|---|---|
| `packages/dsl-renderer` | Runtime renderer, page runner, Vite build plugins, DSL compiler, violation rules (`@wadeck-app/dsl-renderer`) |
| `packages/dsl-ui` | Generic React components registered for YAML views (`@wadeck-app/dsl-ui`) |
| `packages/app-module-showcase` | App-module showing every dsl-ui component with live controls (generated catalog views) |
| `packages/dsl-lib-showcase` | Business-component library of the showcase (example of a consumer lib) |

## dsl-renderer (`packages/dsl-renderer/src`)

| Concept | Path |
|---|---|
| Public runtime exports | `index.ts` |
| Core recursive node renderer | `engine/DslRenderer.tsx` |
| Page lifecycle (sources, actions, vars) | `pageRunner/GenericPageRunner.tsx`, `pageRunner/useTypedSources.ts`, `pageRunner/useActionHandlers.ts`, `pageRunner/useVars.ts` |
| Expressions (`$urlParam`, `$ctx`, `$concat`) | `engine/expression.ts` |
| Host-provided source and action types | `hostTypes/sourceTypes.ts`, `hostTypes/actionTypes.ts` |
| Component registry and its fingerprint | `ComponentRegistry.ts`, `registry/registryHash.ts` |
| Action feedback (banner, confirm, notifier) | `feedback/` |
| Static key checks of a YAML document | `validation/dslKeys.ts`, `validation/nodeKeyCheck.ts` |
| Routes from page `$route` | `routing/routeBuilder.ts` |
| Vite plugins (entries, page types, routes) | `build/entriesGenerator.ts`, `build/pageTypesGenerator.ts`, `build/routesGenerator.ts` |
| CI compiler (YAML to artifact + diagnostics) | `build/dslCompiler.ts` |
| Violation rules shipped to consumers | `violations/rules.ts` (one subpath export per rule) |

## dsl-ui (`packages/dsl-ui/src`)

| Concept | Path |
|---|---|
| Public exports | `index.ts` |
| Components by category (path is public API: `dist/components/<category>/<File>.js`) | `components/controls`, `display`, `form`, `layout`, `navigation`, `overlay`, `table` |
| Table, selection, filters | `components/table/DataTable.tsx`, `FilterBar` |
| Forms and fields | `components/form/` (`FieldWrapper`, `Form`, `Field*`) |
| Dialogs, drawers, tooltips, modal backdrop | `components/overlay/` |
| Theme tokens, Tailwind preset | `theme.css`, `../tailwind-preset.js`, `theme/` (tests) |
| Prop keys known to the YAML checker | `known-keys.json` (generated), `schemas/generated-node-schemas.ts` (generated) |
| Public-surface and bundle guards | `surface/`, `generatedEntries/` |
| Date formatting | `dates/` |
| Shared hooks and utilities | `hooks/` (`usePollTick`, `useTickingClock`), `utils/`, `context/` (`UrlParamContext`) |

## Commands

| Command | Where | Does |
|---|---|---|
| `npm run build` | each package | Build the package (build dsl-renderer before dsl-ui) |
| `npm run test` | each package | vitest |
| `npm run generate-known-keys` / `generate-node-schemas` | `packages/dsl-ui` | Regenerate the two generated files after a prop or description change |
| `node packages/app-module-showcase/.scripts/generate-views.mjs` | repo root | Regenerate the showcase catalog views (needs a fresh dsl-ui build) |
| `npm run storybook` | `packages/dsl-ui` | Storybook on port 6006 |
| `violations check` | repo root | Project rules; must exit 0 |

## Docs

| Doc | For |
|---|---|
| `.claude/docs/dsl-renderer-consumer-reference.md` | Every option and behaviour, version history |
| `.claude/docs/inventory.md` | Every dsl-ui component: category, props, when to use it |
| `.claude/guiding-principles.md` | UX and build rules |
| `CLAUDE.md` | Working rules for agents, where new code goes |
