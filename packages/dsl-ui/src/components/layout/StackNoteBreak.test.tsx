import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

describe('stack role note', () => {
	it.each([VerticalStack, HorizontalStack])('writes role note without a report', Stack => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<Stack role="note" data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s')).toHaveAttribute('role', 'note');
		expect(error).not.toHaveBeenCalled();
		expect(warn).not.toHaveBeenCalled();
	});
});

// A long command or path with no space must wrap inside the stack instead of pushing it wider (overflow-wrap:anywhere, the one that fixed long commands at 1024 px).
describe('stack breakWords', () => {
	it.each([VerticalStack, HorizontalStack])('adds the wrapping classes', Stack => {
		render(<Stack breakWords data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s')).toHaveClass('min-w-0', '[overflow-wrap:anywhere]');
	});

	it.each([VerticalStack, HorizontalStack])('adds nothing by default', Stack => {
		render(<Stack data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s').className).not.toContain('overflow-wrap');
	});
});
