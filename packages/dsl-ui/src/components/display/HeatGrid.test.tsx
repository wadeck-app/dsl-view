import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HeatGrid, heatShade, type HeatGridData, type HeatGridHeader } from './HeatGrid.js';

describe('heatShade', () => {
    it('has no shade for a value that is zero, negative or not finite', () => {
        expect(heatShade(0, 10)).toBeUndefined();
        expect(heatShade(-3, 10)).toBeUndefined();
        expect(heatShade(Number.NaN, 10)).toBeUndefined();
        expect(heatShade(Number.POSITIVE_INFINITY, 10)).toBeUndefined();
    });
    it('has no shade when max is zero, negative or not finite', () => {
        expect(heatShade(5, 0)).toBeUndefined();
        expect(heatShade(5, -1)).toBeUndefined();
        expect(heatShade(5, Number.NaN)).toBeUndefined();
    });
    it('runs from minShade at a tiny value to 100 at max, and clamps above max', () => {
        expect(heatShade(10, 10)).toBe('color-mix(in srgb, var(--color-primary-solid) 100%, transparent)');
        expect(heatShade(0.0001, 10)).toContain(' 15%');
        expect(heatShade(5, 10)).toContain(' 58%');
        expect(heatShade(50, 10)).toContain(' 100%');
        expect(heatShade(5, 10, 'primary', 0)).toContain(' 50%');
    });
    it('clamps minShade into 0..100', () => {
        expect(heatShade(1, 10, 'primary', 500)).toContain(' 100%');
        expect(heatShade(1, 10, 'primary', -5)).toContain(' 10%');
    });
    it('picks the hue', () => {
        expect(heatShade(1, 1, 'warning')).toContain('var(--color-warning)');
        expect(heatShade(1, 1, 'success')).toContain('var(--color-success)');
        expect(heatShade(1, 1, 'danger')).toContain('var(--color-danger)');
        expect(heatShade(1, 1, undefined)).toContain('var(--color-primary-solid)');
    });
});

const data: HeatGridData = [
    { row: 'Red', column: 'North', value: 8, text: '8.0', note: 'total 16', title: 'Red/North' },
    { row: 'Red', column: 'South', value: 0 },
    { row: 'Blue', column: 'South', value: 4, hue: 'warning' },
];
const columns: HeatGridHeader[] = [{ key: 'North', note: '(3)' }, { key: 'South', muted: true, title: 'Closed' }];
const rows: HeatGridHeader[] = [{ key: 'Red', note: '(5)' }, { key: 'Blue' }];

describe('HeatGrid states', () => {
    it('shows a skeleton while the data is undefined', () => {
        const { container } = render(<HeatGrid data={undefined} />);
        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(container.querySelector('table')).toBeNull();
    });
    it('shows the empty message for an empty array, and when no record has a row and a column', () => {
        const a = render(<HeatGrid data={[]} emptyMessage="Empty" />);
        expect(screen.getByText('Empty')).toBeInTheDocument();
        expect(a.container.querySelector('table')).toBeNull();
        a.unmount();
        render(<HeatGrid data={[{ row: 'A', value: 1 }, { column: 'B', value: 1 }, { row: null, column: 'B', value: 1 }]} />);
        expect(screen.getByText('No data')).toBeInTheDocument();
        expect(screen.queryByRole('status')).toBeNull();
    });
});

