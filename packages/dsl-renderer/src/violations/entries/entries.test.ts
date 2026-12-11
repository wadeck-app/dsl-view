import { describe, expect, it } from 'vitest';

import { forkBudget, forkContract, noDuplicateOfDslUi, noStylingInBusiness } from '../rules.js';
import { rule as forkBudgetRule } from './forkBudget.js';
import { rule as forkContractRule } from './forkContract.js';
import { rule as noDuplicateRule } from './noDuplicateOfDslUi.js';
import { rule as noStylingRule } from './noStylingInBusiness.js';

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
	});
});
