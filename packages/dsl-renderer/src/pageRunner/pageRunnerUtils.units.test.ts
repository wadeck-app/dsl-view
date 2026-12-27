import { describe, expect, it } from 'vitest';

import type { Notification } from '../feedback/notifier.js';
import { normalizeAction, notifyFailure, notifyLoadFailure, notifySuccess, resolveParamValue } from './pageRunnerUtils.js';

describe('normalizeAction', () => {
	it('turns a string into a spec object and passes an object through unchanged', () => {
		expect(normalizeAction('POST /api/x')).toEqual({ url: 'POST /api/x' });
		const spec = { url: 'POST /api/x', confirm: 'sure?' };
		expect(normalizeAction(spec)).toBe(spec);
	});
});

describe('resolveParamValue', () => {
	it('returns an empty string for a $source whose data is missing, and for a path that runs out', () => {
		expect(resolveParamValue('$source.files.0.id', {}, {})).toBe('');
		expect(resolveParamValue('$source.files.0.id', {}, { files: [] })).toBe('');
		expect(resolveParamValue('$source.files.0.id', {}, { files: [{ id: 7 }] })).toBe('7');
		expect(resolveParamValue('$source.files.0.meta.owner', {}, { files: [{ id: 7 }] })).toBe('');
	});

	it('returns a literal untouched when it is not a known expression', () => {
		expect(resolveParamValue('plain', {}, {})).toBe('plain');
		expect(resolveParamValue('$unknown.x', {}, {})).toBe('$unknown.x');
	});
});

function collect() {
	const seen: Notification[] = [];
	return { seen, notify: (n: Notification) => seen.push(n) };
}

describe('notifySuccess', () => {
	it('uses a non-empty string `message` from the response over successMessage, which wins over "Done"', () => {
		const { seen, notify } = collect();
		notifySuccess(notify, 'a', { successMessage: 'Saved' }, { message: 'Server says hi' });
		notifySuccess(notify, 'a', { successMessage: 'Saved' }, { message: '' });
		notifySuccess(notify, 'a', { successMessage: 'Saved' }, { message: 42 });
		notifySuccess(notify, 'a', { successMessage: 'Saved' }, null);
		notifySuccess(notify, 'a', { successMessage: 'Saved' }, 'plain string response');
		notifySuccess(notify, 'a', {}, undefined);
		expect(seen.map(n => n.message)).toEqual(['Server says hi', 'Saved', 'Saved', 'Saved', 'Saved', 'Done']);
		expect(seen.every(n => n.kind === 'success' && n.action === 'a')).toBe(true);
	});

	it('is silent with notify: false', () => {
		const { seen, notify } = collect();
		notifySuccess(notify, 'a', { notify: false }, {});
		expect(seen).toEqual([]);
	});
});

describe('notifyFailure / notifyLoadFailure', () => {
	it('carries the numeric HTTP status of the thrown error and ignores anything else', () => {
		const { seen, notify } = collect();
		notifyFailure(notify, 'a', undefined, Object.assign(new Error('boom'), { status: 503 }));
		notifyFailure(notify, 'a', undefined, Object.assign(new Error('boom'), { status: '503' }));
		notifyFailure(notify, 'a', undefined, new Error('boom'));
		notifyFailure(notify, 'a', undefined, 'just a string');
		notifyFailure(notify, 'a', undefined, null);
		expect(seen.map(n => n.status)).toEqual([503, undefined, undefined, undefined, undefined]);
		expect(seen.map(n => n.message)).toEqual(['boom', 'boom', 'boom', 'just a string', 'null']);
	});

	it('prefixes the message with errorPrefix, and notify: false (success only) never hides a failure', () => {
		const { seen, notify } = collect();
		notifyFailure(notify, 'a', { errorPrefix: 'Could not replay' }, new Error('Daemon is not running'));
		notifyFailure(notify, 'a', { notify: false }, new Error('still shown'));
		expect(seen).toEqual([
			{ kind: 'error', message: 'Could not replay: Daemon is not running', status: undefined, action: 'a' },
			{ kind: 'error', message: 'still shown', status: undefined, action: 'a' },
		]);
	});

	it('reports a failure that happened before the spec was known (unknown action name)', () => {
		const { seen, notify } = collect();
		notifyFailure(notify, 'nope', undefined, new Error('No action spec found'));
		expect(seen).toHaveLength(1);
	});

	it('describes a failed load with its status and no action', () => {
		const { seen, notify } = collect();
		notifyLoadFailure(notify, Object.assign(new Error('Service Unavailable'), { status: 503 }));
		notifyLoadFailure(notify, 'offline');
		notifyLoadFailure(notify, Object.assign(new Error('x'), { status: 'bad' }));
		expect(seen).toEqual([
			{ kind: 'error', message: 'Could not load the data: Service Unavailable', status: 503, transient: true },
			{ kind: 'error', message: 'Could not load the data: offline', status: undefined, transient: true },
			{ kind: 'error', message: 'Could not load the data: x', status: undefined, transient: true },
		]);
	});
});
