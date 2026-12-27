import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

import type { ActionCall, ActionType, ActionTypes, RunHandler } from '../hostTypes/actionTypes.js';
import type { ComponentRegistryEntry, RegistryRenderProps } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import { fakeHost } from '../fakeHost.testkit.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import type { SourceTypes } from '../hostTypes/sourceTypes.js';
import { getErrorMessage } from '../errors.js';

type Handler = (payload?: unknown) => Promise<unknown>;

// A stand-in for a page component: one button per way a page calls an action, and a print of what the page can read back.
function Probe({ ctx }: RegistryRenderProps) {
	const [outcome, setOutcome] = React.useState('(none)');
	const named = (name: string, payload?: unknown) => () =>
		void (ctx[name] as Handler | undefined)?.(payload).then(
			value => setOutcome(`resolved ${JSON.stringify(value)}`),
			(error: unknown) => setOutcome(`rejected ${getErrorMessage(error)}`)
		);
	const onAction = ctx['onAction'] as ((name: string, row: Record<string, unknown>, options?: { body?: unknown }) => Promise<boolean>) | undefined;
	const onBatch = ctx['onBatchAction'] as ((name: string, rows: Record<string, unknown>[], info?: { optionId?: string }) => Promise<void>) | undefined;
	return (
		<div>
			{/* violations-suppress-start react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button */}
			<button onClick={named('save', { name: 'x' })}>save</button>
			<button onClick={named('save')}>save-empty</button>
			<button onClick={named('missing')}>call-missing</button>
			<button onClick={named('readThing')}>read</button>
			<button onClick={() => void onAction?.('rowAct', { id: 'r1', label: 'L', nested: { a: 1 } }, { body: { extra: true } })}>row</button>
			<button onClick={() => void onBatch?.('bulk', [{ id: 'a' }, { id: 'b' }], { optionId: '15m' })}>batch</button>
			{/* violations-suppress-end */}
			<span data-testid="outcome">{outcome}</span>
			<span data-testid="saved">{JSON.stringify(ctx['saved'] ?? null)}</span>
			<span data-testid="error">{JSON.stringify(ctx['$actionError'])}</span>
			<span data-testid="pending">{JSON.stringify(ctx['$actionPending'])}</span>
		</div>
	);
}

const registry = createRegistry([{ name: 'Probe', category: 'atomic', tags: [], render: props => <Probe {...props} /> } as ComponentRegistryEntry]);

interface Executed {
	spec: Readonly<Record<string, unknown>>;
	call: ActionCall;
	run: RunHandler;
}

// An action type the test drives: every call is recorded, the answer comes from `answer`.
function fakeType(access: 'read' | 'write', answer: (executed: Executed) => Promise<unknown> = async () => ({ ok: true })): { type: ActionType; executed: Executed[] } {
	const executed: Executed[] = [];
	const type: ActionType = {
		specKeys: ['url', 'onSuccess'],
		access,
		validate: () => [],
		typeOf: () => ({}),
		execute: async (spec, call, run) => {
			const entry = { spec, call, run };
			executed.push(entry);
			return answer(entry);
		},
	};
	return { type, executed };
}

function renderPage(yaml: string, actionTypes: ActionTypes | undefined, options: { sourceTypes?: SourceTypes } = {}) {
	const view = render(
		<MemoryRouter initialEntries={['/?q=abc']}>
			<GenericPageRunner yamlText={`${yaml}\n$type: Probe\n`} registry={registry} actionTypes={actionTypes} sourceTypes={options.sourceTypes} />
		</MemoryRouter>
	);
	return view;
}

const read = (id: string): unknown => JSON.parse(screen.getByTestId(id).textContent ?? 'null');
const click = async (label: string) => {
	await act(async () => {
		screen.getByText(label).click();
	});
};

