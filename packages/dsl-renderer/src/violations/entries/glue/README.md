# entries/glue

No data loading, polling or URL reading in business components.

- `noGlueInBusiness.ts`: direct glue in a component.
- `noGlueViaHelper.ts`: glue reached through imported helpers.

Each file re-exports one rule of `#src/violations/rules.js` as `rule`.
