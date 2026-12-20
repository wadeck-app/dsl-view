import { describe, expect, it, vi } from 'vitest';

import { notifyFailure, notifyLoadFailure } from './pageRunnerUtils.js';
import type { ActionSpec } from './pageRunnerUtils.js';

// Found by the first Stryker campaign on pageRunnerUtils.ts: undefined errors were not pinned by any test.
describe('failure notifications', () => {
	const spec = (over: Partial<ActionSpec> = {}) => ({ url: 'POST /x', ...over }) as ActionSpec;

	it('carries a numeric status found on the error, and ignores a status that is not a number', () => {
		const notify = vi.fn();

		notifyFailure(notify, 'save', spec(), Object.assign(new Error('boom'), { status: 503 }));
		notifyFailure(notify, 'save', spec(), Object.assign(new Error('boom'), { status: '503' }));

		expect(notify.mock.calls[0]![0]).toStrictEqual({ kind: 'error', message: 'boom', status: 503, action: 'save' });
		expect(notify.mock.calls[1]![0]).toStrictEqual({ kind: 'error', message: 'boom', status: undefined, action: 'save' });
	});

	it('does not choke on errors that are not objects (undefined, null, string)', () => {
		const notify = vi.fn();

		expect(() => notifyFailure(notify, 'save', spec(), undefined)).not.toThrow();
		expect(() => notifyFailure(notify, 'save', spec(), null)).not.toThrow();
		expect(() => notifyFailure(notify, 'save', spec(), 'plain text')).not.toThrow();
		expect(() => notifyLoadFailure(notify, undefined)).not.toThrow();

		expect(notify).toHaveBeenCalledTimes(4);
		for (const [notification] of notify.mock.calls) {
			expect(notification.status).toBeUndefined();
		}
	});

	it('prefixes the message with errorPrefix, and notify: false does not hide a failure', () => {
		const notify = vi.fn();

		notifyFailure(notify, 'save', spec({ errorPrefix: 'Could not save' }), new Error('disk full'));
		expect(notify.mock.calls[0]![0].message).toBe('Could not save: disk full');

		notifyFailure(notify, 'save', spec({ notify: false, errorPrefix: 'Could not save' }), new Error('disk full'));
		expect(notify).toHaveBeenCalledTimes(2);
		expect(notify.mock.calls[1]![0]).toEqual({ kind: 'error', message: 'Could not save: disk full', status: undefined, action: 'save' });
	});

	it('notifyFailure: false leaves the failure to the caller, which still receives the rejection', () => {
		const notify = vi.fn();

		notifyFailure(notify, 'save', spec({ notifyFailure: false }), new Error('disk full'));
		expect(notify).not.toHaveBeenCalled();

		notifyFailure(notify, 'save', spec({ notifyFailure: true }), new Error('disk full'));
		expect(notify).toHaveBeenCalledTimes(1);
	});

	it('a failure before the spec could be read (unknown action) is always reported', () => {
		const notify = vi.fn();

		notifyFailure(notify, 'nope', undefined, new Error('No action spec found'));

		expect(notify).toHaveBeenCalledWith({ kind: 'error', message: 'No action spec found', status: undefined, action: 'nope' });
	});

	it('a load failure says the data could not be loaded and carries the status', () => {
		const notify = vi.fn();

		notifyLoadFailure(notify, Object.assign(new Error('Daemon is not running'), { status: 503 }));

		expect(notify).toHaveBeenCalledWith({ kind: 'error', message: 'Could not load the data: Daemon is not running', status: 503, transient: true });
	});
});
