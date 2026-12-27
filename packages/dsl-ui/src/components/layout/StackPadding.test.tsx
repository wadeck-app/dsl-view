import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

describe('stack padding', () => {
	it('padding spaces all around', () => {
		render(<VerticalStack padding="md" data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s')).toHaveClass('p-3');
	});

	it('paddingX and paddingY set one axis each', () => {
		render(<HorizontalStack paddingX="lg" paddingY="sm" data-testid="s"><span>a</span></HorizontalStack>);
		expect(screen.getByTestId('s')).toHaveClass('px-4', 'py-2');
		expect(screen.getByTestId('s')).not.toHaveClass('p-2');
	});

	it('an axis wins over padding for that axis only', () => {
		render(<VerticalStack padding="sm" paddingX="lg" data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s')).toHaveClass('px-4', 'py-2');
	});

	it('has no padding by default and ignores an unknown step with a report', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { rerender } = render(<VerticalStack data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s').className).not.toMatch(/\bp[xy]?-\d/);
		rerender(<VerticalStack padding={'huge' as never} data-testid="s"><span>a</span></VerticalStack>);
		expect(screen.getByTestId('s').className).not.toMatch(/\bp[xy]?-\d/);
		expect(warn.mock.calls.flat().join(' ')).toContain('padding');
	});
});
