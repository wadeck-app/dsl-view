import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import React from 'react';

import type { ComponentRegistryEntry, RegistryRenderProps } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import type { SourceEmitter, SourceType, SourceTypes } from '../hostTypes/sourceTypes.js';

// A stand-in for a page component: prints what a real one would read from the page context.
// The page context of the last render, for a test that calls `$refresh` itself and waits for its promise.
let latestCtx: Record<string, unknown> = {};

function Probe({ ctx }: RegistryRenderProps) {
	latestCtx = ctx;
	const refresh = ctx['$refresh'] as ((source?: string) => Promise<void>) | undefined;
	const navigate = useNavigate();
	const setVar = ctx['$setVar'] as ((key: string, value: unknown) => void) | undefined;
	return (
		<div>
			<span data-testid="job">{JSON.stringify(ctx['job'] ?? null)}</span>
			<span data-testid="owner">{JSON.stringify(ctx['owner'] ?? null)}</span>
			<span data-testid="initial">{String(ctx['$initialLoading'])}</span>
			<span data-testid="refreshing">{String(ctx['$refreshing'])}</span>
			<span data-testid="errors">{JSON.stringify(ctx['$sourceErrors'])}</span>
			{/* violations-suppress-next-line react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button */}
			<button onClick={() => void refresh?.('job')}>refresh-job</button>
			{/* violations-suppress-next-line react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button */}
			<button onClick={() => setVar?.('limit', '9')}>set-limit</button>
			{/* violations-suppress-next-line react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button */}
			<button onClick={() => navigate('/?q=b')}>go-q</button>
		</div>
	);
}

const registry = createRegistry([{ name: 'Probe', category: 'atomic', tags: [], render: props => <Probe {...props} /> } as ComponentRegistryEntry]);

interface Subscription {
	spec: Readonly<Record<string, unknown>>;
	params: Readonly<Record<string, string>>;
	emit: SourceEmitter;
	cancel: ReturnType<typeof vi.fn>;
}

// A source type the test drives by hand: every subscription is recorded, nothing is answered by itself.
function fakeType(): { type: SourceType; subscriptions: Subscription[] } {
	const subscriptions: Subscription[] = [];
	const type: SourceType = {
		specKeys: ['url'],
		validate: () => [],
		typeOf: () => ({ typeExpr: 'unknown' }),
		subscribe(spec, params, emit) {
			const cancel = vi.fn();
			subscriptions.push({ spec, params, emit, cancel });
			return cancel;
		},
	};
	return { type, subscriptions };
}

function renderPage(yaml: string, sourceTypes: SourceTypes | undefined, options: { entry?: string; shouldNotify?: ReturnType<typeof vi.fn> } = {}) {
	const view = render(
		<MemoryRouter initialEntries={[options.entry ?? '/']}>
			<GenericPageRunner yamlText={`${yaml}\n$type: Probe\n`} registry={registry} sourceTypes={sourceTypes} shouldNotifyLoadFailure={options.shouldNotify as never} />
		</MemoryRouter>
	);
	return view;
}

const read = (id: string): unknown => JSON.parse(screen.getByTestId(id).textContent ?? 'null');

