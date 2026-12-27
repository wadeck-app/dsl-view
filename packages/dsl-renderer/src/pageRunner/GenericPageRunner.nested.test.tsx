import { act, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import type { ComponentRegistryEntry, RegistryRenderProps } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import { GenericPageRunner } from './GenericPageRunner.js';
import type { SourceEmitter, SourceType, SourceTypes } from '../hostTypes/sourceTypes.js';

// Can a page runner run INSIDE another one (a view contributed to a slot that declares its own $sources)? Asked by app-core-owner for
// task-owner's contributed views. The runner is a plain React component with its own context, so it should: this pins what the host relies on.

const OUTER_YAML = '$sources:\n  job:\n    $type: http\n    url: GET /api/outer\n$type: Outer\n';
const INNER_YAML = '$sources:\n  job:\n    $type: http\n    url: GET /api/inner\n$type: Probe\n';

interface Subscription {
	url: string;
	emit: SourceEmitter;
	cancel: ReturnType<typeof vi.fn>;
}

function fakeType(): { type: SourceType; subscriptions: Subscription[] } {
	const subscriptions: Subscription[] = [];
	const type: SourceType = {
		specKeys: ['url'],
		validate: () => [],
		typeOf: () => ({ typeExpr: 'unknown' }),
		subscribe(spec, _params, emit) {
			const cancel = vi.fn();
			subscriptions.push({ url: String(spec['url']), emit, cancel });
			return cancel;
		},
	};
	return { type, subscriptions };
}

// Prints what the page it sits in has under `job`.
function Probe({ ctx }: RegistryRenderProps) {
	return <span data-testid="inner-job">{JSON.stringify(ctx['job'] ?? null)}</span>;
}

// Whether the inner runner is mounted, set by the test from OUTSIDE the outer runner so toggling it never re-keys the outer page.
const ShowInner = React.createContext(true);

function makeRegistry(sourceTypes: SourceTypes) {
	function Outer({ ctx }: RegistryRenderProps) {
		const showInner = React.useContext(ShowInner);
		return (
			<div>
				<span data-testid="outer-job">{JSON.stringify(ctx['job'] ?? null)}</span>
				{showInner && <GenericPageRunner yamlText={INNER_YAML} registry={registry} sourceTypes={sourceTypes} />}
			</div>
		);
	}
	const registry = createRegistry([
		{ name: 'Outer', category: 'atomic', tags: [], render: props => <Outer {...props} /> } as ComponentRegistryEntry,
		{ name: 'Probe', category: 'atomic', tags: [], render: props => <Probe {...props} /> } as ComponentRegistryEntry,
	]);
	return registry;
}

describe('a page runner nested in a page runner', () => {
	it('each runner reads its own source under the same name, the inner one never sees the outer data', async () => {
		const { type, subscriptions } = fakeType();
		const registry = makeRegistry({ http: type });
		render(
			<MemoryRouter>
				<GenericPageRunner yamlText={OUTER_YAML} registry={registry} sourceTypes={{ http: type }} />
			</MemoryRouter>,
		);
		await waitFor(() => expect(subscriptions.map(s => s.url).sort()).toEqual(['GET /api/inner', 'GET /api/outer']));
		act(() => subscriptions.find(s => s.url === 'GET /api/outer')!.emit.data({ id: 'outer' }));
		expect(JSON.parse(screen.getByTestId('outer-job').textContent ?? 'null')).toStrictEqual({ id: 'outer' });
		// The inner page has not answered yet: it does not inherit the outer `job`.
		expect(JSON.parse(screen.getByTestId('inner-job').textContent ?? 'null')).toBeNull();
		act(() => subscriptions.find(s => s.url === 'GET /api/inner')!.emit.data({ id: 'inner' }));
		expect(JSON.parse(screen.getByTestId('inner-job').textContent ?? 'null')).toStrictEqual({ id: 'inner' });
		expect(JSON.parse(screen.getByTestId('outer-job').textContent ?? 'null')).toStrictEqual({ id: 'outer' });
	});

	it('unmounting the inner runner cancels only its own subscription', async () => {
		const { type, subscriptions } = fakeType();
		const registry = makeRegistry({ http: type });
		const page = (show: boolean) => (
			<MemoryRouter>
				<ShowInner.Provider value={show}>
					<GenericPageRunner yamlText={OUTER_YAML} registry={registry} sourceTypes={{ http: type }} />
				</ShowInner.Provider>
			</MemoryRouter>
		);
		const view = render(page(true));
		await waitFor(() => expect(subscriptions).toHaveLength(2));
		view.rerender(page(false));
		await waitFor(() => expect(subscriptions.find(s => s.url === 'GET /api/inner')!.cancel).toHaveBeenCalled());
		expect(subscriptions.find(s => s.url === 'GET /api/outer')!.cancel).not.toHaveBeenCalled();
	});
});
