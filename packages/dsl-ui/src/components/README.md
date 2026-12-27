# components

The dsl-ui components, one folder per category. Component files keep their paths: consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/<folder>/<File>.js`.

- `controls/`: interactive controls (buttons, selects, toggles and the like).
- `display/`: read-only display (text, icons, badges, media).
- `form/`: form fields and form building blocks.
- `layout/`: page and shell structure, stacks, cards, sections, theming scopes.
- `navigation/`: links, tabs, breadcrumbs, steppers, trees.
- `overlay/`: dialogs, drawers, popovers, menus, tooltips, toasts.
- `table/`: DataTable and its search, filter, sort, pagination and bulk-action parts.
- `dev/`: development-only tools (A/B experiments dock, native-control guard).
- `_internal/`: components shared by others, not for YAML use.
- `test-utils.tsx`: shared test helper (mock toast provider).

The root tests are cross-component: `buttonConformance`, `libraryGaps`, `machineGaps`, `oddValues` and `unknownChoice.noUndefinedClass` guard shared button behaviour, reported gaps, odd prop values and unknown choices.