describe('HeatGrid', () => {
    it('derives rows and columns from the records in order of first appearance', () => {
        render(<HeatGrid data={data} cornerLabel="Group" ariaLabel="Counts" />);
        expect(screen.getByRole('table', { name: 'Counts' })).toBeInTheDocument();
        expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toStrictEqual(['Group', 'North', 'South']);
        expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toStrictEqual(['Red', 'Blue']);
    });

    it('uses the default accessible name', () => {
        render(<HeatGrid data={data} />);
        expect(screen.getByRole('table', { name: 'Values by row and column' })).toBeInTheDocument();
    });

    it('takes the order, label, note and title of the headers from columns and rows', () => {
        render(<HeatGrid data={data} rows={[{ key: 'Blue', label: 'Bleu' }, { key: 'Red', note: '(5)' }]} columns={[{ key: 'South', label: 'Sud', title: 'Closed' }, { key: 'North' }]} />);
        expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toStrictEqual(['', 'Sud', 'North']);
        expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toStrictEqual(['Bleu', 'Red(5)']);
        expect(screen.getByRole('columnheader', { name: 'Sud' })).toHaveAttribute('title', 'Closed');
    });

    it('draws the columns and rows it is told even when no record mentions them', () => {
        render(<HeatGrid data={data} columns={[{ key: 'North' }, { key: 'Far' }]} rows={[{ key: 'Red' }, { key: 'Ghost' }]} />);
        expect(screen.getAllByRole('cell')).toHaveLength(4);
        expect(screen.getAllByRole('cell').map((c) => c.textContent)).toStrictEqual(['8.0total 16', '', '', '']);
    });

    it('does not draw a record whose row or column is not in the given headers', () => {
        render(<HeatGrid data={data} columns={[{ key: 'North' }]} rows={[{ key: 'Red' }]} />);
        expect(screen.getAllByRole('cell')).toHaveLength(1);
    });

    it('reads the fields named by rowKey, columnKey and valueKey', () => {
        render(<HeatGrid data={[{ line: 'T', day: 'Mon', n: 3 }]} rowKey="line" columnKey="day" valueKey="n" />);
        expect(screen.getByRole('rowheader')).toHaveTextContent('T');
        expect(screen.getByRole('cell')).toHaveTextContent('3');
    });

    it('writes the text of a cell, defaults it to the value, and writes its note', () => {
        render(<HeatGrid data={data} columns={columns} rows={rows} />);
        const cells = screen.getAllByRole('cell');
        expect(cells.map((c) => c.textContent)).toStrictEqual(['8.0total 16', '0', '', '4']);
    });

    it('shades a cell by value against the largest one, with the hue of the cell', () => {
        render(<HeatGrid data={data} columns={columns} rows={rows} />);
        const cells = screen.getAllByRole('cell');
        expect(cells[0]!.getAttribute('style')).toContain('var(--color-primary-solid) 100%');
        expect(cells[3]!.getAttribute('style')).toContain('var(--color-warning) 58%');
        expect(cells[1]).toHaveAttribute('data-shaded', 'false');
        expect(cells[2]).toHaveAttribute('data-shaded', 'false');
    });

    it('falls back to the primary hue for an unknown hue', () => {
        render(<HeatGrid data={[{ row: 'A', column: 'B', value: 1, hue: 'pink' }]} />);
        expect(screen.getByRole('cell').getAttribute('style')).toContain('var(--color-primary-solid)');
    });

    it('uses the max prop, and minShade', () => {
        render(<HeatGrid data={data} max={16} minShade={0} />);
        expect(screen.getAllByRole('cell')[0]!.getAttribute('style')).toContain(' 50%');
    });

    it('does not shade anything when every value is 0', () => {
        render(<HeatGrid data={[{ row: 'Z', column: 'A', value: 0 }, { row: 'Z', column: 'B', value: 0 }]} />);
        screen.getAllByRole('cell').forEach((c) => expect(c).toHaveAttribute('data-shaded', 'false'));
    });

    it('lets a later record replace an earlier one for the same row and column', () => {
        render(<HeatGrid data={[{ row: 'A', column: 'B', value: 1 }, { row: 'A', column: 'B', value: 2 }]} />);
        expect(screen.getAllByRole('cell')).toHaveLength(1);
        expect(screen.getByRole('cell')).toHaveTextContent('2');
    });

    it('exposes the titles of cells and rows', () => {
        render(<HeatGrid data={data} rows={[{ key: 'Red', title: 'Row tip' }, { key: 'Blue' }]} />);
        expect(screen.getAllByRole('cell')[0]).toHaveAttribute('title', 'Red/North');
        expect(screen.getByRole('rowheader', { name: 'Red' })).toHaveAttribute('title', 'Row tip');
        expect(within(screen.getAllByRole('row')[1]!).getAllByRole('cell')).toHaveLength(2);
    });

    it('marks a muted column or row on its header and on its unshaded cells only', () => {
        render(<HeatGrid data={data} columns={columns} rows={[{ key: 'Red' }, { key: 'Blue', muted: true }]} />);
        expect(screen.getByRole('columnheader', { name: 'South' })).toHaveClass('bg-muted-bg');
        expect(screen.getByRole('columnheader', { name: /North/ })).not.toHaveClass('bg-muted-bg');
        expect(screen.getByRole('rowheader', { name: 'Blue' })).toHaveClass('bg-muted-bg');
        const cells = screen.getAllByRole('cell');
        expect(cells[1]).toHaveClass('bg-muted-bg');
        expect(cells[2]).toHaveClass('bg-muted-bg');
        expect(cells[3]).not.toHaveClass('bg-muted-bg');
        expect(cells[0]).not.toHaveClass('bg-muted-bg');
    });

    it('survives non-finite values', () => {
        const { container } = render(<HeatGrid data={[{ row: 'X', column: 'A', value: Number.NaN }, { row: 'X', column: 'B', value: Number.POSITIVE_INFINITY, text: 'inf' }]} />);
        expect(container.innerHTML).not.toContain('NaN%');
        screen.getAllByRole('cell').forEach((c) => expect(c).toHaveAttribute('data-shaded', 'false'));
    });
});
