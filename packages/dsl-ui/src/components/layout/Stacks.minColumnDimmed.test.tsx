import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('HorizontalStack minColumn', () => {
	it('lays the children out as many equal columns as fit, none narrower than minColumn rem', () => {
		render(<HorizontalStack minColumn={20} data-testid="grid"><span>a</span><span>b</span></HorizontalStack>);
		const grid = screen.getByTestId('grid');
		expect(grid).toHaveClass('grid');
		expect(grid.style.gridTemplateColumns).toBe('repeat(auto-fill, minmax(20rem, 1fr))');
	});

	it('keeps the gap of the stack', () => {
		render(<HorizontalStack minColumn={12} gap="gap-4" data-testid="grid"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('grid')).toHaveClass('gap-4');
	});

	it.each([0, -3, Number.NaN, '20' as never])('reports %s and uses the usual flex row', (value) => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<HorizontalStack minColumn={value} data-testid="grid"><span>a</span></HorizontalStack>);
		expect([...error.mock.calls, ...warn.mock.calls].flat().join(' ')).toContain('minColumn');
		expect(screen.getByTestId('grid')).toHaveClass('flex');
	});

	it('reports columns together with minColumn and keeps columns', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<HorizontalStack minColumn={12} columns={[{ min: 5, max: 1, unit: 'fr' }]} data-testid="grid"><span>a</span></HorizontalStack>);
		expect([...error.mock.calls, ...warn.mock.calls].flat().join(' ')).toContain('minColumn');
		expect(screen.getByTestId('grid').style.gridTemplateColumns).toBe('minmax(5rem, 1fr)');
	});
});

describe('dimmed on the stacks', () => {
	it('HorizontalStack fades the whole row and says so in data-dimmed', () => {
		render(<HorizontalStack dimmed data-testid="row"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('row')).toHaveClass('opacity-60');
		expect(screen.getByTestId('row')).toHaveAttribute('data-dimmed', 'true');
	});

	it('VerticalStack fades the whole column and says so in data-dimmed', () => {
		render(<VerticalStack dimmed data-testid="col"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('col')).toHaveClass('opacity-60');
		expect(screen.getByTestId('col')).toHaveAttribute('data-dimmed', 'true');
	});

	it('is off by default, with no attribute', () => {
		render(<HorizontalStack data-testid="row"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('row')).not.toHaveClass('opacity-60');
		expect(screen.getByTestId('row')).not.toHaveAttribute('data-dimmed');
	});

	it('works on an inline row (as span)', () => {
		render(<HorizontalStack as="span" dimmed data-testid="row"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('row')).toHaveClass('inline-flex', 'opacity-60');
	});
});
