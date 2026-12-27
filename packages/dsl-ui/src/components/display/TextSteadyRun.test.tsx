import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Text } from './text/Text.js';

// A word that changes (a delivery state, a count) must not move what sits next to it, and a run that carries a tooltip must be reachable by keyboard.
describe('Text steady run', () => {
	it('tabular keeps digits of one width', () => {
		render(<Text text="16 selected" tabular />);
		expect(screen.getByText('16 selected')).toHaveClass('tabular-nums');
	});

	it('without tabular the digits keep the font default', () => {
		render(<Text text="16" />);
		expect(screen.getByText('16')).not.toHaveClass('tabular-nums');
	});

	it('reserve gives the run a fixed room in characters, so a changing word does not move its neighbours', () => {
		render(<Text text="sent" reserve="12ch" />);
		const run = screen.getByText('sent');
		expect(run).toHaveClass('inline-block');
		expect(run).toHaveClass('min-w-[12ch]');
	});

	it('an unknown reserve is reported and gives no room', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Text text="sent" reserve={'13ch' as never} />);
		expect(screen.getByText('sent')).not.toHaveClass('inline-block');
		expect(error.mock.calls.length + warn.mock.calls.length).toBeGreaterThan(0);
		error.mockRestore();
		warn.mockRestore();
	});

	it('focusable puts the run in the tab order with a visible focus ring', () => {
		render(<Text text="queued" focusable />);
		const run = screen.getByText('queued');
		expect(run).toHaveAttribute('tabindex', '0');
		expect(run.className).toContain('focus-visible:');
	});

	it('is not in the tab order by default', () => {
		render(<Text text="queued" />);
		expect(screen.getByText('queued')).not.toHaveAttribute('tabindex');
	});
});
