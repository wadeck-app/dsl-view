# violations/entries

One file per rule, each re-exporting a single rule of `../rules.ts` as `rule` so the `violations` runner can load it by file. Kept flat: the published subpath (`@wadeck-app/dsl-renderer/violations/<rule>`) comes from `package.json` exports, and a subfolder would need a `../../` import (banned by `ts/no-deep-relative`).

- `componentHasStory.ts`, `componentSize.ts`, `noLookPinningTests.ts`: component quality rules.
- `experimentActive.ts`, `experimentExpiry.ts`, `experimentUndeclared.ts`: dated `@experiment` declarations.
- `forkBudget.ts`, `forkContract.ts`, `forkDrawsSomething.ts`, `forkNativeControls.ts`: rules on hand-written forks.
- `noCssScope.ts`, `noHandwrittenCss.ts`, `noStylingInBusiness.ts`: styling rules.
- `noDuplicateOfDslUi.ts`: a component must not duplicate one dsl-ui offers.
- `noGlueInBusiness.ts`, `noGlueViaHelper.ts`: no data loading, polling or URL reading in business components.

Tests: `entries.test.ts` checks that every entry exports its rule.
