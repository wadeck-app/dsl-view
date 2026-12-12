import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { IconButton } from './IconButton.js';

describe('IconButton count', () => {
	it('draws a plain number below the icon, inside the button', () => {
		render(<IconButton icon={<svg />} aria-label="Notices" count={3} />);
		const button = screen.getByRole('button', { name: 'Notices' });
		expect(button).toHaveTextContent('3');
		expect(button.querySelector('[data-icon-count]')).not.toBeNull();
	});

	it('keeps one accessible name: the number is not part of it', () => {
		render(<IconButton icon={<svg />} aria-label="Notices" count={3} />);
		expect(screen.getByRole('button', { name: 'Notices' })).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: /3/ })).toBeNull();
	});

	it('draws nothing for 0 or no count, and the button keeps its square', () => {
		render(<IconButton icon={<svg />} aria-label="Zero" count={0} />);
		render(<IconButton icon={<svg />} aria-label="None" />);
		expect(screen.getByRole('button', { name: 'Zero' }).querySelector('[data-icon-count]')).toBeNull();
		expect(screen.getByRole('button', { name: 'None' }).querySelector('[data-icon-count]')).toBeNull();
	});

	it('count and badge together are reported: the count wins', async () => {
		const { vi } = await import('vitest');
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<IconButton icon={<svg />} aria-label="Both" count={2} badge={5} />);
		expect(warn.mock.calls.flat().join(' ')).toContain('count');
		expect(screen.getByRole('button', { name: 'Both' })).toHaveTextContent('2');
		warn.mockRestore();
	});
});
