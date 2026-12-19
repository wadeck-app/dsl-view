// Reported by machine-owner: rows were keyed by position, so when a refresh inserted rows above between the press and the release of a click, the pressed
// button became the button of the row that took its place and the click acted on another row.
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DataTable, type TableColumn } from './DataTable.js';

type Row = { id: string; command: string };

const columns: TableColumn<Row>[] = [{ key: 'command', label: 'Command', render: (row: Row) => row.command }, { type: 'actions', items: [{ label: 'Deny', action: 'deny' }] } as never];

describe('a row keeps its DOM nodes when rows are inserted above it', () => {
	it('the button pressed in a row stays inside that row after a refresh puts newer rows above', () => {
		const older: Row[] = [
			{ id: 'b', command: 'free -m' },
			{ id: 'a', command: 'ls' },
		];
		const { rerender } = render(<DataTable rows={older} columns={columns} onAction={() => undefined} />);
		const pressed = screen.getAllByRole('button', { name: 'Deny' })[0]!;
		expect(pressed.closest('tr')?.getAttribute('data-row-key')).toBe('b');

		const newer: Row[] = [{ id: 'd', command: 'whoami' }, { id: 'c', command: 'pwd' }, ...older];
		rerender(<DataTable rows={newer} columns={columns} onAction={() => undefined} />);

		expect(pressed.isConnected).toBe(true);
		expect(pressed.closest('tr')?.getAttribute('data-row-key')).toBe('b');
	});

	it('rows without a rowKey value still render (position is the only identity they have)', () => {
		const rows = [{ command: 'one' }, { command: 'two' }] as unknown as Row[];
		render(<DataTable rows={rows} columns={columns} onAction={() => undefined} />);
		expect(screen.getAllByRole('button', { name: 'Deny' })).toHaveLength(2);
	});
});

describe('rows that share a rowKey value', () => {
	it('render every row and give React no duplicate key', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const rows: Row[] = [
			{ id: 'same', command: 'first' },
			{ id: 'same', command: 'second' },
		];
		render(<DataTable rows={rows} columns={columns} onAction={() => undefined} />);
		expect(screen.getByText('first')).toBeTruthy();
		expect(screen.getByText('second')).toBeTruthy();
		expect(error.mock.calls.map((call) => String(call[0])).filter((text) => text.includes('same key'))).toEqual([]);
		error.mockRestore();
	});
});
