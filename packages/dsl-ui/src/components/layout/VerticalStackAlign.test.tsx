import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { VerticalStack } from './stacks/VerticalStack.js';

// Across the stack (the horizontal axis of a column): children stretch by default; a label next to a value, or a chip under a title, must stay
// as wide as its content (machine-owner's LabelledStack needed `align start`). Same names as HorizontalStack.align.
afterEach(() => {
	vi.restoreAllMocks();
});

const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe('VerticalStack align', () => {
	it('adds no alignment class when it is not set (children stretch, as before)', () => {
		const { container } = render(<VerticalStack>x</VerticalStack>);
		expect(root(container).className).not.toMatch(/items-/);
	});

	it.each(['items-start', 'items-center', 'items-end', 'items-stretch'] as const)('%s is applied', align => {
		const { container } = render(<VerticalStack align={align}>x</VerticalStack>);
		expect(root(container)).toHaveClass('flex', 'flex-col', align);
	});

	it('an unknown value is reported and not written', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<VerticalStack align={'items-nowhere' as never}>x</VerticalStack>);
		expect(root(container).className).not.toMatch(/items-/);
		expect(warn).toHaveBeenCalled();
	});
});
