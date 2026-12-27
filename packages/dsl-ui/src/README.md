# dsl-ui src

Source of `@wadeck-app/dsl-ui`: generic React components for DSL pages, plus theme, dates and test kit.

- `components/`: the components, by category (controls, display, form, layout, navigation, overlay, table, dev).
- `context/`: theme and URL-param contexts.
- `dates/`: date settings and formatting.
- `hooks/`: shared React hooks.
- `utils/`: pure helpers (colors, text, class maps, focus, storage, diagnostics).
- `schemas/`: generated Zod node schemas.
- `fonts/`: bundled Inter font files.
- `examples/`: Storybook example pages.
- `__mocks__/`: Vitest stubs of positioning libraries.
- `surface/`: tests of the public surface.
- `theme/`: tests of the stylesheet and tokens.
- `generatedEntries/`: tests through the generated registry.
- `index.ts`: package entry, re-exports the public API.
- `RouterContext.ts`: router service context and `useRouter`.
- `hostContexts.ts`: names of the contexts a component may need from the host.
- `fakeHost.testkit.ts`: unpublished stand-in for a host's source and action types.
- `known-keys.json`: GENERATED per-component keys, slots and context requirements.
- `theme.css`: design tokens, the file consumers import.
- `styles.css`: entry of the compiled stylesheet `@wadeck-app/dsl-ui/styles.css`.
- `storybook.css`: Storybook stylesheet, imports `theme.css`.
- `storybook-preview.tsx`: Storybook preview wrapper for dsl-ui and apps using it.
- `test-setup.ts`, `test-utils.tsx`, `testVendor.d.ts`: Vitest setup, shared helpers, type stub for a test-only dependency.

Root tests: `registry.robustness` sweeps odd prop values over every component, `showcaseFrames.smoke` renders each showcase frame; the others sit next to their subject (`RouterContext`, `hostContexts`, `fakeHost.testkit.drift`, `storybook-preview`, `styles`, `tailwind-preset`).
