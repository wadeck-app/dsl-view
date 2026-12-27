import { act, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import type { ComponentRegistryEntry, RegistryRenderProps } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import type { SourceEmitter, SourceType } from '../hostTypes/sourceTypes.js';

// A host that republishes a component library hands the page a NEW registry object. The page must show the new components without
// restarting its sources (asked by app-core-owner: a module republish reloaded every source of the page).

const YAML = '$vars:\n  note: start\n$sources:\n  job:\n    $type: http\n    url: GET /api/job\n$type: Probe\n';

interface Subscription {
	emit: SourceEmitter;
	cancel: ReturnType<typeof vi.fn>;
}

function fakeType(): { type: SourceType; subscriptions: Subscription[] } {
	const subscriptions: Subscription[] = [];
	const type: SourceType = {
		specKeys: ['url'],
		validate: () => [],
		typeOf: () => ({ typeExpr: 'unknown' }),
		subscribe(_spec, _params, emit) {
			const cancel = vi.fn();
			subscriptions.push({ emit, cancel });
			return cancel;
		},
	};
	return { type, subscriptions };
}

function registryShowing(label: string) {
	const Probe = ({ ctx }: RegistryRenderProps) => (
		<div>
			<span data-testid="probe">
				{label}:{JSON.stringify(ctx['job'] ?? null)}
			</span>
			<span data-testid="note">{String((ctx['$vars'] as Record<string, unknown> | undefined)?.['note'])}</span>
			{/* violations-suppress-next-line react/no-raw-button test stand-in; dsl-renderer cannot import dsl-ui's Button */}
			<button onClick={() => (ctx['$setVar'] as (k: string, v: unknown) => void)('note', 'edited')}>edit</button>
		</div>
	);
	return createRegistry([{ name: 'Probe', category: 'atomic', tags: [], render: props => <Probe {...props} /> } as ComponentRegistryEntry]);
}

describe('GenericPageRunner given a new registry object', () => {
	it('renders with the new registry and keeps its sources: no cancel, no second subscription, data kept', async () => {
		const { type, subscriptions } = fakeType();
		const page = (registry: ReturnType<typeof registryShowing>) => (
			<MemoryRouter>
				<GenericPageRunner yamlText={YAML} registry={registry} sourceTypes={{ http: type }} />
			</MemoryRouter>
		);
		const view = render(page(registryShowing('v1')));
		await waitFor(() => expect(subscriptions).toHaveLength(1));
		act(() => subscriptions[0]!.emit.data({ id: 'j1' }));
		await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('v1:{"id":"j1"}'));

		// State the user typed before the republish (a `$vars` value) must survive it.
		act(() => screen.getByText('edit').click());
		await waitFor(() => expect(screen.getByTestId('note').textContent).toBe('edited'));

		view.rerender(page(registryShowing('v2')));

		await waitFor(() => expect(screen.getByTestId('probe').textContent).toBe('v2:{"id":"j1"}'));
		expect(subscriptions).toHaveLength(1);
		expect(subscriptions[0]!.cancel).not.toHaveBeenCalled();
		expect(screen.getByTestId('note').textContent).toBe('edited');
	});
});
