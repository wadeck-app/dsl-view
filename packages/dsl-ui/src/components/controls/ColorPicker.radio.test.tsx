import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ColorPicker } from './ColorPicker.js';

const OPTIONS = [
	{ value: 'a', label: 'Alpha', color: '#112233' },
	{ value: 'b', label: 'Beta', color: 'rgb(1, 2, 3)' },
	{ value: 'none', label: 'No colour', none: true },
];

describe('ColorPicker radio', () => {
	it('is a radiogroup of radios with one tab stop (the checked one)', () => {
		render(<ColorPicker label="Colour" options={OPTIONS} value="b" onChange={() => undefined} radio />);
		expect(screen.getByRole('radiogroup', { name: 'Colour' })).toBeInTheDocument();
		expect(screen.getByRole('radio', { name: 'Beta' })).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByRole('radio', { name: 'Beta' })).toHaveAttribute('tabindex', '0');
		expect(screen.getByRole('radio', { name: 'Alpha' })).toHaveAttribute('tabindex', '-1');
	});

	it('arrow keys pick the next and previous option and wrap', () => {
		const onChange = vi.fn();
		render(<ColorPicker label="Colour" options={OPTIONS} value="none" onChange={onChange} radio />);
		fireEvent.keyDown(screen.getByRole('radio', { name: 'No colour' }), { key: 'ArrowRight' });
		expect(onChange).toHaveBeenLastCalledWith('a');
		fireEvent.keyDown(screen.getByRole('radio', { name: 'No colour' }), { key: 'ArrowLeft' });
		expect(onChange).toHaveBeenLastCalledWith('b');
	});

	it('draws the colour the option gives, and marks each swatch with data-swatch', () => {
		render(<ColorPicker label="Colour" options={OPTIONS} value="a" onChange={() => undefined} radio />);
		const alpha = screen.getByRole('radio', { name: 'Alpha' });
		expect(alpha).toHaveAttribute('data-swatch', 'a');
		expect(alpha.querySelector('[style]')?.getAttribute('style')).toContain('rgb(17, 34, 51)');
	});

	it('a "none" option draws no colour dot, only a mark', () => {
		render(<ColorPicker label="Colour" options={OPTIONS} value="a" onChange={() => undefined} radio />);
		const none = screen.getByRole('radio', { name: 'No colour' });
		expect(none.querySelector('[style]')).toBeNull();
		expect(none.querySelector('svg')).not.toBeNull();
	});

	it('a var() colour with a colour fallback is a plain colour', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ColorPicker label="Colour" options={[{ value: 'x', label: 'X', color: 'var(--color-primary, #2563eb)' }]} value="x" onChange={() => undefined} radio />);
		expect(warn).not.toHaveBeenCalled();
		expect(screen.getByRole('radio', { name: 'X' }).querySelector('[style]')?.getAttribute('style')).toContain('var(--color-primary, #2563eb)');
		warn.mockRestore();
	});

	it('without radio the picker keeps its pressed buttons', () => {
		render(<ColorPicker label="Colour" options={[{ value: 'blue', label: 'Blue' }]} value="blue" onChange={() => undefined} />);
		expect(screen.getByRole('button', { name: 'Blue' })).toHaveAttribute('aria-pressed', 'true');
		expect(screen.queryByRole('radiogroup')).toBeNull();
	});

	it('an option colour that is not a plain CSS colour is reported and the swatch stays grey', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ColorPicker label="Colour" options={[{ value: 'x', label: 'X', color: 'url(javascript:1)' }]} value="x" onChange={() => undefined} radio />);
		expect(warn.mock.calls.flat().join(' ')).toContain('color');
		expect(screen.getByRole('radio', { name: 'X' }).querySelector('[style]')).toBeNull();
		warn.mockRestore();
	});
});
