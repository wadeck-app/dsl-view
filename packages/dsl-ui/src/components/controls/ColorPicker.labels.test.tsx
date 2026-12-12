import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';

import { ColorPicker } from './ColorPicker.js';

beforeEach(() => {
	resetReportedMessages();
});
afterEach(() => {
	vi.restoreAllMocks();
});

const OPTIONS = [
	{ value: 'a', label: 'Alpha', color: '#112233' },
	{ value: 'b', label: 'Beta', color: 'rgb(1, 2, 3)' },
	{ value: 'none', label: 'No colour', none: true },
];

describe('ColorPicker radio labels', () => {
	it('shows the option label as text in a bordered row, the accessible name stays the label', () => {
		render(<ColorPicker label="Colour" options={OPTIONS} value="a" onChange={() => undefined} radio labels />);
		const alpha = screen.getByRole('radio', { name: 'Alpha' });
		expect(alpha).toHaveTextContent('Alpha');
		expect(alpha).toHaveClass('border');
		expect(alpha).toHaveClass('w-full');
		expect(alpha.querySelector('[style]')?.getAttribute('style')).toContain('rgb(17, 34, 51)');
	});

	it('draws a check icon only on the selected row', () => {
		render(<ColorPicker label="Colour" options={OPTIONS} value="b" onChange={() => undefined} radio labels />);
		expect(screen.getByRole('radio', { name: 'Beta' }).querySelector('[data-label-check]')).not.toBeNull();
		expect(screen.getByRole('radio', { name: 'Alpha' }).querySelector('[data-label-check]')).toBeNull();
	});

	it('keeps the roving tabindex and the arrow keys', () => {
		const onChange = vi.fn();
		render(<ColorPicker label="Colour" options={OPTIONS} value="none" onChange={onChange} radio labels />);
		expect(screen.getByRole('radio', { name: 'No colour' })).toHaveAttribute('tabindex', '0');
		expect(screen.getByRole('radio', { name: 'Alpha' })).toHaveAttribute('tabindex', '-1');
		fireEvent.keyDown(screen.getByRole('radio', { name: 'No colour' }), { key: 'ArrowRight' });
		expect(onChange).toHaveBeenLastCalledWith('a');
	});

	it('without labels the swatch shows no text', () => {
		render(<ColorPicker label="Colour" options={OPTIONS} value="a" onChange={() => undefined} radio />);
		expect(screen.getByRole('radio', { name: 'Alpha' })).not.toHaveTextContent('Alpha');
	});

	it('labels without radio is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ColorPicker label="Colour" options={OPTIONS} value="a" onChange={() => undefined} labels />);
		expect(warn.mock.calls.map(call => String(call[0])).join('\n')).toMatch(/ColorPicker.*labels.*radio/);
		expect(screen.getByRole('button', { name: 'Alpha' })).not.toHaveTextContent('Alpha');
	});
});
