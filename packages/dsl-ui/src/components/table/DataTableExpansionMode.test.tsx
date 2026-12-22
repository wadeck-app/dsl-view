import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ColumnHelpers, DataTable } from './DataTable.js';

type Row = { id: string; name: string };
const rows: Row[] = [
	{ id: 'a', name: 'A' },
	{ id: 'b', name: 'B' },
	{ id: 'c', name: 'C' },
];
const cols = [ColumnHelpers.text<Row>('name', 'Name')];
const expansion = { $type: 'Detail' };
const renderNode = (_node: Record<string, unknown>, ctx: Record<string, unknown>) => <span data-testid="panel">{(ctx['row'] as Row).name}</span>;

const table = (mode?: 'single' | 'multiple') => (
	<DataTable rows={rows} columns={cols} expansion={expansion} expansionMode={mode} renderNode={renderNode} />
);
const toggles = () => screen.getAllByRole('button', { name: /(Expand|Collapse) row/ });
const panels = () => screen.queryAllByTestId('panel').map(p => p.textContent);

describe('DataTable expansionMode', () => {
	it('is multiple by default: opening a row keeps the others open', () => {
		render(table());
		fireEvent.click(toggles()[0]!);
		fireEvent.click(toggles()[1]!);
		expect(panels()).toEqual(['A', 'B']);
	});

	it('single, asked explicitly, is an accordion: opening a row closes the one that was open', () => {
		render(table('single'));
		fireEvent.click(toggles()[0]!);
		fireEvent.click(toggles()[2]!);
		expect(panels()).toEqual(['C']);
	});

	it('an unknown mode is reported and behaves as the default (several rows open)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(table('accordion' as unknown as 'single'));
		fireEvent.click(toggles()[0]!);
		fireEvent.click(toggles()[1]!);
		expect(panels()).toEqual(['A', 'B']);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('expansionMode "accordion" is not known'));
		warn.mockRestore();
	});

	it('multiple keeps every opened row open, each with its own aria-expanded', () => {
		render(table('multiple'));
		fireEvent.click(toggles()[0]!);
		fireEvent.click(toggles()[2]!);
		expect(panels()).toEqual(['A', 'C']);
		expect(toggles().map(t => t.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'true']);
	});

	it('multiple closes only the row whose toggle is clicked again', () => {
		render(table('multiple'));
		fireEvent.click(toggles()[0]!);
		fireEvent.click(toggles()[1]!);
		fireEvent.click(toggles()[0]!);
		expect(panels()).toEqual(['B']);
	});

	it('multiple follows the row, not its position, when the rows are reordered', () => {
		const { rerender } = render(table('multiple'));
		fireEvent.click(toggles()[0]!);
		rerender(<DataTable rows={[rows[2]!, rows[1]!, rows[0]!]} columns={cols} expansion={expansion} expansionMode="multiple" renderNode={renderNode} />);
		expect(panels()).toEqual(['A']);
	});
});
