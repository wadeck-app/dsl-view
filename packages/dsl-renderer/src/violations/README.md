# violations

Rules of the `violations` runner for the hand-written components of a DSL app: business components (logic, no look), and forks (components that draw because dsl-ui could not). Exposed through `publicApi.ts`.

- `entries/`: one file per rule, re-exporting it from `rules.ts`.
- `cssScope.ts`: finds Tailwind `important` config and `*Scope` wrapper components, from the syntax tree.
- `experimentExpiry.ts`: parses `@experiment` comments and computes expiry.
- `forkBlock.ts`: parses and validates the `@fork` block of a fork file.
- `forkMarkup.ts`: detects native controls and forks that draw nothing of their own.
- `forkReport.ts`: collects `@fork` blocks across repositories, grouped by requested name (the dsl-ui backlog).
- `glueInComponent.ts`: finds fetch, timers and URL reads inside a business component.
- `glueViaHelper.ts`: same, reached through imported helpers.
- `publicApi.ts`: public exports of the rules and analyzers.
- `rules.ts`: the rule definitions (`dslLibRules` and each rule).
- `sourceShape.ts`: parser-free facts: code lines, handwritten stylesheet, look-pinning tests.
- `stylingInComponent.ts`: finds markup, styles, classes and styling imports in a business component.

Tests sit next to the code (`X.test.ts` tests `X.ts`). Named exceptions:
- `forkBudget.test.ts`, `forkLocations.test.ts`: fork rules in `rules.ts`.
- `moreRules.test.ts`, `rules.severity.test.ts`: other `rules.ts` rules and severities.
- `componentHasStory.test.ts`, `noCssScope.test.ts`, `noGlueInBusiness.test.ts`, `noGlueViaHelper.test.ts`: the rule of that name, in `rules.ts`.
- `stylingTsFiles.test.ts`: `stylingInComponent.ts` on plain `.ts` files.
