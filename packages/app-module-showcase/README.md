# showcase

An app-module (`app-module-showcase`, id `showcase`) that shows every dsl-ui registry component with live controls. Plan: `.claude/plans/2026-11-14_showcase-app-module.md`.

| Path | Content |
|---|---|
| (this package) | The module: `manifest.json` and `src/`. `src/dsl-views/components-*.yaml` are generated; `home.yaml` is hand-written. |
| `.scripts/generate-views.mjs` | Writes the generated views from `.claude/docs/inventory.md` and dsl-ui's shipped node schemas. |
| `scripts/samples.json` | Per-component overrides: `defaults`, `controls` (optional free props to expose), `props` (literal props for required non-scalar props), `skip`. |

Outside the module folder on purpose: `app-core-cli check` rejects any extra folder at the module root.

## Commands

```sh
# dsl-ui must be built first (the generator reads packages/dsl-ui/dist)
node packages/app-module-showcase/.scripts/generate-views.mjs
node --test packages/app-module-showcase/.scripts/generate-views.test.mjs   # fails when a generated view is stale
app-core-cli check packages/app-module-showcase
app-core-cli dev packages/app-module-showcase --watch --port 4871   # 4850 is the real app-core
```

## Frames

Each component gets a `Card` whose header tags are its registry name, category and folder. Controls are derived from the node schema: enum to `FieldSelect`, boolean to `Switch`, string to `FieldText`, number to `FieldNumber`, all bound to page `$vars`. Enums and booleans start at their first value, which is not always the component's own default. An optional free string or number is left unset unless listed under `controls`.

A component with a required prop that is not a scalar (a list, a node) is "described only" until `samples.json` gives it a literal `props` entry. The generator prints the counts.

## Hand-written pages

| Page | Shows |
|---|---|
| Overview | Entry points |
| Assets | `DataTable`, row actions, `DialogForm` create/edit, delete confirmation |
| Asset (route `/assets/:id`) | `Form` with optimistic locking (`version`, HTTP 409, "Simulate another user saving"), manifest tabs (Details, History) |
| Loan request | `Stepper` wizard on page variables |
| Reservations | Select fed by a source, date fields, an action with a body, HTTP 409 on overlapping dates |
| Interactions | A brain re-run by a page variable, a filter kept in the URL, a forced dark `ThemeScope` |
| Settings | `Tabs`, `Collapsible`, `Switch`, `ThemePicker` |
| States | Error toasts (short, long path, 100-character word), source failure, loading, empty list |
| Button waits (route `/button-waits`) | The one wait effect of every button (a lit ring just outside the border) on a filled, an outline, a danger, a danger-outline, an icon-only and an icon button, each clickable at once; the call answers after 4 seconds |
| Menu figures | The "Assets" (tone warning) and "Reservations" (tone info) entries carry a `count` in `manifest.json`, read from `/counts/loaned` and `/counts/reservations` every 10 s: the indicator badge of the side menu |
| Header trail | `PageHeader placement: trail` with `headerActions` (a list) moved into the shell's trail row |
| Collapsible menu | The manifest flag `navigation: collapsible` and the menu-only flags |
| Dashboard widget | `StatTile` sized by the manifest (`width`, `height`) |

## Not done yet

- Server-side list filters (blocked by the optional-placeholder finding in the plan) and an `AbTest` example (it only does something when the shell runs experiments).
- CI: the staleness test runs in the publish workflow; `app-core-cli check` runs by hand only (the CLI is not installed in CI).

## Registering in the real app-core

`dev` runs a separate app-core. To see the module in the one on this machine (port 4850), package it and register the manifest by path; app-core has no `register` command, the call is the one of the SDK `register` subpath:

```sh
cd packages/app-module-showcase
BUNDLE_VERSION=<yyyy.mm.dd>-<n> app-core-cli package .      # no leading zero in <n>: it must be valid semver
curl -X POST localhost:4850/api/modules/register -H 'Content-Type: application/json' \
  -d '{"id":"showcase","source":{"type":"file","path":"<absolute path of dist-module/manifest.json>"}}'
```

Registering again reloads the module (run `package` first after a change). `POST /api/modules/unregister` with `{"id":"showcase"}` removes it. The module stays tied to that `dist-module` folder; it is not published to npm.
