import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ToggleButton } from './ToggleButton.js';

/*
 * A button that is on or off (a log filter, a mode). TabButton was used for that and drew the selected one as a flat label: the button look has to
 * survive both states, and the state has to be readable without colour (aria-pressed, and a filled button against an outline one).
 */

describe('ToggleButton', () => {
	it('is a button that says whether it is pressed', () => {
		const { rerender } = render(<ToggleButton label="Errors" checked={false} onChange={() => {}} />);
		expect(screen.getByRole('button', { name: 'Errors' })).toHaveAttribute('aria-pressed', 'false');
		rerender(<ToggleButton label="Errors" checked onChange={() => {}} />);
		expect(screen.getByRole('button', { name: 'Errors' })).toHaveAttribute('aria-pressed', 'true');
	});

	it('asks for the opposite state on click', () => {
		const onChange = vi.fn();
		const { rerender } = render(<ToggleButton label="Errors" checked={false} onChange={onChange} />);
		fireEvent.click(screen.getByRole('button'));
		expect(onChange).toHaveBeenLastCalledWith(true);
		rerender(<ToggleButton label="Errors" checked onChange={onChange} />);
		fireEvent.click(screen.getByRole('button'));
		expect(onChange).toHaveBeenLastCalledWith(false);
	});

	it('keeps the button look in both states: filled when pressed, outlined when not (never a flat label)', () => {
		const { rerender } = render(<ToggleButton label="Errors" checked onChange={() => {}} />);
		const on = screen.getByRole('button').getAttribute('data-dsl-button');
		rerender(<ToggleButton label="Errors" checked={false} onChange={() => {}} />);
		const off = screen.getByRole('button').getAttribute('data-dsl-button');
		expect(on).toBe('primary');
		expect(off).toBe('secondary');
		expect(screen.getByRole('button').className).toContain('border');
	});

	it('does not call back when disabled, and shows the reason', () => {
		const onChange = vi.fn();
		render(<ToggleButton label="Errors" checked={false} onChange={onChange} disabled disabledReason="Nothing to filter" />);
		expect(screen.getByRole('button')).toBeDisabled();
		fireEvent.click(screen.getByRole('button'));
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByRole('tooltip')).toHaveTextContent('Nothing to filter');
	});
});
