# showcase

An app-module (`app-module-showcase`, id `showcase`) that shows every dsl-ui registry component with live controls. Plan: `.claude/plans/2026-11-14_showcase-app-module.md`.

| Path | Content |
|---|---|
| (this package) | The module: `manifest.json` and `src/`. `src/dsl-views/catalog/` holds the generated component pages (do not edit); the other views in `src/dsl-views/` are hand-written. |
| `.scripts/generate-views.mjs` | Writes the generated views from `.claude/docs/inventory.md` and dsl-ui's shipped node schemas. |
| `scripts/samples.json` | Per-component overrides: `defaults`, `controls` (optional free props to expose), `props` (literal props for required non-scalar props), `skip`. |

**Worked example for module authors**: the page "Business components" (`src/dsl-views/business-components.yaml`) uses three business components (`src/dsl-components/`: logic only, composed from dsl-ui) and one fork (`src/dsl-forks/TargetMeter.tsx`, with its `@fork` block and stories). The comments in those files say why each choice is made and which rule enforces it; copy the shape.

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
| Interactions | A source re-requested when a page variable changes, a filter kept in the URL, a forced dark `ThemeScope` |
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

Package and register the working tree in the running app-core (the dev profile by default; `--profile prod` targets the prod one):

```sh
cd packages/app-module-showcase
app-core-cli install-local .          # packages into dist-module, registers it, keeps the replaced path
app-core-cli install-local . --revert # goes back to the previous path (or unregisters)
```

The module ships no stylesheet of its own: it only calls dsl-ui components, whose classes the shell provides. It is not published to npm.
