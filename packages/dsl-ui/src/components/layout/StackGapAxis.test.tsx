import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

// A wrapping row with wide columns and tight rows (gapX 12, gapY 5 in the machine app): one prop per axis, the values of `gap`.
describe('stack gapX and gapY', () => {
	it('gapX and gapY add the axis classes next to gap', () => {
		render(<HorizontalStack wrap gap="gap-2" gapX="gap-3" gapY="gap-1" data-testid="s"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('s')).toHaveClass('gap-2', 'gap-x-3', 'gap-y-1');
	});

	it('works on VerticalStack too', () => {
		render(<VerticalStack gapY="gap-0.5" data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s')).toHaveClass('gap-y-0.5');
		expect(screen.getByTestId('s').className).not.toContain('gap-x-');
	});

	it('adds nothing by default', () => {
		render(<VerticalStack data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s').className).not.toMatch(/gap-[xy]-/);
	});

	it('an unknown value is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<HorizontalStack gapX={'gap-99' as never} data-testid="s"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('s').className).not.toMatch(/gap-x-/);
		expect(warn.mock.calls.flat().join(' ')).toContain('gapX');
	});

	it('the grid branch takes the axes as well', () => {
		render(<HorizontalStack columns={[{ min: 4, max: 1, unit: 'fr' }]} gapX="gap-4" data-testid="s"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('s')).toHaveClass('gap-x-4');
	});
});
