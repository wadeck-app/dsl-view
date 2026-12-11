import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { Badge } from './Badge.js';

// A badge that carries a tooltip must be reachable by keyboard when the tooltip says something the label does not; a plain badge stays out of the tab order.
describe('Badge focusable', () => {
	it('is not a tab stop by default, even with a title', () => {
		render(<Badge label="remote" title="Runs on another host" />);
		expect(screen.getByText('remote')).not.toHaveAttribute('tabindex');
	});

	it('focusable puts it in the tab order with a visible focus ring', () => {
		render(<Badge label="remote" title="Runs on another host" focusable />);
		const badge = screen.getByText('remote');
		expect(badge).toHaveAttribute('tabindex', '0');
		expect(badge.className).toContain('focus-visible:ring-2');
	});

	it('keyboard focus opens the tooltip', async () => {
		const user = userEvent.setup();
		render(<Badge label="remote" title="Runs on another host" focusable />);
		await user.tab();
		expect(screen.getByText('remote')).toHaveFocus();
		expect(await screen.findByRole('tooltip')).toHaveTextContent('Runs on another host');
	});

	it('focusable without a title is reported: a tab stop with nothing to show is noise', () => {
		const calls: string[] = [];
		const original = console.error;
		console.error = (message: unknown) => calls.push(String(message));
		try {
			render(<Badge label="remote" focusable />);
		} finally {
			console.error = original;
		}
		expect(calls.join(' ')).toContain('[Badge]');
		expect(screen.getByText('remote')).not.toHaveAttribute('tabindex');
	});
});
