import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { IconButton } from './IconButton.js';

/* A count on the corner of an icon button (notices, filters, permissions): shown, and part of the accessible name. */
describe('IconButton badge', () => {
	it('shows the count on the corner and reads it in the name of the button', () => {
		render(<IconButton icon={<svg />} aria-label="Notices" badge={3} />);
		const button = screen.getByRole('button', { name: 'Notices, 3' });
		expect(button.parentElement).toHaveTextContent('3');
	});

	it('keeps the count out of the button itself, so the icon stays centred', () => {
		render(<IconButton icon={<svg />} aria-label="Notices" badge={3} />);
		expect(screen.getByRole('button', { name: 'Notices, 3' })).not.toHaveTextContent('3');
	});

	it('draws nothing for no count or zero, and keeps the plain name', () => {
		render(
			<>
				<IconButton icon={<svg />} aria-label="None" />
				<IconButton icon={<svg />} aria-label="Zero" badge={0} />
				<IconButton icon={<svg />} aria-label="Empty" badge="" />
			</>,
		);
		for (const name of ['None', 'Zero', 'Empty']) {
			expect(screen.getByRole('button', { name }).parentElement).not.toHaveTextContent(/\d/);
		}
	});

	// Measured on the real page: the same fixed offset from the button corner covered 52% of a 16px icon on a 22px button and 13.5% on a 36px one.
	// The badge hangs from the centre of the button (where the 16px icon is), so it overlaps the icon corner by the same amount on every size.
	it.each(['icon-xs', 'icon-sm', 'icon', 'icon-field'] as const)('anchors the count to the icon corner, not to the button corner, on size %s', (size) => {
		render(<IconButton icon={<svg />} aria-label="Notices" size={size} badge={3} />);
		const wrapper = screen.getByRole('button', { name: 'Notices, 3' }).nextElementSibling as HTMLElement;
		expect(wrapper).toHaveClass('left-[calc(50%+2px)]', 'bottom-[calc(50%+1px)]');
		expect(wrapper.className).not.toMatch(/-right-|-top-/);
	});

	it('takes a short text too, e.g. "9+"', () => {
		render(<IconButton icon={<svg />} aria-label="Notices" badge="9+" />);
		expect(screen.getByRole('button', { name: 'Notices, 9+' }).parentElement).toHaveTextContent('9+');
	});
});
