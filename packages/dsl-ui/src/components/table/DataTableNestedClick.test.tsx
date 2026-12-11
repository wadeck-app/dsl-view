// A link, button or field inside a row cell owns its click, like inside a clickable Card: it must not also click the row (orch-owner wrapped
// its list-view buttons in a stop-propagation fork for this).
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DataTable } from './DataTable.js';

type Row = { id: string; name: string };
const ROWS: Row[] = [{ id: '1', name: 'one' }];

function renderTable(onRowClick: () => void, onInner: () => void) {
	render(
		<DataTable
			rows={ROWS}
			onRowClick={onRowClick}
			columns={[
				{ key: 'name', label: 'Name', render: (row: Row) => row.name },
				{
					key: 'tools',
					label: 'Tools',
					render: () => (
						<span>
							<button type="button" onClick={onInner}>
								Logs
							</button>
							<a href="#x" onClick={onInner}>
								Open
							</a>
							<input aria-label="Note" />
							<span role="button" tabIndex={0} onClick={onInner}>
								Custom
							</span>
							<button type="button" onClick={onInner}>
								<svg data-testid="inside-button" />
							</button>
						</span>
					),
				},
			]}
		/>
	);
}

describe('a click on an interactive element inside a row cell', () => {
	it.each([
		['a button', () => screen.getByRole('button', { name: 'Logs' })],
		['a link', () => screen.getByRole('link', { name: 'Open' })],
		['a field', () => screen.getByLabelText('Note')],
		['an element with role button', () => screen.getByText('Custom')],
		['something inside a button', () => screen.getByTestId('inside-button')],
	])('on %s does not click the row', (_name, target) => {
		const onRowClick = vi.fn();
		const onInner = vi.fn();
		renderTable(onRowClick, onInner);
		fireEvent.click(target());
		expect(onRowClick).not.toHaveBeenCalled();
	});

	it('the inner element still gets its own click', () => {
		const onInner = vi.fn();
		renderTable(vi.fn(), onInner);
		fireEvent.click(screen.getByRole('button', { name: 'Logs' }));
		expect(onInner).toHaveBeenCalledTimes(1);
	});

	it('a click on plain cell text still clicks the row', () => {
		const onRowClick = vi.fn();
		renderTable(onRowClick, vi.fn());
		fireEvent.click(screen.getByText('one'));
		expect(onRowClick).toHaveBeenCalledTimes(1);
	});
});
