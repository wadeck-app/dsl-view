# utils

Pure helpers shared by dsl-ui components. Each subfolder has its own README.

- `colors/`: hue, tone and contrast maps.
- `stack/`: shared props of VerticalStack and HorizontalStack, `data-*` attributes.
- `format/`: text formatting, templated paths, link targets, column mapping.
- `dom/`: focus trap, scroll and overflow hooks, storage subscription.
- `diagnostics/`: authoring-mistake reports and option checks.
- `errors.ts`: text of any thrown value.
- `contentKey.ts`: never-throwing content key to tell real data changes from new identical objects; `plainFormData`.
- `resolveIcon.ts`: looks up a Lucide icon by name, `undefined` if unknown.

Tests sit next to the code.
