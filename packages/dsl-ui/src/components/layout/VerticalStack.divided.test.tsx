import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { VerticalStack } from './VerticalStack.js';

describe('VerticalStack divided and indent', () => {
	it('divided draws a rule between the children, in the border token', () => {
		render(<VerticalStack divided data-testid="s"><span>a</span><span>b</span></VerticalStack>);
		expect(screen.getByTestId('s')).toHaveClass('divide-y', 'divide-border');
	});

	it('is not divided by default', () => {
		render(<VerticalStack data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s')).not.toHaveClass('divide-y');
	});

	it('indent moves the stack from the start by a step of the spacing scale', () => {
		render(<VerticalStack indent={4} data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s')).toHaveClass('ml-4');
	});

	it('has no indent by default and reports an unknown step without applying it', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { rerender } = render(<VerticalStack data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s').className).not.toMatch(/\bml-/);
		rerender(<VerticalStack indent={5 as never} data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s').className).not.toMatch(/\bml-/);
		expect(warn.mock.calls.flat().join(' ')).toContain('indent');
	});
});
