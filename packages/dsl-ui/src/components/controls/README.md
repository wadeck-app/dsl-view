# controls

Interactive controls: buttons, toggles, radios, checkboxes, selects, sliders and list rows.

- `buttons/`: Buttons of every kind and their shared base, context and loading effect.
- `pickers/`: Color picker and slider.
- `rows/`: Selectable list rows.
- `selects/`: Selects, segmented and theme choices.
- `toggles/`: Checkboxes, radios, switches and live toggles.
- `index.ts`: package barrel of this folder.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`). A move changes the published `dist/components/controls/...` path: consumers regenerate their entries on the next dsl-ui bump (import from the package root in hand-written code).
