import { afterEach, describe, expect, it, vi } from 'vitest';

import { componentHasStory, dslLibRules, noCssScope, noGlueInBusiness, noGlueViaHelper, experimentUndeclared, STORY_GRACE_UNTIL, GLUE_GRACE_UNTIL, GLUE_VIA_HELPER_GRACE_UNTIL, CSS_SCOPE_GRACE_UNTIL, EXPERIMENT_UNDECLARED_GRACE_UNTIL } from './rules.js';

// app-core-cli check stops on `blocking` alone, never on defaultSeverity; a rule in a dated grace starts at its own severity, so that severity must be a warning
// until the date. The standalone violations CLI reads defaultSeverity: it must say what the rule does.
const GRACES = [
	['component-has-story', componentHasStory, STORY_GRACE_UNTIL],
	['no-glue-in-business', noGlueInBusiness, GLUE_GRACE_UNTIL],
	['no-glue-via-helper', noGlueViaHelper, GLUE_VIA_HELPER_GRACE_UNTIL],
	['no-css-scope', noCssScope, CSS_SCOPE_GRACE_UNTIL],
	['experiment-undeclared', experimentUndeclared, EXPERIMENT_UNDECLARED_GRACE_UNTIL],
] as const;
const GRACE_IDS = new Set(GRACES.map(([name]) => `dsl-renderer/${name}`));
// Never stop a module by design: a share of forks warns (user decision 2026-12-12), an active experiment is information until it expires.
const NEVER_BLOCKING = new Set(['dsl-renderer/fork-budget', 'dsl-renderer/experiment-active']);

afterEach(() => {
	vi.useRealTimers();
});

describe('dsl-renderer rule severities say what the rule does', () => {
	it.each(dslLibRules.filter((rule) => !GRACE_IDS.has(rule.id) && !NEVER_BLOCKING.has(rule.id)).map((rule) => [rule.id, rule] as const))('%s blocks, so it is an error, not information', (_id, rule) => {
		expect(rule.blocking).toBeUndefined();
		expect(rule.defaultSeverity).toBe('error');
	});

	it.each(GRACES)('%s is a non blocking warning before %s ends and an error after it', (_name, rule, until) => {
		vi.useFakeTimers();
		vi.setSystemTime(Date.parse(until) - 1000);
		expect(rule.blocking).toBe(false);
		expect(rule.defaultSeverity).toBe('warning');
		vi.setSystemTime(Date.parse(until) + 1000);
		expect(rule.blocking).toBeUndefined();
		expect(rule.defaultSeverity).toBe('error');
	});

	it('the rules that never block keep their own non blocking severity', () => {
		const budget = dslLibRules.find((rule) => rule.id === 'dsl-renderer/fork-budget');
		const active = dslLibRules.find((rule) => rule.id === 'dsl-renderer/experiment-active');
		expect([budget?.blocking, budget?.defaultSeverity]).toEqual([false, 'warning']);
		expect([active?.blocking, active?.defaultSeverity]).toEqual([false, 'info']);
	});
});