describe('$actions entries written with $type: named handlers', () => {
	it('are executed by their type with the raw ingredients of the call', async () => {
		const { type, executed } = fakeType('write', async () => ({ id: 'j1', message: 'Job saved' }));
		renderPage('$actions:\n  save:\n    $type: http\n    url: POST /api/jobs/{id}\n    resultKey: saved\n', { http: type });
		await click('save');
		await waitFor(() => expect(executed).toHaveLength(1));
		expect(executed[0]!.spec).toStrictEqual({ $type: 'http', url: 'POST /api/jobs/{id}', resultKey: 'saved' });
		expect(executed[0]!.call.kind).toBe('named');
		expect(executed[0]!.call.name).toBe('save');
		expect(executed[0]!.call.body).toStrictEqual({ name: 'x' });
		expect(executed[0]!.call.routeParams).toStrictEqual({});
		expect(executed[0]!.call.searchParams?.get('q')).toBe('abc');
		// The lifecycle stays the engine's: the answer is stored under resultKey and its message is the success feedback.
		await waitFor(() => expect(read('saved')).toStrictEqual({ id: 'j1', message: 'Job saved' }));
		expect(screen.getByText('Job saved')).toBeTruthy();
		expect(screen.getByTestId('outcome').textContent).toBe('resolved {"id":"j1","message":"Job saved"}');
	});

	it('get no body when the page hands over nothing', async () => {
		const { type, executed } = fakeType('write');
		renderPage('$actions:\n  save:\n    $type: http\n    url: POST /x\n', { http: type });
		await click('save-empty');
		await waitFor(() => expect(executed).toHaveLength(1));
		expect(executed[0]!.call.body).toBeUndefined();
	});

	it('do not run when the user declines confirm, and run when they accept', async () => {
		const { type, executed } = fakeType('write');
		const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
		renderPage('$actions:\n  save:\n    $type: http\n    url: POST /x\n    confirm: Sure?\n', { http: type });
		await click('save');
		expect(executed).toHaveLength(0);
		await click('save');
		await waitFor(() => expect(executed).toHaveLength(1));
		expect(confirm).toHaveBeenCalledTimes(2);
		expect(confirm).toHaveBeenCalledWith('Sure?');
	});

	it('report a failure in $actionError and to the user, reject the handler, and clear the error when the next call starts', async () => {
		let fail = true;
		const { type, executed } = fakeType('write', async () => {
			if (fail) {
				throw Object.assign(new Error('refused'), { status: 403 });
			}
			return { ok: true };
		});
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$actions:\n  save:\n    $type: http\n    url: POST /x\n', { http: type });
		await click('save');
		await waitFor(() => expect(read('error')).toStrictEqual({ save: 'refused' }));
		expect(screen.getByTestId('outcome').textContent).toBe('rejected refused');
		expect(screen.getAllByText(/refused/).length).toBeGreaterThan(1);
		fail = false;
		await click('save');
		await waitFor(() => expect(executed).toHaveLength(2));
		await waitFor(() => expect(read('error')).toStrictEqual({}));
	});

	it('keep the engine busy flag and refuse an overlapping call of a write', async () => {
		let release: (value: unknown) => void = () => undefined;
		const { type, executed } = fakeType('write', () => new Promise(resolve => (release = resolve)));
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		renderPage('$actions:\n  save:\n    $type: http\n    url: POST /x\n', { http: type });
		await click('save');
		await waitFor(() => expect(read('pending')).toStrictEqual({ save: true }));
		await click('save');
		expect(executed).toHaveLength(1);
		await act(async () => release({ ok: true }));
		await waitFor(() => expect(read('pending')).toStrictEqual({ save: false }));
	});

	it('name an unknown type and the types of the host, and fail the call', async () => {
		const { type, executed } = fakeType('write');
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$actions:\n  save:\n    $type: ftp\n    url: POST /x\n', { http: type });
		await click('save');
		await waitFor(() => expect(screen.getByTestId('outcome').textContent).toBe('rejected [$actions.save] unknown action type "ftp": this host registers http.'));
		expect(executed).toHaveLength(0);
	});

	it('say that the host registered nothing when there is no actionTypes prop', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$actions:\n  save:\n    $type: http\n    url: POST /x\n', undefined);
		await click('save');
		await waitFor(() => expect(screen.getByTestId('outcome').textContent).toBe('rejected [$actions.save] unknown action type "http": this host registers none (no actionTypes prop).'));
	});

	it('let a type run another handler of the page with the answer as its payload (a then after success)', async () => {
		const after = fakeType('write');
		const first = fakeType('write', async ({ run }) => {
			const answer = { id: 'j9' };
			await run('after', answer);
			return answer;
		});
		renderPage('$actions:\n  save:\n    $type: first\n    url: POST /x\n  after:\n    $type: second\n    url: GET /go\n', { first: first.type, second: after.type });
		await click('save');
		await waitFor(() => expect(after.executed).toHaveLength(1));
		expect(after.executed[0]!.call.name).toBe('after');
		expect(after.executed[0]!.call.body).toStrictEqual({ id: 'j9' });
	});

	it('fail loudly, naming the handlers of the page, when a type runs a handler that does not exist', async () => {
		const first = fakeType('write', async ({ run }) => run('nowhere'));
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$actions:\n  save:\n    $type: first\n    url: POST /x\n', { first: first.type });
		await click('save');
		await waitFor(() =>
			expect(screen.getByTestId('outcome').textContent).toBe('rejected [$actions.save] cannot run "nowhere": no such handler on this page (handlers: save).')
		);
	});

	it('reload only the named sources when the entry says so', async () => {
		const { type, executed } = fakeType('write');
		const fetcher = vi.fn(async (_url: string) => ({ from: 'fetcher' }));
		renderPage('$sources:\n  other:\n    $type: http\n    url: GET /api/other\n  legacy:\n    $type: http\n    url: GET /api/legacy\n$actions:\n  save:\n    $type: http\n    url: POST /x\n    reloadSources: [legacy]\n', { http: type }, { sourceTypes: fakeHost(fetcher as never).sourceTypes });
		await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
		await click('save');
		await waitFor(() => expect(executed).toHaveLength(1));
		await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(3));
		// Only the named source was read again.
		expect(fetcher.mock.calls.map(call => call[0])).toStrictEqual(['GET /api/other', 'GET /api/legacy', 'GET /api/legacy']);
	});
});

