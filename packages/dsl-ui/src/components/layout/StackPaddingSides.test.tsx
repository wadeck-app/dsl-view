import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe.each([
	['VerticalStack', VerticalStack],
	['HorizontalStack', HorizontalStack],
] as const)('%s paddingTop and paddingBottom', (_name, Stack) => {
	it('pad one side each', () => {
		render(<Stack paddingTop="lg" paddingBottom="sm" data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s')).toHaveClass('pt-4', 'pb-2');
		expect(screen.getByTestId('s').className).not.toMatch(/\bpy-/);
	});

	it('a side wins over paddingY for that side only', () => {
		render(<Stack paddingY="sm" paddingTop="lg" data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s')).toHaveClass('pt-4', 'pb-2');
		expect(screen.getByTestId('s').className).not.toMatch(/\bpy-/);
	});

	it('a side wins over padding for that side, the other sides keep padding', () => {
		render(<Stack padding="md" paddingBottom="sm" data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s')).toHaveClass('px-3', 'pt-3', 'pb-2');
		expect(screen.getByTestId('s').className).not.toMatch(/\bp-3\b|\bpy-/);
	});

	it('keeps paddingX alongside a side', () => {
		render(<Stack paddingX="lg" paddingTop="sm" data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s')).toHaveClass('px-4', 'pt-2');
	});

	it('an unknown step is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Stack paddingTop={'huge' as never} data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s').className).not.toMatch(/\bp[xytb]?-\d/);
		expect(warn.mock.calls.flat().join(' ')).toContain('paddingTop');
	});
});
