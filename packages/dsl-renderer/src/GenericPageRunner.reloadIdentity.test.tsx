import { act, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import type { ComponentRegistryEntry } from './ComponentRegistry.js';
import { createRegistry } from './ComponentRegistry.js';
import { fakeHost } from './fakeHost.testkit.js';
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
