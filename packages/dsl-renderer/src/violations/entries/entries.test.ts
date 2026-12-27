import { describe, expect, it } from 'vitest';

import * as rules from '#src/violations/rules.js';
import { forkBudget, forkContract, noDuplicateOfDslUi, noStylingInBusiness } from '#src/violations/rules.js';
import { rule as forkBudgetRule } from './fork/forkBudget.js';
import { rule as componentSizeRule } from './component/componentSize.js';
import { rule as componentHasStoryRule } from './component/componentHasStory.js';
import { rule as noGlueRule } from './glue/noGlueInBusiness.js';
import { rule as noGlueViaHelperRule } from './glue/noGlueViaHelper.js';
import { rule as noCssScopeRule } from './styling/noCssScope.js';
import { rule as experimentExpiryRule } from './experiment/experimentExpiry.js';
import { rule as experimentActiveRule } from './experiment/experimentActive.js';
import { rule as experimentUndeclaredRule } from './experiment/experimentUndeclared.js';
import { rule as noLookPinningTestsRule } from './styling/noLookPinningTests.js';
import { rule as noHandwrittenCssRule } from './styling/noHandwrittenCss.js';
import { rule as forkDrawsSomethingRule } from './fork/forkDrawsSomething.js';
import { rule as forkNativeControlsRule } from './fork/forkNativeControls.js';
import { rule as forkContractRule } from './fork/forkContract.js';
import { rule as noDuplicateRule } from './fork/noDuplicateOfDslUi.js';
import { rule as noStylingRule } from './styling/noStylingInBusiness.js';

/*
 * The `violations` runner loads a package rule from a config key (`'@wadeck-app/dsl-renderer/violations/fork-contract': true`) and
 * reads ONE `rule` export per subpath, so a consumer needs no local one-line file (which the runner would ask to test).
 */
describe('one subpath per rule for the violations runner', () => {
	it('exports each rule under the name `rule`', () => {
		expect(noStylingRule).toBe(noStylingInBusiness);
		expect(forkContractRule).toBe(forkContract);
		expect(noDuplicateRule).toBe(noDuplicateOfDslUi);
		expect(forkBudgetRule).toBe(forkBudget);
		expect(componentSizeRule).toBe(rules.componentSize);
		expect(componentHasStoryRule).toBe(rules.componentHasStory);
		expect(noGlueRule).toBe(rules.noGlueInBusiness);
		expect(noGlueViaHelperRule).toBe(rules.noGlueViaHelper);
		expect(noCssScopeRule).toBe(rules.noCssScope);
		expect(experimentExpiryRule).toBe(rules.experimentExpiry);
		expect(experimentActiveRule).toBe(rules.experimentActive);
		expect(experimentUndeclaredRule).toBe(rules.experimentUndeclared);
		expect(noLookPinningTestsRule).toBe(rules.noLookPinningTests);
		expect(noHandwrittenCssRule).toBe(rules.noHandwrittenCss);
		expect(forkDrawsSomethingRule).toBe(rules.forkDrawsSomething);
		expect(forkNativeControlsRule).toBe(rules.forkNativeControls);
	});
});
