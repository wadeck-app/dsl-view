# entries/fork

Rules on hand-written forks.

- `forkBudget.ts`: fork budget.
- `forkContract.ts`: `@fork` block contract.
- `forkDrawsSomething.ts`: a fork must draw something.
- `forkNativeControls.ts`: no native controls in a fork.
- `noDuplicateOfDslUi.ts`: a component must not duplicate one dsl-ui offers.

Each file re-exports one rule of `#src/violations/rules.js` as `rule`.
