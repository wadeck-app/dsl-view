import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ColumnHelpers, DataTable } from './DataTable.js';

type Row = { id: string; name: string };

const cols = [ColumnHelpers.text<Row>('name', 'Name')];
const rows: Row[] = [{ id: '1', name: 'A' }];

afterEach(() => {
	vi.restoreAllMocks();
});

describe('DataTable ariaLabel', () => {
	it('names the table element', () => {
		render(<DataTable rows={rows} columns={cols} ariaLabel="Open orders" />);
		expect(screen.getByRole('table', { name: 'Open orders' })).toBeInTheDocument();
	});

	it('tells two tables apart', () => {
		render(
			<>
				<DataTable rows={rows} columns={cols} ariaLabel="First" />
				<DataTable rows={rows} columns={cols} ariaLabel="Second" />
			</>,
		);
		expect(screen.getByRole('table', { name: 'First' })).not.toBe(screen.getByRole('table', { name: 'Second' }));
	});

	it('leaves the table unnamed by default', () => {
		render(<DataTable rows={rows} columns={cols} />);
		expect(screen.getByRole('table')).not.toHaveAttribute('aria-label');
	});

	it('reports a value that is not a non-empty string and leaves the table unnamed', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<DataTable rows={rows} columns={cols} ariaLabel={42 as never} />);
		expect(screen.getByRole('table')).not.toHaveAttribute('aria-label');
		expect(warn.mock.calls.flat().join(' ')).toContain('[DataTable] ariaLabel');
	});
});
