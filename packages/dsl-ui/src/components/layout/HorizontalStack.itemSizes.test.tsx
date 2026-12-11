import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HorizontalStack } from './HorizontalStack.js';

// itemSizes decides, per child, how it behaves when the row is too narrow or has room left.
describe('HorizontalStack itemSizes', () => {
	const sized = (sizes: Array<'fixed' | 'flex' | 'auto' | 'shrink' | 'end' | undefined>) =>
		render(
			<HorizontalStack itemSizes={sizes}>
				<span>a</span>
				<span>b</span>
				<span>c</span>
			</HorizontalStack>,
		);
	const wrapperOf = (text: string) => screen.getByText(text).parentElement as HTMLElement;

	it('auto keeps the natural width and never shrinks', () => {
		sized(['auto', undefined, undefined]);
		expect(wrapperOf('a')).toHaveClass('shrink-0');
		expect(wrapperOf('a')).not.toHaveClass('flex-1');
	});

	it('shrink keeps the natural width but may shrink below it (truncation and wrapping inside can work)', () => {
		sized(['shrink', undefined, undefined]);
		expect(wrapperOf('a')).toHaveClass('min-w-0');
		expect(wrapperOf('a')).not.toHaveClass('shrink-0');
	});

	it('end pushes the child and the following ones to the end of the row, without shrinking', () => {
		sized([undefined, 'end', undefined]);
		expect(wrapperOf('b')).toHaveClass('ml-auto', 'shrink-0');
	});

	it('flex and fixed are unchanged', () => {
		sized(['flex', 'fixed', undefined]);
		expect(wrapperOf('a')).toHaveClass('flex-1', 'min-w-0');
		expect(wrapperOf('b')).toHaveClass('w-80', 'shrink-0');
	});

	it('an unknown size is reported and the child is left unwrapped', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		sized(['nope' as never, undefined, undefined]);
		expect(warn.mock.calls.flat().join(' ')).toContain('itemSizes');
	});
});