describe('$sources entries written with $type', () => {
	it('are read by their type and $initialLoading stays up until the first answer', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		expect(subscriptions[0]!.spec).toStrictEqual({ $type: 'http', url: 'GET /api/job' });
		expect(screen.getByTestId('initial').textContent).toBe('true');
		act(() => subscriptions[0]!.emit.data({ id: 'j1' }));
		await waitFor(() => expect(read('job')).toStrictEqual({ id: 'j1' }));
		expect(screen.getByTestId('initial').textContent).toBe('false');
	});

	it('get params resolved from the route query string, $vars and the route, as strings', async () => {
		const { type, subscriptions } = fakeType();
		renderPage(
			'$vars:\n  limit: "5"\n$sources:\n  job:\n    $type: http\n    url: GET /api/job\n    params:\n      q: $urlParam.q\n      limit: $vars.limit\n      missing: $urlParam.absent\n',
			{ http: type },
			{ entry: '/?q=abc' }
		);
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		// An absent value is an empty string, as for every `params` entry: the type decides what it means.
		expect(subscriptions[0]!.params).toStrictEqual({ q: 'abc', limit: '5', missing: '' });
	});

	it('start only once the sources they read have data', async () => {
		const { type, subscriptions } = fakeType();
		renderPage(
			'$sources:\n  owner:\n    $type: http\n    url: GET /api/owner\n  job:\n    $type: http\n    url: GET /api/jobs/{id}\n    params:\n      id: $source.owner.id\n',
			{ http: type }
		);
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		expect(subscriptions[0]!.spec['url']).toBe('GET /api/owner');
		act(() => subscriptions[0]!.emit.data({ id: 'o7' }));
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		expect(subscriptions[1]!.spec['url']).toBe('GET /api/jobs/{id}');
		expect(subscriptions[1]!.params).toStrictEqual({ id: 'o7' });
	});

	it('are not restarted by a re-render', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$vars:\n  limit: "5"\n$sources:\n  job:\n    $type: http\n    url: GET /api/job\n    params:\n      limit: $vars.limit\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		// Answers re-render the page many times: the unchanged inputs must not resubscribe.
		act(() => subscriptions[0]!.emit.data({ a: 1 }));
		act(() => subscriptions[0]!.emit.data({ a: 2 }));
		expect(subscriptions).toHaveLength(1);
		expect(subscriptions[0]!.cancel).not.toHaveBeenCalled();
	});

	it('restart when a $vars value they read changes: the old subscription is cancelled, the new one gets the new params, a late answer of the old one is ignored', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$vars:\n  limit: "5"\n$sources:\n  job:\n    $type: http\n    url: GET /api/job\n    params:\n      limit: $vars.limit\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		expect(subscriptions[0]!.params).toStrictEqual({ limit: '5' });
		act(() => subscriptions[0]!.emit.data({ id: 'old' }));
		await waitFor(() => expect(read('job')).toStrictEqual({ id: 'old' }));
		act(() => screen.getByText('set-limit').click());
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		expect(subscriptions[0]!.cancel).toHaveBeenCalledTimes(1);
		expect(subscriptions[1]!.cancel).not.toHaveBeenCalled();
		expect(subscriptions[1]!.params).toStrictEqual({ limit: '9' });
		// The superseded subscription answers late: nothing changes.
		act(() => subscriptions[0]!.emit.data({ id: 'late-old' }));
		expect(read('job')).toStrictEqual({ id: 'old' });
		act(() => subscriptions[1]!.emit.data({ id: 'new' }));
		await waitFor(() => expect(read('job')).toStrictEqual({ id: 'new' }));
	});

	it('restart when the query string value they read changes, and not for a change of another param', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n    params:\n      q: $urlParam.q\n', { http: type }, { entry: '/?q=a&other=1' });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		expect(subscriptions[0]!.params).toStrictEqual({ q: 'a' });
		act(() => screen.getByText('go-q').click());
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		expect(subscriptions[0]!.cancel).toHaveBeenCalledTimes(1);
		expect(subscriptions[1]!.params).toStrictEqual({ q: 'b' });
		act(() => subscriptions[0]!.emit.data({ late: true }));
		expect(read('job')).toBeNull();
	});

	it('restart on $refresh of their name: the old subscription is cancelled first, the previous data stays', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.data({ id: 'j1' }));
		await act(async () => {
			screen.getByText('refresh-job').click();
		});
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		expect(subscriptions[0]!.cancel).toHaveBeenCalledTimes(1);
		expect(read('job')).toStrictEqual({ id: 'j1' });
	});

	it('count as $refreshing only once they have answered', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.loading());
		expect(screen.getByTestId('refreshing').textContent).toBe('false');
		expect(screen.getByTestId('initial').textContent).toBe('true');
		act(() => subscriptions[0]!.emit.data({ id: 'j1' }));
		act(() => subscriptions[0]!.emit.loading());
		expect(screen.getByTestId('refreshing').textContent).toBe('true');
		expect(screen.getByTestId('initial').textContent).toBe('false');
		act(() => subscriptions[0]!.emit.data({ id: 'j2' }));
		expect(screen.getByTestId('refreshing').textContent).toBe('false');
	});

	it('report a failure in $sourceErrors and to the user once per message, then again after an answer', async () => {
		const { type, subscriptions } = fakeType();
		const shouldNotify = vi.fn(() => true);
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type }, { shouldNotify });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		const failure = Object.assign(new Error('boom'), { status: 503 });
		act(() => subscriptions[0]!.emit.error(failure));
		await waitFor(() => expect(read('errors')).toStrictEqual({ job: { message: 'boom', status: 503 } }));
		expect(read('job')).toBeNull();
		expect(screen.getByTestId('initial').textContent).toBe('false');
		const announced = () => screen.queryAllByText(/Could not load the data: boom/).length;
		expect(announced()).toBe(1);
		act(() => subscriptions[0]!.emit.error(failure));
		expect(announced()).toBe(1);
		// The host is asked once for the same message, as the first failure of the source.
		expect(shouldNotify).toHaveBeenCalledTimes(1);
		expect(shouldNotify).toHaveBeenLastCalledWith({ source: 'job', status: 503, message: 'boom', error: failure, trigger: 'initial' });
		act(() => subscriptions[0]!.emit.data({ id: 'j1' }));
		expect(read('errors')).toStrictEqual({});
		// After an answer the same message is news again, and it is a failure of a source that already loaded.
		act(() => subscriptions[0]!.emit.error(failure));
		expect(shouldNotify).toHaveBeenCalledTimes(2);
		expect(shouldNotify).toHaveBeenLastCalledWith({ source: 'job', status: 503, message: 'boom', error: failure, trigger: 'poll' });
	});

	it('are cancelled on unmount and an answer arriving afterwards changes nothing', async () => {
		const { type, subscriptions } = fakeType();
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { unmount } = renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		unmount();
		expect(subscriptions[0]!.cancel).toHaveBeenCalledTimes(1);
		act(() => subscriptions[0]!.emit.data({ late: true }));
		expect(errorSpy).not.toHaveBeenCalled();
	});

	it('name an unknown type and the types of the host, and never start', async () => {
		const { type, subscriptions } = fakeType();
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$sources:\n  job:\n    $type: storage\n    url: GET /api/job\n', { http: type });
		await waitFor(() => expect(read('errors')).toStrictEqual({ job: { message: 'Unknown source type "storage": this host registers http.' } }));
		expect(subscriptions).toHaveLength(0);
		expect(errorSpy.mock.calls.some(([message]) => String(message).includes('unknown source type "storage". Types of this host: http.'))).toBe(true);
	});

	it('say that the host registered nothing when no sourceTypes prop was passed', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', undefined);
		await waitFor(() => expect(read('errors')).toStrictEqual({ job: { message: 'Unknown source type "http": this host registers none (no sourceTypes prop).' } }));
	});

	it('give the type every params value as text: numbers and booleans as written, null and absent as an empty string', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n    params:\n      limit: 5\n      live: false\n      nothing: null\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		expect(subscriptions[0]!.params).toStrictEqual({ limit: '5', live: 'false', nothing: '' });
	});

	it('ignore an answer from a subscription that was cancelled by a refresh', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		await act(async () => {
			screen.getByText('refresh-job').click();
		});
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		act(() => subscriptions[0]!.emit.data({ stale: true }));
		expect(read('job')).toBeNull();
		act(() => subscriptions[1]!.emit.data({ fresh: true }));
		await waitFor(() => expect(read('job')).toStrictEqual({ fresh: true }));
	});

	it('give a source that reads a failed source its own error, stop its loading state, and announce only the failure that caused it', async () => {
		const { type, subscriptions } = fakeType();
		const shouldNotify = vi.fn(() => true);
		renderPage(
			'$sources:\n  A:\n    $type: http\n    url: GET /api/a\n  B:\n    $type: http\n    url: GET /api/b/{id}\n    params:\n      id: $source.A.id\n  C:\n    $type: http\n    url: GET /api/c/{id}\n    params:\n      id: $source.B.id\n',
			{ http: type },
			{ shouldNotify }
		);
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.error(new Error('boom')));
		await waitFor(() =>
			expect(read('errors')).toStrictEqual({
				A: { message: 'boom' },
				B: { message: '[$sources.B] not requested: it reads "A", which failed (boom)' },
				C: { message: '[$sources.C] not requested: it reads "B", which failed ([$sources.B] not requested: it reads "A", which failed (boom))' },
			})
		);
		expect(screen.getByTestId('initial').textContent).toBe('false');
		expect(subscriptions).toHaveLength(1);
		expect(shouldNotify).toHaveBeenCalledTimes(1);
		expect(shouldNotify).toHaveBeenCalledWith(expect.objectContaining({ source: 'A' }));
		// A answers later (a refresh): B starts, its error is gone.
		act(() => subscriptions[0]!.emit.data({ id: 'a1' }));
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		expect(subscriptions[1]!.params).toStrictEqual({ id: 'a1' });
		expect(read('errors')).toStrictEqual({});
		expect(screen.getByTestId('initial').textContent).toBe('true');
	});

	it('name the source and its type when subscribe throws, count it as that source failure, and do not retry on every render', async () => {
		const subscribe = vi.fn(() => {
			throw new Error('kaboom');
		});
		const type: SourceType = { specKeys: ['url'], validate: () => [], typeOf: () => ({ typeExpr: 'unknown' }), subscribe };
		const shouldNotify = vi.fn(() => true);
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type }, { shouldNotify });
		await waitFor(() => expect(read('errors')).toStrictEqual({ job: { message: '[$sources.job] type "http" subscribe threw: kaboom' } }));
		expect(screen.getByTestId('initial').textContent).toBe('false');
		expect(shouldNotify).toHaveBeenCalledTimes(1);
		expect(shouldNotify).toHaveBeenCalledWith(expect.objectContaining({ source: 'job', trigger: 'initial', message: '[$sources.job] type "http" subscribe threw: kaboom' }));
		expect(subscribe).toHaveBeenCalledTimes(1);
		// A refresh asks again: it throws again and is announced again, but is not retried by renders alone.
		await act(async () => {
			screen.getByText('refresh-job').click();
		});
		await waitFor(() => expect(subscribe).toHaveBeenCalledTimes(2));
		expect(shouldNotify).toHaveBeenCalledTimes(2);
	});

	it('$refresh returns a promise that settles when the restarted sources have answered, with data or with an error', async () => {
		const { type, subscriptions } = fakeType();
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n  owner:\n    $type: http\n    url: GET /api/owner\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		act(() => subscriptions[0]!.emit.data({ id: 1 }));
		act(() => subscriptions[1]!.emit.data({ id: 2 }));
		const refresh = latestCtx['$refresh'] as (source?: string) => Promise<void>;
		let settled = 0;
		let pending!: Promise<void>;
		await act(async () => {
			pending = refresh('job').then(() => {
				settled += 1;
			});
		});
		await waitFor(() => expect(subscriptions).toHaveLength(3));
		expect(settled).toBe(0);
		// The answer of the superseded subscription does not settle it.
		act(() => subscriptions[0]!.emit.data({ id: 'stale' }));
		await act(async () => {
			await Promise.resolve();
		});
		expect(settled).toBe(0);
		act(() => subscriptions[2]!.emit.error(new Error('down')));
		await act(async () => {
			await pending;
		});
		expect(settled).toBe(1);

		// Without a name: every source, settled once each has answered.
		let all = 0;
		let pendingAll!: Promise<void>;
		await act(async () => {
			pendingAll = (latestCtx['$refresh'] as (source?: string) => Promise<void>)().then(() => {
				all += 1;
			});
		});
		await waitFor(() => expect(subscriptions).toHaveLength(5));
		act(() => subscriptions[3]!.emit.data({ id: 3 }));
		await act(async () => {
			await Promise.resolve();
		});
		expect(all).toBe(0);
		act(() => subscriptions[4]!.emit.data({ id: 4 }));
		await act(async () => {
			await pendingAll;
		});
		expect(all).toBe(1);
	});

	it('$refresh of a source that cannot start (it reads a failed source) settles instead of hanging', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$sources:\n  A:\n    $type: http\n    url: GET /api/a\n  job:\n    $type: http\n    url: GET /api/b/{id}\n    params:\n      id: $source.A.id\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.error(new Error('boom')));
		await waitFor(() => expect(read('errors')).toHaveProperty('job'));
		let settled = false;
		const pending = (latestCtx['$refresh'] as (source?: string) => Promise<void>)('job').then(() => {
			settled = true;
		});
		// The restart is a state update: it is flushed by the act, not by awaiting the promise inside it.
		await act(async () => undefined);
		await pending;
		expect(settled).toBe(true);
	});

	// The runtime rule that replaced the topological sort: an entry runs while every source it reads has data.
	const OWNER_JOB = '$sources:\n  owner:\n    $type: http\n    url: GET /api/owner\n  job:\n    $type: http\n    url: GET /api/jobs/{id}\n    params:\n      id: $source.owner.id\n';

	it('restart a dependent with the new param when its owner answers again, and cancel the old subscription', async () => {
		const { type, subscriptions } = fakeType();
		renderPage(OWNER_JOB, { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.data({ id: 'o1' }));
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		expect(subscriptions[1]!.params).toStrictEqual({ id: 'o1' });
		act(() => subscriptions[1]!.emit.data({ id: 'j-for-o1' }));
		act(() => subscriptions[0]!.emit.data({ id: 'o2' }));
		await waitFor(() => expect(subscriptions).toHaveLength(3));
		expect(subscriptions[1]!.cancel).toHaveBeenCalledTimes(1);
		expect(subscriptions[2]!.params).toStrictEqual({ id: 'o2' });
		// The owner itself kept its subscription; the answer of the dependent's old subscription is ignored.
		expect(subscriptions[0]!.cancel).not.toHaveBeenCalled();
		act(() => subscriptions[1]!.emit.data({ id: 'stale' }));
		expect(read('job')).toStrictEqual({ id: 'j-for-o1' });
		act(() => subscriptions[2]!.emit.data({ id: 'j-for-o2' }));
		await waitFor(() => expect(read('job')).toStrictEqual({ id: 'j-for-o2' }));
	});

	it('a dependent that reads an owner answering the same data again is not restarted', async () => {
		const { type, subscriptions } = fakeType();
		renderPage(OWNER_JOB, { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.data({ id: 'o1' }));
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		act(() => subscriptions[0]!.emit.data({ id: 'o1', extra: 'ignored by the param' }));
		expect(subscriptions).toHaveLength(2);
		expect(subscriptions[1]!.cancel).not.toHaveBeenCalled();
	});

	it('restart both dependents of one owner (diamond), each with its own params, and leave the owner alone', async () => {
		const { type, subscriptions } = fakeType();
		renderPage(
			'$sources:\n  owner:\n    $type: http\n    url: GET /api/owner\n  left:\n    $type: http\n    url: GET /api/l/{id}\n    params:\n      id: $source.owner.id\n  right:\n    $type: http\n    url: GET /api/r/{id}\n    params:\n      id: $source.owner.id\n      kind: $source.owner.kind\n',
			{ http: type }
		);
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.data({ id: 'o1', kind: 'a' }));
		await waitFor(() => expect(subscriptions).toHaveLength(3));
		const urls = (from: number) => subscriptions.slice(from).map(subscription => subscription.spec['url']);
		expect(urls(1).sort()).toStrictEqual(['GET /api/l/{id}', 'GET /api/r/{id}']);
		act(() => subscriptions[0]!.emit.data({ id: 'o2', kind: 'b' }));
		await waitFor(() => expect(subscriptions).toHaveLength(5));
		expect(subscriptions[1]!.cancel).toHaveBeenCalledTimes(1);
		expect(subscriptions[2]!.cancel).toHaveBeenCalledTimes(1);
		expect(subscriptions[0]!.cancel).not.toHaveBeenCalled();
		const byUrl = Object.fromEntries(subscriptions.slice(3).map(subscription => [String(subscription.spec['url']), subscription.params]));
		expect(byUrl).toStrictEqual({ 'GET /api/l/{id}': { id: 'o2' }, 'GET /api/r/{id}': { id: 'o2', kind: 'b' } });
	});

	it('cancel a running dependent when its owner fails, say why on it, and start it again when the owner answers', async () => {
		const { type, subscriptions } = fakeType();
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage(OWNER_JOB, { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.data({ id: 'o1' }));
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		// The dependent has not answered yet when its owner fails.
		act(() => subscriptions[0]!.emit.error(new Error('owner down')));
		await waitFor(() => expect(subscriptions[1]!.cancel).toHaveBeenCalledTimes(1));
		await waitFor(() =>
			expect(read('errors')).toStrictEqual({
				owner: { message: 'owner down' },
				job: { message: '[$sources.job] not requested: it reads "owner", which failed (owner down)' },
			})
		);
		// An answer of the cancelled subscription does not come back.
		act(() => subscriptions[1]!.emit.data({ id: 'ghost' }));
		expect(read('job')).toBeNull();
		act(() => subscriptions[0]!.emit.data({ id: 'o3' }));
		await waitFor(() => expect(subscriptions).toHaveLength(3));
		expect(subscriptions[2]!.params).toStrictEqual({ id: 'o3' });
		await waitFor(() => expect(read('errors')).toStrictEqual({}));
	});

	it('say once in the console that a dependency would never start, and keep that source waiting', async () => {
		const { type, subscriptions } = fakeType();
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/jobs/{id}\n    params:\n      id: $source.ghost.id\n', { http: type });
		await waitFor(() => expect(errorSpy.mock.calls.filter(([message]) => String(message).includes('$source.ghost, which is not a source of this page'))).toHaveLength(1));
		expect(subscriptions).toHaveLength(0);
	});
});
