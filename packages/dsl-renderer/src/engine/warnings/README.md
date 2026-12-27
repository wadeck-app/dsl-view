# engine/warnings

Dev-time warnings that never change rendering.

- `boundEntryReport.ts`: dev-only, once-per-problem report of mistakes seen by generated `bind` entries.
- `propWarnings.ts`: dedupe of prop-value warnings between `coerceProp` and the schema check.
- `warnCtxPrefix.ts`: warns on `$initialLoading`-style reads that need `$ctx.`.
- `warnInvalidNodeProps.ts`: warns when a resolved prop fails the component's generated schema.
- `warnUnknownKeys.ts`: warns on authored keys the component never reads.
- `devMode.ts`: `isDevelopment`, reads `process.env.NODE_ENV` the way bundlers replace it (fails closed).

Tests sit next to the code.
