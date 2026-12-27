# layout

Page structure: app shell, panes, headers, cards, stacks, scopes and sections.

- `actions/`: Action bars and rows: ActionBar, CardActions, TableRowActions, DialogFooter.
- `cards/`: Card, its ribbon and StatTile.
- `header/`: Header actions and their provider, slot and context.
- `scopes/`: Theme, accent and surface-level scopes and their helpers.
- `sections/`: Section, PageSection, PageContent and Collapsible.
- `shell/`: App shell, nav bar, side menu, tabs and their sizing hooks.
- `split/`: Split layouts, resize handle and scroll area.
- `stacks/`: Horizontal and vertical stacks, Divider and Portal.
- `PageHeader.tsx`: compatibility path of `PageSection` for entries generated before the rename; warns and renders `PageSection`. Stays at this path on purpose.
- `index.ts`: published barrel of the folder.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`). A move changes the published `dist/components/layout/...` path: consumers regenerate their entries on the next dsl-ui bump (import from the package root in hand-written code).
