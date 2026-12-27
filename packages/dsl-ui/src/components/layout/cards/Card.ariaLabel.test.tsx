import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Card } from './Card.js';

// A clickable Card is role=button and its name is its whole content: two cards with the same words are two controls with the same name.
describe('Card ariaLabel', () => {
	it('names a clickable card, which is then found by that name', () => {
		render(
			<Card onClick={vi.fn()} ariaLabel="Open job-1">
				<span>Details</span>
			</Card>,
		);

		expect(screen.getByRole('button', { name: 'Open job-1' })).toHaveAttribute('aria-label', 'Open job-1');
	});

	it('tells apart two cards with the same content', () => {
		render(
			<>
				<Card onClick={vi.fn()} ariaLabel="Open job-1">Details</Card>
				<Card onClick={vi.fn()} ariaLabel="Open job-2">Details</Card>
			</>,
		);

		expect(screen.getByRole('button', { name: 'Open job-2' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Details' })).toBeNull();
	});

	it('without it, the name is the content as before and no aria-label is written', () => {
		render(<Card onClick={vi.fn()}>Details</Card>);
		const card = screen.getByRole('button', { name: 'Details' });

		expect(card).not.toHaveAttribute('aria-label');
	});

	it('a card that is not clickable has no role to name: the label is not written and the author is told', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<Card ariaLabel="Job 1">Details</Card>);

		expect(container.firstElementChild).not.toHaveAttribute('aria-label');
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]?.[0])).toContain('[Card] ariaLabel "Job 1" is ignored');
		expect(String(warn.mock.calls[0]?.[0])).toContain('onClick');
		warn.mockRestore();
	});
});
