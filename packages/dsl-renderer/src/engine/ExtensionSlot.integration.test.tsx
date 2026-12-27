import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { createRegistry } from '../ComponentRegistry.js';
import type { ComponentRegistryEntry } from '../ComponentRegistry.js';
import { fakeHost, type TestFetcher } from '../fakeHost.testkit.js';
import { GenericPageRunner } from '../pageRunner/GenericPageRunner.js';

// End-to-end check that ExtensionSlot works through the real $sources pipeline
// (a typed source -> sourceData -> ctx), not just with items injected directly into ctx.
// Only the fetcher behind the fake host (the network boundary) is mocked.

const TextBox: ComponentRegistryEntry = {
	name: 'TextBox',
	category: 'atomic',
	tags: [],
	render: ({ node }) => <div data-testid="textbox">{node['text'] as string}</div>,
};

const registry = createRegistry([TextBox]);

const PAGE = `
$sources:
  contributions:
    $type: http
    url: GET /api/slots/queue:subscriber-row/contributions
$type: ExtensionSlot
items: $sources.contributions
`;

function SlotPage({ fetcher }: { fetcher: ReturnType<typeof vi.fn> }) {
	const host = fakeHost(fetcher as TestFetcher);
	return (
		<MemoryRouter>
			<GenericPageRunner yamlText={PAGE} registry={registry} sourceTypes={host.sourceTypes} actionTypes={host.actionTypes} />
		</MemoryRouter>
	);
}

describe('ExtensionSlot + $sources integration', () => {
	it('renders DSL nodes fetched from the network as ExtensionSlot contributions', async () => {
		const fetcher = vi.fn().mockResolvedValue([
			{ $type: 'TextBox', text: 'from-module-a' },
			{ $type: 'TextBox', text: 'from-module-b' },
		]);

		render(<SlotPage fetcher={fetcher} />);

		await waitFor(() => {
			expect(screen.getAllByTestId('textbox')).toHaveLength(2);
		});

		expect(fetcher).toHaveBeenCalledWith('GET /api/slots/queue:subscriber-row/contributions', undefined, undefined, undefined);
		const textboxes = screen.getAllByTestId('textbox');
		expect(textboxes[0]).toHaveTextContent('from-module-a');
		expect(textboxes[1]).toHaveTextContent('from-module-b');
	});

	it('shows an alert when the endpoint returns a non-array (envelope) shape instead of a bare array', async () => {
		const fetcher = vi.fn().mockResolvedValue({ items: [{ $type: 'TextBox', text: 'wrapped' }] });

		render(<SlotPage fetcher={fetcher} />);

		await waitFor(() => {
			expect(screen.getByRole('alert')).toHaveTextContent(/did not resolve to an array/i);
		});
		expect(screen.queryByTestId('textbox')).toBeNull();
	});
});
