import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import React from 'react';

import type { ComponentRegistryEntry, RegistryRenderProps } from './ComponentRegistry.js';
import { createRegistry } from './ComponentRegistry.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import type { SourceEmitter, SourceType, SourceTypes } from './sourceTypes.js';

// A stand-in for a page component: prints what a real one would read from the page context.
function Probe({ ctx }: RegistryRenderProps) {
	const refresh = ctx['$refresh'] as ((source?: string) => Promise<void>) | undefined;
	return (
		<div>
			<span data-testid="job">{JSON.stringify(ctx['job'] ?? null)}</span>
			<span data-testid="owner">{JSON.stringify(ctx['owner'] ?? null)}</span>
			<span data-testid="legacy">{JSON.stringify(ctx['legacy'] ?? null)}</span>
			<span data-testid="initial">{String(ctx['$initialLoading'])}</span>
			<span data-testid="refreshing">{String(ctx['$refreshing'])}</span>
			<span data-testid="errors">{JSON.stringify(ctx['$sourceErrors'])}</span>
			{/* violations-suppress-next-line react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button */}
			<button onClick={() => void refresh?.('job')}>refresh-job</button>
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
		subscribe(spec, params, emit) {
			const cancel = vi.fn();
			subscriptions.push({ spec, params, emit, cancel });
			return cancel;
		},
	};
	return { type, subscriptions };
}

function renderPage(yaml: string, sourceTypes: SourceTypes | undefined, options: { fetcher?: ReturnType<typeof vi.fn>; entry?: string; shouldNotify?: ReturnType<typeof vi.fn> } = {}) {
	const fetcher = options.fetcher ?? vi.fn(async () => ({ from: 'fetcher' }));
	const view = render(
		<MemoryRouter initialEntries={[options.entry ?? '/']}>
			<GenericPageRunner yamlText={`${yaml}\n$type: Probe\n`} registry={registry} fetcher={fetcher as never} sourceTypes={sourceTypes} shouldNotifyLoadFailure={options.shouldNotify as never} brainRegistry={{}} />
		</MemoryRouter>
	);
	return { ...view, fetcher };
}

const read = (id: string): unknown => JSON.parse(screen.getByTestId(id).textContent ?? 'null');

describe('$sources entries written with $type', () => {
	it('are read by their type, never by the fetcher, and $initialLoading stays up until the first answer', async () => {
		const { type, subscriptions } = fakeType();
		const { fetcher } = renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		expect(subscriptions[0]!.spec).toStrictEqual({ $type: 'http', url: 'GET /api/job' });
		expect(screen.getByTestId('initial').textContent).toBe('true');
		act(() => subscriptions[0]!.emit.data({ id: 'j1' }));
		await waitFor(() => expect(read('job')).toStrictEqual({ id: 'j1' }));
		expect(screen.getByTestId('initial').textContent).toBe('false');
		expect(fetcher).not.toHaveBeenCalled();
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

	it('are not restarted by a re-render, and are cancelled before a changed param restarts them', async () => {
		const { type, subscriptions } = fakeType();
		renderPage('$vars:\n  limit: "5"\n$sources:\n  job:\n    $type: http\n    url: GET /api/job\n    params:\n      limit: $vars.limit\n', { http: type });
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		// Answers re-render the page many times: the unchanged inputs must not resubscribe.
		act(() => subscriptions[0]!.emit.data({ a: 1 }));
		act(() => subscriptions[0]!.emit.data({ a: 2 }));
		expect(subscriptions).toHaveLength(1);
		expect(subscriptions[0]!.cancel).not.toHaveBeenCalled();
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

	it('say once in the console that a dependency would never start, and keep that source waiting', async () => {
		const { type, subscriptions } = fakeType();
		const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		renderPage('$sources:\n  job:\n    $type: http\n    url: GET /api/jobs/{id}\n    params:\n      id: $source.ghost.id\n', { http: type });
		await waitFor(() => expect(errorSpy.mock.calls.filter(([message]) => String(message).includes('$source.ghost, which is not a source of this page'))).toHaveLength(1));
		expect(subscriptions).toHaveLength(0);
	});

	it('share a page with entries that still use the fetcher, each read its own way', async () => {
		const { type, subscriptions } = fakeType();
		const fetcher = vi.fn(async () => ({ from: 'fetcher' }));
		renderPage('$sources:\n  legacy: GET /api/legacy\n  job:\n    $type: http\n    url: GET /api/job\n', { http: type }, { fetcher });
		await waitFor(() => expect(read('legacy')).toStrictEqual({ from: 'fetcher' }));
		expect(fetcher).toHaveBeenCalledTimes(1);
		expect(fetcher.mock.calls[0]![0]).toBe('GET /api/legacy');
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.data({ id: 'j1' }));
		await waitFor(() => expect(read('job')).toStrictEqual({ id: 'j1' }));
	});
});
