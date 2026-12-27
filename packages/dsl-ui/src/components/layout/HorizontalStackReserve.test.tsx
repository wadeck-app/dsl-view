import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HorizontalStack } from './stacks/HorizontalStack.js';

afterEach(() => vi.restoreAllMocks());

describe('HorizontalStack reserveControlHeight', () => {
	it('keeps the row at least as tall as a small control', () => {
		const row = render(<HorizontalStack reserveControlHeight>text</HorizontalStack>).container.firstElementChild as HTMLElement;
		// The only observable effect in jsdom is a minimum-height utility on the row (its value is a design constant, not asserted).
		expect(row.className).toMatch(/(^|\s)min-h-/);
	});

	it('is off by default', () => {
		const row = render(<HorizontalStack>text</HorizontalStack>).container.firstElementChild as HTMLElement;
		expect(row.className).not.toContain('min-h-');
	});

	it.each([
		['columns', { columns: [{ min: 8, max: 20 }, { min: 4, max: 6 }] }],
		['minColumn', { minColumn: 12 }],
	])('reports reserveControlHeight with %s: the grid branch ignores it', (_name, grid) => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const row = render(<HorizontalStack reserveControlHeight {...grid}>text</HorizontalStack>).container.firstElementChild as HTMLElement;
		expect(row).toHaveClass('grid');
		expect(row.className).not.toContain('min-h-');
		const texts = warn.mock.calls.flat().join(' ');
		expect(texts).toContain('[HorizontalStack] reserveControlHeight is ignored when columns or minColumn is set');
	});

	it('does not report reserveControlHeight on a grid when it is off', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<HorizontalStack columns={[{ min: 8, max: 20 }]}>text</HorizontalStack>);
		expect(warn).not.toHaveBeenCalled();
	});

	it('reports reserveControlHeight together with oneLine: the taller minimum lifts the one-line clip', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<HorizontalStack reserveControlHeight oneLine>text</HorizontalStack>);
		expect(warn.mock.calls.flat().join(' ')).toContain('[HorizontalStack] reserveControlHeight and oneLine fight');
	});

	it('does not report oneLine alone or reserveControlHeight alone', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<HorizontalStack oneLine>a</HorizontalStack>);
		render(<HorizontalStack reserveControlHeight>b</HorizontalStack>);
		expect(warn).not.toHaveBeenCalled();
	});

	it('reports a value that is not a boolean and ignores it', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const row = render(<HorizontalStack reserveControlHeight={'yes' as unknown as boolean}>text</HorizontalStack>).container.firstElementChild as HTMLElement;
		expect(row.className).not.toContain('min-h-');
		expect(warn.mock.calls.flat().join(' ')).toContain('[HorizontalStack] reserveControlHeight must be true or false');
	});
});