describe('$actions entries written with $type: row and batch actions', () => {
	it('a row action is executed by its type with the clicked row and the body given with the click', async () => {
		const { type, executed } = fakeType('write', async () => ({ message: 'Row done' }));
		renderPage('$actions:\n  rowAct:\n    $type: http\n    url: POST /api/rows/{id}\n', { http: type });
		await click('row');
		await waitFor(() => expect(executed).toHaveLength(1));
		expect(executed[0]!.call.kind).toBe('row');
		expect(executed[0]!.call.row).toStrictEqual({ id: 'r1', label: 'L', nested: { a: 1 } });
		expect(executed[0]!.call.body).toStrictEqual({ extra: true });
		expect(executed[0]!.call.searchParams?.get('q')).toBe('abc');
		expect(screen.getByText('Row done')).toBeTruthy();
	});

	it('a row action failure is in $actionError and keeps resultKey readable as the failure', async () => {
		const { type } = fakeType('write', async () => {
			throw Object.assign(new Error('nope'), { status: 409 });
		});
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$actions:\n  rowAct:\n    $type: http\n    url: POST /x\n    resultKey: saved\n', { http: type });
		await click('row');
		await waitFor(() => expect(read('error')).toStrictEqual({ rowAct: 'nope' }));
		expect(read('saved')).toStrictEqual({ error: 'nope', status: 409 });
	});

	it('a batch action is executed by its type with the selected rows and the option chosen in the bar', async () => {
		const { type, executed } = fakeType('write', async () => ({ message: 'Batch done' }));
		renderPage('$actions:\n  bulk:\n    $type: http\n    url: POST /api/bulk\n', { http: type });
		await click('batch');
		await waitFor(() => expect(executed).toHaveLength(1));
		expect(executed[0]!.call.kind).toBe('batch');
		expect(executed[0]!.call.rows).toStrictEqual([{ id: 'a' }, { id: 'b' }]);
		expect(executed[0]!.call.option).toBe('15m');
		expect(executed[0]!.call.body).toBeUndefined();
		expect(screen.getByText('Batch done')).toBeTruthy();
	});

	it('a batch action failure goes through the same failure path', async () => {
		const { type } = fakeType('write', async () => {
			throw new Error('bulk refused');
		});
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$actions:\n  bulk:\n    $type: http\n    url: POST /x\n', { http: type });
		await click('batch');
		await waitFor(() => expect(read('error')).toStrictEqual({ bulk: 'bulk refused' }));
	});
});

