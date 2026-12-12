import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import { BackLink } from './BackLink.js';

function renderInline() {
	return render(
		<MemoryRouter initialEntries={['/jobs/j1/logs']}>
			<BackLink inline label="Jobs" />
		</MemoryRouter>,
	);
}

describe('BackLink inline', () => {
	it('is the link alone: no sticky row of its own, no bottom margin, so it sits in a row of crumbs', () => {
		const { container } = renderInline();
		const link = screen.getByRole('link', { name: 'Jobs' });
		expect(container.firstElementChild).toBe(link);
		expect(link).not.toHaveClass('mb-4');
	});

	it('still goes one segment up by default', () => {
		renderInline();
		expect(screen.getByRole('link', { name: 'Jobs' })).toHaveAttribute('href', '/jobs/j1');
	});

	it('without inline it keeps its sticky row and its margin', () => {
		const { container } = render(
			<MemoryRouter initialEntries={['/a/b']}>
				<BackLink label="Up" />
			</MemoryRouter>,
		);
		expect(container.firstElementChild).toHaveClass('sticky');
		expect(screen.getByRole('link', { name: 'Up' })).toHaveClass('mb-4');
	});
});
