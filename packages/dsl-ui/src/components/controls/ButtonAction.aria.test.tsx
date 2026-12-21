import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonAction } from './ButtonAction.js';

describe('ButtonAction aria-expanded and aria-controls', () => {
	it('writes true, false and a text id', () => {
		const { rerender } = render(<ButtonAction label="Go" ariaExpanded ariaControls="panel-1" />);
		const button = screen.getByRole('button', { name: 'Go' });
		expect(button).toHaveAttribute('aria-expanded', 'true');
		expect(button).toHaveAttribute('aria-controls', 'panel-1');
		rerender(<ButtonAction label="Go" ariaExpanded={false} />);
		expect(screen.getByRole('button', { name: 'Go' })).toHaveAttribute('aria-expanded', 'false');
	});

	it('reports an ariaExpanded that is not a boolean and an ariaControls that is not a text, and writes neither', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ButtonAction label="Go" ariaExpanded={'yes' as never} ariaControls={5 as never} />);
		const button = screen.getByRole('button', { name: 'Go' });
		expect(button).not.toHaveAttribute('aria-expanded');
		expect(button).not.toHaveAttribute('aria-controls');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[ButtonAction] ariaExpanded expects true or false (received string): aria-expanded is not written.'));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[ButtonAction] ariaControls expects a text but received number: it is ignored.'));
	});
});
