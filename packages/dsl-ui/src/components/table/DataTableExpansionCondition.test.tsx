import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ColumnHelpers, DataTable } from './DataTable.js';

type Row = { name: string; hasDetail: boolean; id?: string };
const cols = [ColumnHelpers.text<Row>('name', 'Name')];
const expansion = { $type: 'Detail' };
const renderNode = (_node: Record<string, unknown>, ctx: Record<string, unknown>) => <span data-testid="panel">{(ctx['row'] as Row).name}</span>;

afterEach(() => vi.restoreAllMocks());

// Rows without an id are keyed by their position: after a filter the expanded position can hold a row that cannot expand.
describe('DataTable expansion follows expansionCondition', () => {
	const all: Row[] = [
		{ name: 'A', hasDetail: true },
		{ name: 'B', hasDetail: true },
		{ name: 'C', hasDetail: true },
	];

	it('draws no panel row for a row that does not pass expansionCondition, even when its key is the expanded one', () => {
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const { rerender } = render(<DataTable rows={all} columns={cols} expansion={expansion} expansionCondition="hasDetail" renderNode={renderNode} />);
		fireEvent.click(screen.getAllByRole('button', { name: 'Expand row' })[1]!);
		expect(screen.getByTestId('panel')).toHaveTextContent('B');

		// The filter leaves [A, C-without-detail]: position 1 is now a row that cannot expand.
		rerender(<DataTable rows={[all[0]!, { name: 'D', hasDetail: false }]} columns={cols} expansion={expansion} expansionCondition="hasDetail" renderNode={renderNode} />);
		expect(screen.queryByTestId('panel')).toBeNull();
		expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
	});

	it('warns once that rows without a key make the expansion fragile', () => {
		const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
		// Four rows: the warning is once per text, and the text carries the count (the first test used three).
		render(<DataTable rows={[...all, { name: 'Z', hasDetail: true }]} columns={cols} expansion={expansion} renderNode={renderNode} />);
		expect(warn.mock.calls.flat().join(' ')).toContain('position in the rows');
	});

	it('does not warn when the rows carry their key', () => {
		const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
		render(<DataTable rows={all.map((r, i) => ({ ...r, id: `r${i}-nowarn` }))} columns={cols} expansion={expansion} renderNode={renderNode} />);
		expect(warn.mock.calls.flat().join(' ')).not.toContain('position in the rows');
	});
});
