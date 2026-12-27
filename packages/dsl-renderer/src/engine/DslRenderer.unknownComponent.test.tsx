import { act, fireEvent, render, screen } from '@testing-library/react';
import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { ComponentRegistryEntry } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import { UnknownComponentProvider } from '../registry/unknownComponent.js';
import { DslRenderer } from './DslRenderer.js';

const entry = (name: string, testId: string): ComponentRegistryEntry => ({ name, category: 'atomic', tags: [], render: () => <p data-testid={testId}>{name}</p> });

const registry = createRegistry([entry('Known', 'known')]);

describe('DslRenderer unknown component hook', () => {
	it('draws the default alert without a provider', () => {
		render(<DslRenderer node={{ $type: 'machine:Ghost' }} registry={registry} />);
		expect(screen.getByRole('alert').textContent).toContain('Unknown component type: machine:Ghost');
	});

	it('draws what the host gives, with the type and the node', () => {
		const seen = vi.fn((type: string, node: Record<string, unknown>) => <p data-testid="host">{`${type}:${String(node['label'])}`}</p>);
		render(
			<UnknownComponentProvider render={seen}>
				<DslRenderer node={{ $type: 'machine:Ghost', label: 'L' }} registry={registry} />
			</UnknownComponentProvider>,
		);
		expect(screen.getByTestId('host').textContent).toBe('machine:Ghost:L');
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('falls back to the default alert when the host does not handle the type (undefined)', () => {
		render(
			<UnknownComponentProvider render={(type) => (type.startsWith('machine:') ? <p>host</p> : undefined)}>
				<DslRenderer node={{ $type: 'Other' }} registry={registry} />
			</UnknownComponentProvider>,
		);
		expect(screen.getByRole('alert').textContent).toContain('Unknown component type: Other');
	});

	it('draws nothing when the host answers null', () => {
		const { container } = render(
			<UnknownComponentProvider render={() => null}>
				<DslRenderer node={{ $type: 'machine:Ghost' }} registry={registry} />
			</UnknownComponentProvider>,
		);
		expect(container.textContent).toBe('');
	});

	it('does not ask the host for a type that is registered', () => {
		const ask = vi.fn(() => <p>host</p>);
		render(
			<UnknownComponentProvider render={ask}>
				<DslRenderer node={{ $type: 'Known' }} registry={registry} />
			</UnknownComponentProvider>,
		);
		expect(ask).not.toHaveBeenCalled();
		expect(screen.getByTestId('known')).toBeInTheDocument();
	});

	it('asks again on a later render: the real component replaces the placeholder once registered, without remounting the page', async () => {
		function Page() {
			const [reg, setReg] = useState(registry);
			return (
				<UnknownComponentProvider render={() => <p data-testid="loading">loading</p>}>
					<button type="button" onClick={() => setReg(createRegistry([entry('Known', 'known'), entry('machine:Late', 'late')]))}>register</button>
					<DslRenderer node={{ $type: 'machine:Late' }} registry={reg} />
				</UnknownComponentProvider>
			);
		}
		render(<Page />);
		expect(screen.getByTestId('loading')).toBeInTheDocument();
		act(() => {
			fireEvent.click(screen.getByRole('button', { name: 'register' }));
		});
		expect(await screen.findByTestId('late')).toBeInTheDocument();
		expect(screen.queryByTestId('loading')).toBeNull();
	});

	it('a host renderer that throws is reported with the type and the default alert is drawn (the page and its siblings survive)', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		render(
			<UnknownComponentProvider render={() => { throw new Error('host boom'); }}>
				<DslRenderer node={{ $type: 'machine:Ghost' }} registry={registry} />
				<DslRenderer node={{ $type: 'Known' }} registry={registry} />
			</UnknownComponentProvider>,
		);
		expect(screen.getByRole('alert').textContent).toContain('Unknown component type: machine:Ghost');
		expect(screen.getByTestId('known')).toBeInTheDocument();
		const texts = error.mock.calls.map(call => String(call[0]));
		expect(texts.some(text => text.includes('machine:Ghost') && text.includes('host boom'))).toBe(true);
	});
});
