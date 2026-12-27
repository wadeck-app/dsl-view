// The switch is drawn with one icon per state whose colours are theme tokens (muted when off, the accent when on): no fixed grey, no white thumb, so it follows the theme.
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Switch } from './toggles/Switch.js';

const icon = () => screen.getByRole('switch').querySelector('svg') as SVGElement;

describe('Switch theme', () => {
	it('uses no fixed colour: the off icon is the muted token, the on icon the accent token', () => {
		const { rerender } = render(<Switch checked={false} onChange={vi.fn()} />);
		expect(icon()).toHaveClass('text-muted');
		expect(screen.getByRole('switch').className).not.toContain('gray-');
		rerender(<Switch checked onChange={vi.fn()} />);
		expect(icon()).toHaveClass('text-[var(--color-primary-solid)]');
		expect(icon().getAttribute('class')).not.toMatch(/text-(white|gray)/);
	});

	it('the focus indicator is the same outline on and off, on the button', () => {
		for (const checked of [false, true]) {
			const { unmount } = render(<Switch checked={checked} onChange={vi.fn()} />);
			expect(screen.getByRole('switch')).toHaveClass('focus-visible:outline', 'focus-visible:outline-2', 'focus-visible:outline-offset-2');
			unmount();
		}
	});

	it('dims when disabled', () => {
		render(<Switch checked onChange={vi.fn()} disabled />);
		expect(screen.getByRole('switch')).toHaveClass('disabled:opacity-50');
	});
});
