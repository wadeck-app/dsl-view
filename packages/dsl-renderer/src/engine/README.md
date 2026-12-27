# engine

The React renderer for DSL nodes and its dev-time safety nets (warnings that never change rendering).

- `DslRenderer.tsx`: recursive node renderer; also `renderChildren`, `resolveExpressionValue`, `resolveExpressionsDeep`.
- `boundaries/`: error and loading boundaries (LazyBoundary, NodeErrorBoundary, IssueList).
- `warnings/`: dev-time warnings that never change rendering (boundEntryReport, propWarnings, warnCtxPrefix, warnInvalidNodeProps, warnUnknownKeys, devMode).
- `coerceProp.ts`: coerces a prop of the wrong runtime shape to "nothing" with one named warning.
- `expression.ts`: expression grammar (`$path`, `!`, `==`, `&&`, `||`, `$concat`), React-free.
- `pickPropSchema.ts`: picks a component's generated node schema, only in development.

Tests sit next to the code (`X.test.ts` tests `X.ts`). Named exceptions:
- `devChecks.productionBundle.test.ts`: dev checks are absent from a production bundle.
- `ExtensionSlot.integration.test.tsx`, `renderNodeCallback.test.tsx`: `DslRenderer` behaviours (extension slot, render callback).
- `resolveExpressionOperators.test.ts`, `resolveExpressionsDeep.test.ts`: `expression.ts` operators and `resolveExpressionsDeep`.
- `warnInvalidChildren.test.tsx`: `DslRenderer` children warnings.
