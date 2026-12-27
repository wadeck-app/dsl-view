# theme

Package-level tests on the stylesheet and the design tokens (`../theme.css`, the Tailwind preset, component sources). No source files.

- `theme.test.ts`: contract test on the stylesheet text (jsdom loads no CSS).
- `themeTokensDefined.test.ts`: every theme-named colour utility used in a component is defined by the preset.
- `surfaceLevels.test.ts`: surface levels and the contrast of progress tracks (WCAG non-text).
- `hoverOverlay.test.ts`: the ghost button hover fill stays visible over any surface (DSL-95).
- `responsivePairs.test.ts`: base plus breakpoint utility pairs do not lose to another stylesheet's copy.
- `scrollRadius.test.ts`: scrollbar track inset follows the container radius (DSL-98).