describe('$queries entries written with $type', () => {
	it('are executed like an action of a read type, with the read defaults: no feedback, calls may overlap', async () => {
		let release: Array<(value: unknown) => void> = [];
		const { type, executed } = fakeType('read', () => new Promise(resolve => release.push(resolve)));
		renderPage('$queries:\n  readThing:\n    $type: http\n    url: GET /api/thing\n', { http: type });
		await click('read');
		await click('read');
		await waitFor(() => expect(executed).toHaveLength(2));
		expect(executed[0]!.call).toMatchObject({ kind: 'named', name: 'readThing' });
		await act(async () => release.forEach(resolve => resolve({ message: 'quiet' })));
		release = [];
		// Both calls ended (the busy flag is down) before looking: a message still to come would not be seen otherwise.
		await waitFor(() => expect(read('pending')).toStrictEqual({ readThing: false }));
		// Anywhere in the page except the probe's own echo of the resolved value: the banner may wrap the message in other text.
		const pageText = Array.from(document.body.querySelectorAll('*'))
			.filter(el => el.children.length === 0 && el.getAttribute('data-testid') !== 'outcome')
			.map(el => el.textContent)
			.join('|');
		expect(pageText).not.toContain('quiet');
	});

	it('a write type is an error naming the read types, and the query still runs as the host registered it', async () => {
		const read1 = fakeType('read');
		const write = fakeType('write');
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$queries:\n  readThing:\n    $type: post\n    url: POST /api/thing\n', { get: read1.type, post: write.type });
		await waitFor(() =>
			expect(errorSpy.mock.calls.some(([message]) => String(message).includes('[$queries.readThing] type "post" writes: a query only reads. Use a read type (get) or move it to $actions.'))).toBe(true)
		);
	});

	it('a lifecycle key is not a query key: confirm on a typed query is reported', async () => {
		const { type } = fakeType('read');
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$queries:\n  readThing:\n    $type: http\n    url: GET /x\n    confirm: Sure?\n', { http: type });
		await waitFor(() =>
			expect(errorSpy.mock.calls.some(([message]) => String(message).includes('[$queries.readThing] unknown key "confirm" for query type "http" - it has no effect. Keys: $type, url, onSuccess'))).toBe(true)
		);
	});
});

describe('typed action keys', () => {
	it('an unknown key of a typed action is reported with the keys of its type and the lifecycle keys', async () => {
		const { type } = fakeType('write');
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$actions:\n  save:\n    $type: http\n    url: POST /x\n    strictParams: true\n', { http: type });
		await waitFor(() =>
			expect(
				errorSpy.mock.calls.some(([message]) =>
					String(message).includes(
						'[$actions.save] unknown key "strictParams" for action type "http" - it has no effect. Keys: $type, confirm, successMessage, errorPrefix, notify, notifyFailure, concurrent, resultKey, requestKey, reloadSources, clear, url, onSuccess'
					)
				)
			).toBe(true)
		);
	});
});

