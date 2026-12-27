# violations/entries

One file per rule, each re-exporting a single rule of `#src/violations/rules.js` as `rule` so the `violations` runner can load it by file. The published subpath (`@wadeck-app/dsl-renderer/violations/<rule>`) is set in `package.json` exports, so folders here are free.

- `component/`: component quality rules.
- `experiment/`: dated `@experiment` declarations.
- `fork/`: rules on hand-written forks, `noDuplicateOfDslUi`.
- `glue/`: no data loading, polling or URL reading in business components.
- `styling/`: styling rules.

Tests: `entries.test.ts` checks that every entry exports its rule.
