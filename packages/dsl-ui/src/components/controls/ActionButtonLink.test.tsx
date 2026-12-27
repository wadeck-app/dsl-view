// `variant: link`: an action that reads as a link (the user asked for a clickable link, not a button that looks like something else).
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ActionButton } from './buttons/ActionButton.js';

describe('ActionButton variant link', () => {
	it('is drawn as a link (primary text, no padding, underline on hover) and still runs its action', () => {
		const onAction = vi.fn().mockResolvedValue(undefined);
		render(<ActionButton action="openExtensions" label="Open the extensions page" variant="link" onAction={onAction} />);
		const button = screen.getByRole('button', { name: 'Open the extensions page' });
		expect(button.className).toContain('text-primary');
		expect(button.className).toContain('hover:underline');
		fireEvent.click(button);
		expect(onAction).toHaveBeenCalledWith('openExtensions', {}, undefined);
	});

	it('underline always draws the underline at rest', () => {
		render(<ActionButton action="a" label="Go" variant="link" underline="always" onAction={vi.fn().mockResolvedValue(undefined)} />);
		expect(screen.getByRole('button', { name: 'Go' }).className).toContain('underline');
		expect(screen.getByRole('button', { name: 'Go' }).className).not.toContain('hover:underline');
	});
});
