import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { HorizontalStack } from './HorizontalStack.js';

const stack = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement;

describe('HorizontalStack hiddenBelow', () => {
	// The stack stays in the tree whatever the width (a search box inside keeps its focus and state): only CSS hides it, with a max-* class so it cannot lose against a base `flex`.
	it.each([
		['sm', 'max-sm:hidden'],
		['md', 'max-md:hidden'],
		['lg', 'max-lg:hidden'],
	] as const)('"%s" hides the stack below that breakpoint with %s', (breakpoint, expected) => {
		const { container } = render(
			<HorizontalStack hiddenBelow={breakpoint}>
				<span>search</span>
			</HorizontalStack>,
		);
		expect(stack(container)).toHaveClass(expected);
		expect(stack(container)).toHaveTextContent('search');
	});

	it('unset: no hiding class', () => {
		const { container } = render(
			<HorizontalStack>
				<span>search</span>
			</HorizontalStack>,
		);
		expect(stack(container).className).not.toMatch(/hidden/);
	});

	it('works with columns (the grid layout)', () => {
		const { container } = render(
			<HorizontalStack hiddenBelow="md" columns={[{ min: 4, max: 1, unit: 'fr' }]}>
				<span>a</span>
			</HorizontalStack>,
		);
		expect(stack(container)).toHaveClass('max-md:hidden');
	});

	it('an unknown breakpoint is reported once and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(
			// @ts-expect-error a YAML value outside sm, md and lg
			<HorizontalStack hiddenBelow="xl">
				<span>a</span>
			</HorizontalStack>,
		);
		expect(stack(container).className).not.toMatch(/hidden/);
		expect(warn.mock.calls.flat().join(' ')).toMatch(/hiddenBelow/);
		warn.mockRestore();
	});
});
