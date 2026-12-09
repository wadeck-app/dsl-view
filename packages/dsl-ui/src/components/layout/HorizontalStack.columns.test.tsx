import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { HorizontalStack, type HorizontalStackColumn } from './HorizontalStack.js';

function spyWarn() {
	return vi.spyOn(console, 'warn').mockImplementation(() => undefined);
}

const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe('HorizontalStack columns', () => {
	it('lays the row out as a grid whose tracks are minmax of rem bounds, a flexible one then a fixed one', () => {
		const warn = spyWarn();
		const { container } = render(
			<HorizontalStack
				columns={[
					{ min: 12, max: 1, unit: 'fr' },
					{ min: 10, max: 10 },
				]}
			>
				<input />
				<button>Go</button>
			</HorizontalStack>
		);
		expect(root(container)).toHaveClass('grid');
		expect(root(container)).not.toHaveClass('flex');
		expect(root(container).style.gridTemplateColumns).toBe('minmax(12rem, 1fr) minmax(10rem, 10rem)');
		expect(warn).not.toHaveBeenCalled();
	});

	it('keeps gap, align, justify and fill on the grid, and does not wrap children', () => {
		const { container } = render(
			<HorizontalStack gap="gap-2" align="items-end" justify="justify-between" columns={[{ min: 5, max: 1, unit: 'fr' }]}>
				<span>a</span>
			</HorizontalStack>
		);
		expect(root(container)).toHaveClass('grid', 'gap-2', 'items-end', 'justify-between');
		expect(root(container).children[0]!.tagName).toBe('SPAN');
	});

	it('accepts a fractional fr weight and a fractional rem bound', () => {
		const { container } = render(
			<HorizontalStack columns={[{ min: 0, max: 2.5, unit: 'fr' }, { min: 7.5, max: 9 }]}>
				<span>a</span>
			</HorizontalStack>
		);
		expect(root(container).style.gridTemplateColumns).toBe('minmax(0rem, 2.5fr) minmax(7.5rem, 9rem)');
	});

	it('is unchanged without columns: the existing flex row, no style', () => {
		const { container } = render(<HorizontalStack>x</HorizontalStack>);
		expect(root(container).className).toBe('flex gap-3 items-center');
		expect(root(container).getAttribute('style')).toBeNull();
	});

	it.each<[string, unknown]>([
		['an empty list', []],
		['a value that is not a list', 'minmax(1rem, 1fr)'],
		['an entry that is not an object', ['12rem']],
		['a missing max', [{ min: 12 }]],
		['a negative min', [{ min: -1, max: 4 }]],
		['a NaN bound', [{ min: Number.NaN, max: 4 }]],
		['a string bound', [{ min: '12', max: 4 }]],
		['an unknown unit', [{ min: 1, max: 2, unit: 'px' }]],
		['a rem max below the min', [{ min: 12, max: 4 }]],
		['an fr weight of zero', [{ min: 1, max: 0, unit: 'fr' }]],
		['a bound that would inject css', [{ min: 1, max: 2, unit: 'rem);color:red;(' }]],
	])('reports %s once and falls back to the flex row', (_name, columns) => {
		const warn = spyWarn();
		const { container, rerender } = render(
			<HorizontalStack columns={columns as HorizontalStackColumn[]}>
				<span>a</span>
			</HorizontalStack>
		);
		rerender(
			<HorizontalStack columns={columns as HorizontalStackColumn[]}>
				<span>a</span>
			</HorizontalStack>
		);
		expect(root(container).className).toBe('flex gap-3 items-center');
		expect(root(container).getAttribute('style')).toBeNull();
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]![0])).toMatch(/\[HorizontalStack\] columns/);
	});

	it('does not report null or undefined columns (no value)', () => {
		const warn = spyWarn();
		render(
			<>
				<HorizontalStack columns={undefined}>a</HorizontalStack>
				<HorizontalStack columns={null as never}>b</HorizontalStack>
			</>
		);
		expect(warn).not.toHaveBeenCalled();
	});

	it('ignores itemSizes in a grid and says so once, the children are not wrapped', () => {
		const warn = spyWarn();
		const { container } = render(
			<HorizontalStack columns={[{ min: 1, max: 1, unit: 'fr' }]} itemSizes={['fixed']}>
				<span>a</span>
			</HorizontalStack>
		);
		expect(root(container).children[0]!.tagName).toBe('SPAN');
		expect(warn).toHaveBeenCalledTimes(1);
		expect(String(warn.mock.calls[0]![0])).toMatch(/itemSizes/);
	});
});

describe('HorizontalStack data attributes', () => {
	it('forwards data-testid and any data-* to the root element, in a row and in a grid', () => {
		const { container, rerender } = render(
			<HorizontalStack {...{ 'data-testid': 'row', 'data-kind': 'secret' }}>
				<span>a</span>
			</HorizontalStack>
		);
		expect(root(container)).toHaveAttribute('data-testid', 'row');
		expect(root(container)).toHaveAttribute('data-kind', 'secret');

		rerender(
			<HorizontalStack columns={[{ min: 1, max: 1, unit: 'fr' }]} data-testid="grid">
				<span>a</span>
			</HorizontalStack>
		);
		expect(root(container)).toHaveAttribute('data-testid', 'grid');
	});

	it('forwards them when itemSizes wraps the children, and does not forward anything that is not data-*', () => {
		const { container } = render(
			<HorizontalStack itemSizes={['flex']} data-testid="sized" {...{ title: 'nope', onClick: () => undefined }}>
				<span>a</span>
			</HorizontalStack>
		);
		expect(root(container)).toHaveAttribute('data-testid', 'sized');
		// `id` is a real prop of the stack now, so another key stands for "not data-*".
		expect(root(container)).not.toHaveAttribute('title');
	});

	it('leaves the root without data attributes when none is given', () => {
		const { container } = render(<HorizontalStack>x</HorizontalStack>);
		expect(root(container).getAttributeNames()).toEqual(['class']);
	});
});
