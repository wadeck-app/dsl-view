# surface

Package-level tests guarding the public surface of `@wadeck-app/dsl-ui`. No source files.

- `public-surface.test.ts`: every registry-annotated component is reachable from the package entry.
- `shellBadgePublic.test.tsx`, `authoringReportExports.test.ts`: specific exports stay public.
- `known-keys.test.ts`: `../known-keys.json` matches the components.
- `slotVocabulary.test.ts`: every tag a `@slot` names exists on a component.
- `iconProps.manifest.test.ts`: components taking an icon name keep their `@iconProp` tag.
- `authoringDiagnostics.productionBundle.test.ts`, `dates.productionBundle.test.ts`: authoring warnings are absent from a production bundle.
