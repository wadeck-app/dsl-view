// The scroll cue: a shadow at the edge of a table that scrolls sideways, where more columns wait. jsdom has no layout,
// so the geometry is mocked on the scroll box; the real rendering is checked in the stories.
import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DataTable } from './DataTable.js';
import type { TableColumn } from './DataTable.js';

type Row = Record<string, unknown>;

const cols = [{ field: 'a', label: 'A' }, { field: 'b', label: 'B' }] as unknown as TableColumn<Row>[];
const rows: Row[] = [{ id: '1', a: 'x', b: 'y' }];

afterEach(() => {
	vi.restoreAllMocks();
});

/** Makes every element report a content of `scrollWidth` in a box of `clientWidth`. */
function geometry(scrollWidth: number, clientWidth: number): void {
	vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth);
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth);
}

const scrollBox = (container: HTMLElement): HTMLElement => container.querySelector('table')!.parentElement as HTMLElement;
const cue = (container: HTMLElement, side: 'left' | 'right'): HTMLElement | null => container.querySelector(`[data-scroll-cue="${side}"]`);

describe('DataTable scroll cue', () => {
	it('shows nothing when the table fits', () => {
		geometry(300, 300);
		const { container } = render(<DataTable rows={rows} columns={cols} />);
		expect(cue(container, 'left')).toBeNull();
		expect(cue(container, 'right')).toBeNull();
	});

	it('shows only the right edge at the start of a table that is wider than its box', () => {
		geometry(900, 300);
		const { container } = render(<DataTable rows={rows} columns={cols} />);
		expect(cue(container, 'left')).toBeNull();
		expect(cue(container, 'right')).not.toBeNull();
	});

	it('shows both edges in the middle, and only the left edge at the far end', () => {
		geometry(900, 300);
		const { container } = render(<DataTable rows={rows} columns={cols} />);
		const box = scrollBox(container);
		box.scrollLeft = 200;
		fireEvent.scroll(box);
		expect(cue(container, 'left')).not.toBeNull();
		expect(cue(container, 'right')).not.toBeNull();
		box.scrollLeft = 600;
		fireEvent.scroll(box);
		expect(cue(container, 'left')).not.toBeNull();
		expect(cue(container, 'right')).toBeNull();
	});

	it('ignores a sub-pixel rounding difference', () => {
		geometry(301, 300);
		const { container } = render(<DataTable rows={rows} columns={cols} />);
		expect(cue(container, 'right')).toBeNull();
	});

	it('is decorative: aria-hidden, never takes the pointer, adds nothing to the accessibility tree', () => {
		geometry(900, 300);
		const { container } = render(<DataTable rows={rows} columns={cols} />);
		const end = cue(container, 'right')!;
		expect(end).toHaveAttribute('aria-hidden', 'true');
		expect(end).toHaveClass('pointer-events-none');
		expect(end.textContent).toBe('');
	});

	it('uses theme tokens only: no raw palette class, no dark: variant', () => {
		geometry(900, 300);
		const { container } = render(<DataTable rows={rows} columns={cols} />);
		const classes = cue(container, 'right')!.className;
		expect(classes).not.toMatch(/\b(?:slate|gray|zinc|neutral|black|white)-?/);
		expect(classes).not.toContain('dark:');
	});

	it('also applies to a table that fills its tile (the rows scroll in their own box)', () => {
		geometry(900, 300);
		const { container } = render(<DataTable fill rows={rows} columns={cols} />);
		expect(cue(container, 'right')).not.toBeNull();
		// the cue is not inside the scroll box: it would scroll away with the content
		expect(scrollBox(container).contains(cue(container, 'right'))).toBe(false);
	});

	it('adds no tab stop and no region to a table that only scrolls sideways', () => {
		geometry(900, 300);
		const { container } = render(<DataTable rows={rows} columns={cols} />);
		expect(scrollBox(container)).not.toHaveAttribute('tabindex');
	});

	it('removes its listener on unmount', () => {
		geometry(900, 300);
		const { container, unmount } = render(<DataTable rows={rows} columns={cols} />);
		const box = scrollBox(container);
		const remove = vi.spyOn(box, 'removeEventListener');
		unmount();
		expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
	});

	it('re-measures when the rows change', () => {
		geometry(300, 300);
		const { container, rerender } = render(<DataTable rows={rows} columns={cols} />);
		expect(cue(container, 'right')).toBeNull();
		geometry(900, 300);
		act(() => {
			rerender(<DataTable rows={[...rows, { id: '2', a: 'z', b: 'w' }]} columns={cols} />);
		});
		expect(cue(container, 'right')).not.toBeNull();
	});
});

describe('DataTable minWidth', () => {
	const table = (container: HTMLElement) => container.querySelector('table') as HTMLElement;

	it('sets no min-width by default', () => {
		const { container } = render(<DataTable rows={rows} columns={cols} />);
		expect(table(container).style.minWidth).toBe('');
	});

	it('is a number of rem on the table', () => {
		const { container } = render(<DataTable rows={rows} columns={cols} minWidth={60} />);
		expect(table(container).style.minWidth).toBe('60rem');
	});

	it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY, '60' as unknown as number])('reports %s and sets no min-width', value => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<DataTable rows={rows} columns={cols} minWidth={value} />);
		expect(table(container).style.minWidth).toBe('');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('minWidth'));
	});
});
