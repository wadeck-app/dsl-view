# engine

The React renderer for DSL nodes and its dev-time safety nets (warnings that never change rendering).

- `DslRenderer.tsx`: recursive node renderer; also `renderChildren`, `resolveExpressionValue`, `resolveExpressionsDeep`.
- `IssueList.tsx`: lists Zod issues in the dev-mode schema alerts.
- `LazyBoundary.tsx`: error boundary plus Suspense per lazily loaded component.
- `LazyBoundaryFallback.tsx`: fallback shown while a lazy chunk loads; warns once per mount.
- `NodeErrorBoundary.tsx`: per-node error boundary showing a box naming the failing `$type`.
- `boundEntryReport.ts`: dev-only, once-per-problem report of mistakes seen by generated `bind` entries.
- `coerceProp.ts`: coerces a prop of the wrong runtime shape to "nothing" with one named warning.
- `devMode.ts`: `isDevelopment`, reads `process.env.NODE_ENV` the way bundlers replace it (fails closed).
- `expression.ts`: expression grammar (`$path`, `!`, `==`, `&&`, `||`, `$concat`), React-free.
- `pickPropSchema.ts`: picks a component's generated node schema, only in development.
- `propWarnings.ts`: dedupe of prop-value warnings between `coerceProp` and the schema check.
- `warnCtxPrefix.ts`: warns on `$initialLoading`-style reads that need `$ctx.`.
- `warnInvalidNodeProps.ts`: warns when a resolved prop fails the component's generated schema.
- `warnUnknownKeys.ts`: warns on authored keys the component never reads.

Tests sit next to the code (`X.test.ts` tests `X.ts`). Named exceptions:
- `devChecks.productionBundle.test.ts`: dev checks are absent from a production bundle.
- `ExtensionSlot.integration.test.tsx`, `renderNodeCallback.test.tsx`: `DslRenderer` behaviours (extension slot, render callback).
- `resolveExpressionOperators.test.ts`, `resolveExpressionsDeep.test.ts`: `expression.ts` operators and `resolveExpressionsDeep`.
- `warnInvalidChildren.test.tsx`: `DslRenderer` children warnings.