describe('reloadSources of an action restarts the typed sources (their subscribe runs again)', () => {
	// Counts how many times each source (by url) was subscribed and cancelled.
	function countingSources() {
		const started: string[] = [];
		const cancelled: string[] = [];
		const sourceTypes: SourceTypes = {
			http: {
				specKeys: ['url'],
				validate: () => [],
				typeOf: () => ({ typeExpr: 'unknown' }),
				subscribe(spec, _params, emit) {
					const url = String(spec['url']);
					started.push(url);
					emit.data({ url });
					return () => {
						cancelled.push(url);
					};
				},
			},
		};
		return { sourceTypes, started, cancelled };
	}
	const SOURCES = '$sources:\n  a:\n    $type: http\n    url: GET /a\n  b:\n    $type: http\n    url: GET /b\n';
	const action = (name: string, extra = '') => `$actions:\n  ${name}:\n    $type: http\n    url: POST /x\n${extra}`;
	const count = (list: string[], url: string) => list.filter(entry => entry === url).length;

	it('a row action without reloadSources restarts every source, the previous subscription being cancelled first', async () => {
		const { type, executed } = fakeType('write');
		const { sourceTypes, started, cancelled } = countingSources();
		renderPage(SOURCES + action('rowAct'), { http: type }, { sourceTypes });
		await waitFor(() => expect(started).toHaveLength(2));
		await click('row');
		await waitFor(() => expect(executed).toHaveLength(1));
		await waitFor(() => expect(started).toHaveLength(4));
		expect([count(started, 'GET /a'), count(started, 'GET /b')]).toStrictEqual([2, 2]);
		expect([count(cancelled, 'GET /a'), count(cancelled, 'GET /b')]).toStrictEqual([1, 1]);
	});

	it('a batch action without reloadSources restarts every source', async () => {
		const { type, executed } = fakeType('write');
		const { sourceTypes, started } = countingSources();
		renderPage(SOURCES + action('bulk'), { http: type }, { sourceTypes });
		await waitFor(() => expect(started).toHaveLength(2));
		await click('batch');
		await waitFor(() => expect(executed).toHaveLength(1));
		await waitFor(() => expect(started).toHaveLength(4));
		expect([count(started, 'GET /a'), count(started, 'GET /b')]).toStrictEqual([2, 2]);
	});

	it('reloadSources: [a] restarts only a; a row action with it behaves the same', async () => {
		const { type, executed } = fakeType('write');
		const { sourceTypes, started } = countingSources();
		renderPage(SOURCES + action('rowAct', '    reloadSources: [a]\n'), { http: type }, { sourceTypes });
		await waitFor(() => expect(started).toHaveLength(2));
		await click('row');
		await waitFor(() => expect(executed).toHaveLength(1));
		await waitFor(() => expect(started).toHaveLength(3));
		expect([count(started, 'GET /a'), count(started, 'GET /b')]).toStrictEqual([2, 1]);
	});

	it('reloadSources: [] restarts nothing, even for a row action', async () => {
		const { type, executed } = fakeType('write');
		const { sourceTypes, started } = countingSources();
		renderPage(SOURCES + action('rowAct', '    reloadSources: []\n'), { http: type }, { sourceTypes });
		await waitFor(() => expect(started).toHaveLength(2));
		await click('row');
		await waitFor(() => expect(executed).toHaveLength(1));
		await act(async () => undefined);
		expect(started).toHaveLength(2);
	});

	it('a named handler without reloadSources restarts nothing', async () => {
		const { type, executed } = fakeType('write');
		const { sourceTypes, started } = countingSources();
		renderPage(SOURCES + action('save'), { http: type }, { sourceTypes });
		await waitFor(() => expect(started).toHaveLength(2));
		await click('save');
		await waitFor(() => expect(executed).toHaveLength(1));
		await act(async () => undefined);
		expect(started).toHaveLength(2);
	});

	it('a name that is not a source warns, and the valid names of the same list are still restarted', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { type, executed } = fakeType('write');
		const { sourceTypes, started } = countingSources();
		renderPage(SOURCES + action('save', '    reloadSources: [x, a]\n'), { http: type }, { sourceTypes });
		await waitFor(() => expect(started).toHaveLength(2));
		await click('save');
		await waitFor(() => expect(executed).toHaveLength(1));
		await waitFor(() => expect(started).toHaveLength(3));
		expect(count(started, 'GET /a')).toBe(2);
		const messages = warn.mock.calls.map(call => String(call[0])).filter(message => message.includes('reloadSources names'));
		expect(messages).toStrictEqual(['[GenericPageRunner] reloadSources names "x", which is not a source of this page. Sources: a, b.']);
	});
});
