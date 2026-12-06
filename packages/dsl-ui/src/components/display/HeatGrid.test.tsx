import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HeatGrid, heatShade, type HeatGridColumn, type HeatGridRow } from './HeatGrid.js';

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

const columns: HeatGridColumn[] = [
    { id: 'c1', label: 'North', note: '(3)' },
    { id: 'c2', label: 'South', muted: true, title: 'Closed' },
];
const rows: HeatGridRow[] = [
    { id: 'r1', label: 'Red', note: '(5)', cells: [{ value: 8, text: '8.0', note: 'total 16', title: 'Red/North' }, { value: 0 }] },
    { id: 'r2', label: 'Blue', cells: [null, { value: 4, hue: 'warning' }] },
];

describe('HeatGrid', () => {
    it('shows the empty text with no row or no column', () => {
        const a = render(<HeatGrid columns={columns} rows={[]} emptyText="Empty" />);
        expect(screen.getByText('Empty')).toBeInTheDocument();
        expect(a.container.querySelector('table')).toBeNull();
        a.unmount();
        render(<HeatGrid columns={[]} rows={rows} />);
        expect(screen.getByText('Nothing to show.')).toBeInTheDocument();
    });

    it('is a table with the column and row headers', () => {
        render(<HeatGrid columns={columns} rows={rows} ariaLabel="Counts" cornerLabel="Group" />);
        expect(screen.getByRole('table', { name: 'Counts' })).toBeInTheDocument();
        expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toStrictEqual(['Group', 'North(3)', 'South']);
        expect(screen.getAllByRole('rowheader').map((h) => h.textContent)).toStrictEqual(['Red(5)', 'Blue']);
        expect(screen.getByRole('table')).toBeInTheDocument();
    });

    it('uses the default accessible name', () => {
        render(<HeatGrid columns={columns} rows={rows} />);
        expect(screen.getByRole('table', { name: 'Values by row and column' })).toBeInTheDocument();
    });

    it('writes the text of a cell, defaults it to the value, and writes its note', () => {
        render(<HeatGrid columns={columns} rows={rows} />);
        const cells = screen.getAllByRole('cell');
        expect(cells).toHaveLength(4);
        expect(cells[0]!.textContent).toBe('8.0total 16');
        expect(cells[1]!.textContent).toBe('0');
        expect(cells[2]!.textContent).toBe('');
        expect(cells[3]!.textContent).toBe('4');
    });

    it('shades a cell by value against the largest one, with the hue of the cell', () => {
        render(<HeatGrid columns={columns} rows={rows} />);
        const cells = screen.getAllByRole('cell');
        expect(cells[0]!.getAttribute('style')).toContain('var(--color-primary-solid) 100%');
        expect(cells[3]!.getAttribute('style')).toContain('var(--color-warning) 58%');
        expect(cells[1]).toHaveAttribute('data-shaded', 'false');
        expect(cells[2]).toHaveAttribute('data-shaded', 'false');
    });

    it('uses the max prop, and minShade', () => {
        render(<HeatGrid columns={columns} rows={rows} max={16} minShade={0} />);
        expect(screen.getAllByRole('cell')[0]!.getAttribute('style')).toContain(' 50%');
    });

    it('does not shade anything when every value is 0 or the max is 0', () => {
        render(<HeatGrid columns={columns} rows={[{ id: 'z', label: 'Z', cells: [{ value: 0 }, { value: 0 }] }]} />);
        screen.getAllByRole('cell').forEach((c) => expect(c).toHaveAttribute('data-shaded', 'false'));
    });

    it('treats a missing cell entry as an empty cell', () => {
        render(<HeatGrid columns={columns} rows={[{ id: 'short', label: 'Short', cells: [{ value: 1 }] }]} />);
        const cells = screen.getAllByRole('cell');
        expect(cells).toHaveLength(2);
        expect(cells[1]!.textContent).toBe('');
    });

    it('exposes the titles of headers and cells', () => {
        render(<HeatGrid columns={columns} rows={rows} />);
        expect(screen.getByRole('columnheader', { name: 'South' })).toHaveAttribute('title', 'Closed');
        expect(screen.getAllByRole('cell')[0]).toHaveAttribute('title', 'Red/North');
        expect(within(screen.getAllByRole('row')[1]!).getAllByRole('cell')).toHaveLength(2);
    });

    it('marks a muted column on its header and on its unshaded cells only', () => {
        render(<HeatGrid columns={columns} rows={rows} />);
        expect(screen.getByRole('columnheader', { name: 'South' })).toHaveClass('bg-muted-bg');
        expect(screen.getByRole('columnheader', { name: /North/ })).not.toHaveClass('bg-muted-bg');
        const cells = screen.getAllByRole('cell');
        expect(cells[1]).toHaveClass('bg-muted-bg');
        expect(cells[3]).not.toHaveClass('bg-muted-bg');
    });

    it('survives non-finite values', () => {
        const { container } = render(<HeatGrid columns={columns} rows={[{ id: 'x', label: 'X', cells: [{ value: Number.NaN }, { value: Number.POSITIVE_INFINITY, text: 'inf' }] }]} />);
        expect(container.innerHTML).not.toContain('NaN%');
        screen.getAllByRole('cell').forEach((c) => expect(c).toHaveAttribute('data-shaded', 'false'));
    });
});
