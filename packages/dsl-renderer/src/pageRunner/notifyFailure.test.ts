import { describe, expect, it, vi } from 'vitest';

import { notifyFailure, notifyLoadFailure } from './pageRunnerUtils.js';
import type { ActionSpec } from './pageRunnerUtils.js';

// What pageRunnerUtils.units.test.ts does not pin: an `undefined` error (found by the first Stryker campaign on pageRunnerUtils.ts) and the
// `notifyFailure` key of an action. The status, prefix, unknown-action and load-failure cases live in that file.
describe('failure notifications', () => {
	const spec = (over: Partial<ActionSpec> = {}) => ({ url: 'POST /x', ...over }) as ActionSpec;

	it('does not choke on an undefined error and reports no status for it', () => {
		const notify = vi.fn();

		expect(() => notifyFailure(notify, 'save', spec(), undefined)).not.toThrow();
		expect(() => notifyLoadFailure(notify, undefined)).not.toThrow();

		expect(notify).toHaveBeenCalledTimes(2);
		for (const [notification] of notify.mock.calls) {
			expect(notification.status).toBeUndefined();
		}
	});

	it('notifyFailure: false leaves the failure to the caller, which still receives the rejection', () => {
		const notify = vi.fn();

		notifyFailure(notify, 'save', spec({ notifyFailure: false }), new Error('disk full'));
		expect(notify).not.toHaveBeenCalled();

		notifyFailure(notify, 'save', spec({ notifyFailure: true }), new Error('disk full'));
		expect(notify).toHaveBeenCalledTimes(1);
	});
});
