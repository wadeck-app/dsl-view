import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { BackLink } from './BackLink.js';

function renderRow(props: React.ComponentProps<typeof BackLink>) {
	return render(
		<MemoryRouter initialEntries={['/jobs/j1/logs']}>
			<BackLink {...props} />
		</MemoryRouter>,
	);
}

describe('BackLink with crumbs', () => {
	it('draws its children after the link, in the same sticky row', () => {
		const { container } = renderRow({ label: 'Jobs', children: <span data-testid="crumb">j1</span> });
		const row = container.firstElementChild as HTMLElement;
		expect(row).toHaveClass('sticky', 'bg-bg');
		const link = screen.getByRole('link', { name: 'Jobs' });
		const crumb = screen.getByTestId('crumb');
		expect(row.contains(link) && row.contains(crumb)).toBe(true);
		expect(link.compareDocumentPosition(crumb) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('maxWidth keeps the content in a centred column while the row itself keeps the page background and its bleed', () => {
		const { container } = renderRow({ label: 'Jobs', maxWidth: 'md', children: <span>j1</span> });
		const row = container.firstElementChild as HTMLElement;
		expect(row).toHaveClass('-mx-4', 'bg-bg');
		expect(row).not.toHaveClass('max-w-4xl');
		const column = row.firstElementChild as HTMLElement;
		expect(column).toHaveClass('max-w-4xl', 'mx-auto', 'w-full');
		expect(column.contains(screen.getByRole('link', { name: 'Jobs' }))).toBe(true);
	});

	it('the link has no bottom margin once the row carries crumbs', () => {
		renderRow({ label: 'Jobs', children: <span>j1</span> });
		expect(screen.getByRole('link', { name: 'Jobs' })).not.toHaveClass('mb-4');
	});

	it('without children or maxWidth the row is the one of today', () => {
		const { container } = renderRow({ label: 'Jobs' });
		const row = container.firstElementChild as HTMLElement;
		expect(row.firstElementChild).toBe(screen.getByRole('link', { name: 'Jobs' }));
		expect(screen.getByRole('link', { name: 'Jobs' })).toHaveClass('mb-4');
	});

	it('an unknown maxWidth is reported and the row is not narrowed', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = renderRow({ label: 'Jobs', maxWidth: 'huge' as never, children: <span>j1</span> });
		expect(error.mock.calls.flat().join(' ')).toContain('maxWidth');
		expect((container.firstElementChild as HTMLElement).firstElementChild).not.toHaveClass('mx-auto');
		error.mockRestore();
	});

	it('inline ignores children and maxWidth (it is the link alone) and says so', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = renderRow({ label: 'Jobs', inline: true, children: <span data-testid="crumb">j1</span> });
		expect(container.firstElementChild).toBe(screen.getByRole('link', { name: 'Jobs' }));
		expect(screen.queryByTestId('crumb')).toBeNull();
		expect(warn.mock.calls.flat().join(' ')).toContain('inline');
		warn.mockRestore();
	});
});
