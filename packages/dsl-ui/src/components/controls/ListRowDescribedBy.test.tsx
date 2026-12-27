import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { Tooltip } from '../overlay/Tooltip.js';
import { ListRow, ListRowGroup } from './rows/ListRow.js';

// A Tooltip around a row points it at the card with aria-describedby: a row that drops the prop loses the description for a screen reader.
describe('ListRow aria-describedby', () => {
	it('a button row keeps the id it is given', () => {
		render(<ListRowGroup ariaLabel="Runs"><ListRow aria-describedby="why">One</ListRow></ListRowGroup>);
		expect(screen.getByRole('button', { name: 'One' })).toHaveAttribute('aria-describedby', 'why');
	});

	it('a link row keeps the id it is given', () => {
		render(
			<MemoryRouter>
				<ListRowGroup ariaLabel="Runs"><ListRow to="/runs/1" aria-describedby="why">One</ListRow></ListRowGroup>
			</MemoryRouter>,
		);
		expect(screen.getByRole('link', { name: 'One' })).toHaveAttribute('aria-describedby', 'why');
	});

	it('a Tooltip around a row describes it', () => {
		render(<ListRowGroup ariaLabel="Runs"><Tooltip content="Run tip"><ListRow>One</ListRow></Tooltip></ListRowGroup>);
		const ids = (screen.getByRole('button', { name: 'One' }).getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
		expect(ids.length).toBeGreaterThan(0);
		expect(ids.map(id => document.getElementById(id)?.textContent ?? '').join(' ')).toContain('Run tip');
	});
});
