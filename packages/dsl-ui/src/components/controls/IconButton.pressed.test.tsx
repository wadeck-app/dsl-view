import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { IconButton } from './IconButton.js';

// A rail of icon buttons where one shows its panel: the open one is told to assistive technology and tinted, with no class from the caller.
describe('IconButton pressed', () => {
	it('without pressed the button is a plain action: no aria-pressed', () => {
		render(<IconButton icon="eye" aria-label="Open" />);
		expect(screen.getByRole('button', { name: 'Open' })).not.toHaveAttribute('aria-pressed');
	});

	it('pressed true sets aria-pressed true and tints the button', () => {
		render(<IconButton icon="eye" aria-label="Open" pressed />);
		const button = screen.getByRole('button', { name: 'Open' });
		expect(button).toHaveAttribute('aria-pressed', 'true');
		expect(button).toHaveClass('bg-primary-light');
	});

	it('pressed false keeps the toggle semantics with no tint', () => {
		render(<IconButton icon="eye" aria-label="Open" pressed={false} />);
		const button = screen.getByRole('button', { name: 'Open' });
		expect(button).toHaveAttribute('aria-pressed', 'false');
		expect(button).not.toHaveClass('bg-primary-light');
	});

	it('keeps the count in the name while pressed', () => {
		render(<IconButton icon="eye" aria-label="Open" pressed badge={3} />);
		expect(screen.getByRole('button', { name: 'Open, 3' })).toHaveAttribute('aria-pressed', 'true');
	});
});
