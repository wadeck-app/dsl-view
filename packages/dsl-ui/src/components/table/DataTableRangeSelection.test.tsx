// Gmail-style selection: shift-click extends from the anchor over the VISIBLE order, ctrl/cmd-click toggles one row, the header checkbox and
// ranges reach only the selectable rows (`selectableCondition`).
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ColumnHelpers, DataTable } from './DataTable.js';

type Row = Record<string, unknown>;
const rows: Row[] = [
	{ id: '1', name: 'a', ok: true },
	{ id: '2', name: 'b', ok: true },
	{ id: '3', name: 'c', ok: false },
	{ id: '4', name: 'd', ok: true },
	{ id: '5', name: 'e', ok: true },
];
const cols = [{ ...ColumnHelpers.text<Row>('name', 'Name'), sortable: true }];
const box = (id: string) => screen.getByRole('checkbox', { name: `Select row ${id}` });

// The reason is the text of the dsl-ui Tooltip that describes the cell wrapping the checkbox (null: no tooltip).
const reasonOf = (id: string): string | null => {
	const describedBy = box(id).closest('[aria-describedby]')?.getAttribute('aria-describedby');
	return describedBy ? (document.getElementById(describedBy)?.textContent ?? null) : null;
};
const header = () => screen.getByRole('checkbox', { name: 'Select all rows on this page' });
const checkedIds = () => rows.map(r => String(r.id)).filter(id => (box(id) as HTMLInputElement).getAttribute('aria-checked') === 'true' || (box(id) as HTMLInputElement).getAttribute('data-state') === 'checked');
const click = (id: string, modifiers: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean } = {}) => fireEvent.click(box(id), modifiers);

describe('DataTable shift / ctrl click on the row checkboxes', () => {
	it('a plain click toggles one row', () => {
		render(<DataTable rows={rows} columns={cols} selectable />);
		click('2');
		expect(checkedIds()).toEqual(['2']);
		click('2');
		expect(checkedIds()).toEqual([]);
	});

	it('shift-click selects every row between the last clicked row and this one, both ways', () => {
		render(<DataTable rows={rows} columns={cols} selectable />);
		click('2');
		click('4', { shiftKey: true });
		expect(checkedIds()).toEqual(['2', '3', '4']);
		click('1', { shiftKey: true });
		expect(checkedIds()).toEqual(['1', '2', '3', '4']);
	});

	it('shift-click on a row that ends unchecked clears the range', () => {
		render(<DataTable rows={rows} columns={cols} selectable />);
		click('1');
		click('5', { shiftKey: true });
		expect(checkedIds()).toHaveLength(5);
		click('4');
		click('2', { shiftKey: true });
		expect(checkedIds()).toEqual(['1', '5']);
	});

	it('shift-click without an anchor behaves as a plain click', () => {
		render(<DataTable rows={rows} columns={cols} selectable />);
		click('3', { shiftKey: true });
		expect(checkedIds()).toEqual(['3']);
	});

	it('ctrl and cmd click toggle that row alone and move the anchor', () => {
		render(<DataTable rows={rows} columns={cols} selectable />);
		click('1');
		click('3', { ctrlKey: true });
		expect(checkedIds()).toEqual(['1', '3']);
		click('5', { metaKey: true });
		expect(checkedIds()).toEqual(['1', '3', '5']);
		click('4', { shiftKey: true });
		expect(checkedIds()).toEqual(['1', '3', '4', '5']);
	});

	it('the range follows the visible order: sorted descending', () => {
		render(<DataTable rows={rows} columns={cols} selectable sortCol="name" sortDir="desc" />);
		// Visible order: 5, 4, 3, 2, 1.
		click('5');
		click('3', { shiftKey: true });
		expect(checkedIds()).toEqual(['3', '4', '5']);
	});
});

describe('DataTable selectableCondition', () => {
	it('the header checkbox selects only the selectable rows, and clears them', () => {
		render(<DataTable rows={rows} columns={cols} selectable selectableCondition="ok" />);
		fireEvent.click(header());
		expect(checkedIds()).toEqual(['1', '2', '4', '5']);
		expect(box('3')).toBeDisabled();
		fireEvent.click(header());
		expect(checkedIds()).toEqual([]);
	});

	it('a shift range skips the row that is not selectable', () => {
		render(<DataTable rows={rows} columns={cols} selectable selectableCondition="ok" />);
		click('2');
		click('4', { shiftKey: true });
		expect(checkedIds()).toEqual(['2', '4']);
	});

	it('the negated field form works and the reason is the tooltip of the disabled checkbox', () => {
		render(<DataTable rows={rows} columns={cols} selectable selectableCondition="!ok" notSelectableReason="Already handled" />);
		expect(box('1')).toBeDisabled();
		expect(box('3')).not.toBeDisabled();
		expect(reasonOf('1')).toBe('Already handled');
		expect(reasonOf('3')).toBeNull();
	});

	it('notSelectableReasonField gives each row its own tooltip; the table reason is the fallback, a blank field too', () => {
		const withWhy = [
			{ id: '1', name: 'a', ok: false, why: 'Expired' },
			{ id: '2', name: 'b', ok: false, why: 'Answered on another machine' },
			{ id: '3', name: 'c', ok: false, why: '  ' },
			{ id: '4', name: 'd', ok: false },
			{ id: '5', name: 'e', ok: true, why: 'ignored: the row is selectable' },
		];
		render(<DataTable rows={withWhy} columns={cols} selectable selectableCondition="ok" notSelectableReason="Not available" notSelectableReasonField="why" />);
		expect(reasonOf('1')).toBe('Expired');
		expect(reasonOf('2')).toBe('Answered on another machine');
		expect(reasonOf('3')).toBe('Not available');
		expect(reasonOf('4')).toBe('Not available');
		expect(reasonOf('5')).toBeNull();
	});

	it('notSelectableReasonField alone, without a table reason: a row without a text has no tooltip', () => {
		const withWhy = [{ id: '1', name: 'a', ok: false, why: 'Expired' }, { id: '2', name: 'b', ok: false }];
		render(<DataTable rows={withWhy} columns={cols} selectable selectableCondition="ok" notSelectableReasonField="why" />);
		expect(reasonOf('1')).toBe('Expired');
		expect(reasonOf('2')).toBeNull();
	});

	it('a row that stops being selectable leaves the selection', () => {
		const { rerender } = render(<DataTable rows={rows} columns={cols} selectable selectableCondition="ok" />);
		click('2');
		rerender(<DataTable rows={rows.map(r => (r.id === '2' ? { ...r, ok: false } : r))} columns={cols} selectable selectableCondition="ok" />);
		expect(checkedIds()).toEqual([]);
	});
});
