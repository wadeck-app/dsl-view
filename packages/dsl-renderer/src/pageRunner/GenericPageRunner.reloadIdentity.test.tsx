import { act, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import type { ComponentRegistryEntry } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import { fakeHost } from '../fakeHost.testkit.js';
import { GenericPageRunner } from './GenericPageRunner.js';

// Stand-in for a registry entry: it only has to exist so the page renders.
const ProbeEntry: ComponentRegistryEntry = { name: 'Probe', category: 'atomic', tags: [], render: () => <div>probe</div> };
const registry = createRegistry([ProbeEntry]);

const PAGE = '$type: Probe\n$sources:\n  jobs: { $type: http, url: GET /api/jobs }\n';

// The host re-renders the runner for its own reasons (a notification, a theme, a route state). What it hands over is what a host
// written the natural way hands over: a host (source and action types) built in its render body, so their identity changes at every render.
function Host({ fetchSpy, tick }: { fetchSpy: (url: string) => void; tick: number }) {
	void tick;
	const host = fakeHost(async (url: string) => {
		fetchSpy(url);
		return [];
	});
	return (
		<MemoryRouter initialEntries={['/p']}>
			<GenericPageRunner
				yamlText={PAGE}
				registry={registry}
				sourceTypes={host.sourceTypes}
				actionTypes={host.actionTypes}
			/>
		</MemoryRouter>
	);
}

describe('GenericPageRunner: a source is fetched once at mount, whatever the host re-renders', () => {
	it('does not reload the sources when only the identity of the source and action types changes', async () => {
		const fetchSpy = vi.fn();
		const { rerender } = render(<Host fetchSpy={fetchSpy} tick={0} />);
		await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
		for (let tick = 1; tick <= 4; tick++) {
			await act(async () => {
				rerender(<Host fetchSpy={fetchSpy} tick={tick} />);
			});
		}
		expect(fetchSpy.mock.calls.map(([url]) => url)).toStrictEqual(['GET /api/jobs']);
	});
});

describe('GenericPageRunner: the handlers keep their identity across renders', () => {
	it('a re-render with the same page hands the same onAction and named handler (reloadSources is stable)', async () => {
		const seen: Array<Record<string, unknown>> = [];
		const Capture: ComponentRegistryEntry = {
			name: 'Capture',
			category: 'atomic',
			tags: [],
			render: ({ ctx }) => {
				seen.push(ctx);
				return <div>capture</div>;
			},
		};
		const captureRegistry = createRegistry([Capture]);
		const page = '$type: Capture\n$sources:\n  jobs: { $type: http, url: GET /api/jobs }\n$actions:\n  save: { $type: http, url: POST /api/save }\n';
		const host = fakeHost(async () => ({}));
		// A new element each time: React skips the render of an element object it already rendered.
		const element = () => (
			<MemoryRouter initialEntries={['/p']}>
				<GenericPageRunner yamlText={page} registry={captureRegistry} sourceTypes={host.sourceTypes} actionTypes={host.actionTypes} />
			</MemoryRouter>
		);
		const { rerender } = render(element());
		await waitFor(() => expect(seen.length).toBeGreaterThan(0));
		const before = seen.length;
		await act(async () => {
			rerender(element());
		});
		expect(seen.length).toBeGreaterThan(before);
		const first = seen[before - 1]!;
		const last = seen[seen.length - 1]!;
		expect(typeof last['save']).toBe('function');
		expect(last['save']).toBe(first['save']);
		expect(last['onAction']).toBe(first['onAction']);
		expect(last['onBatchAction']).toBe(first['onBatchAction']);
	});
});
