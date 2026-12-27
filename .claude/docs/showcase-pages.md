# Showcase module: hand-written pages and open points

Part of `packages/app-module-showcase/README.md`.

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
