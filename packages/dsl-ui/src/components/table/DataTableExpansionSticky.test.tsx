// An expansion under a row of a table that scrolls sideways stays at the left edge of the visible box, as wide as that
// box, so the details are readable without scrolling right. jsdom has no layout and no `position: sticky`: the geometry
// is mocked on the scroll box, and these tests pin what the component asks of the browser (the measured width, the
// sticky wrapper, the untouched cell), not the pixels. The real behaviour is checked in the story.
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ColumnHelpers, DataTable } from './DataTable.js';

type Row = { id: string; name: string };
const rows: Row[] = [{ id: '1', name: 'Alice' }];
const cols = [ColumnHelpers.text<Row>('name', 'Name')];
const expansion = { $type: 'Detail' };
const renderNode = (_node: Record<string, unknown>, ctx: Record<string, unknown>) => <span data-testid="panel">{(ctx['row'] as Row).name}</span>;

afterEach(() => {
	vi.restoreAllMocks();
});

/** Every element reports a content of `scrollWidth` in a box of `clientWidth`. */
function geometry(scrollWidth: number, clientWidth: number): void {
	vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(scrollWidth);
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(clientWidth);
}

function open(props: Record<string, unknown> = {}) {
	const view = render(<DataTable rows={rows} columns={cols} expansion={expansion} renderNode={renderNode} {...props} />);
	fireEvent.click(screen.getByRole('button', { name: 'Expand row' }));
	const panel = screen.getByTestId('panel');
	const cell = panel.closest('td') as HTMLTableCellElement;
	// the content's own wrapper: the direct child of the cell
	const wrapper = panel.closest('td > *') as HTMLElement;
	return { ...view, panel, cell, wrapper, box: view.container.querySelector('table')!.parentElement as HTMLElement };
}

describe('DataTable expansion in a table that scrolls sideways', () => {
	it('is as wide as the visible box, minus the cell padding, and sticks to its start edge', () => {
		geometry(900, 300);
		const { wrapper } = open();
		expect(wrapper.style.width).toBe('calc(300px - 1.5rem)');
		expect(wrapper).toHaveClass('sticky');
		expect(wrapper).toHaveClass('start-3');
	});

	it('follows the visible width when the box is resized', () => {
		geometry(900, 300);
		const { wrapper, box } = open();
		geometry(900, 500);
		act(() => {
			fireEvent.scroll(box);
		});
		expect(wrapper.style.width).toBe('calc(500px - 1.5rem)');
	});

	it('keeps the content element (no remount) when the table starts or stops scrolling', () => {
		geometry(300, 300);
		const { panel, box } = open();
		geometry(900, 300);
		act(() => {
			fireEvent.scroll(box);
		});
		expect(screen.getByTestId('panel')).toBe(panel);
		expect(panel.isConnected).toBe(true);
	});

	it('does not touch the semantics: same cell, same id, same colSpan, panel still the aria-controls target', () => {
		geometry(300, 300);
		const before = open();
		expect(before.cell.id).toBe(screen.getByRole('button', { name: 'Collapse row' }).getAttribute('aria-controls'));
		expect(before.cell.colSpan).toBe(2);
		expect(before.cell.tagName).toBe('TD');
		expect(before.cell.closest('tr')!.querySelectorAll('td')).toHaveLength(1);
		before.unmount();

		geometry(900, 300);
		const after = open();
		expect(after.cell.id).toBe(screen.getByRole('button', { name: 'Collapse row' }).getAttribute('aria-controls'));
		expect(after.cell.colSpan).toBe(2);
		expect(after.cell.closest('tr')!.querySelectorAll('td')).toHaveLength(1);
		expect(after.cell.getAttribute('role')).toBeNull();
	});
});

describe('DataTable expansion in a table that fits', () => {
	it('sets no width and no inline style at all', () => {
		geometry(300, 300);
		const { wrapper } = open();
		expect(wrapper.getAttribute('style')).toBeNull();
	});

	it('ignores a sub-pixel rounding difference', () => {
		geometry(301, 300);
		const { wrapper } = open();
		expect(wrapper.getAttribute('style')).toBeNull();
	});
});
