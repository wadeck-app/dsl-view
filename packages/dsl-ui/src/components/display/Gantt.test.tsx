import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Gantt, type GanttRow } from './Gantt.js';

const rows: GanttRow[] = [
    { id: 'a', label: 'Build', bars: [{ start: 0, end: 40, endText: '40 s', title: 'Build took 40 s' }] },
    { id: 'b', label: 'Test', bars: [{ start: 40, end: 100, tone: 'danger', endText: 'failed' }] },
    { id: 'c', label: 'Deploy', bars: [], emptyText: 'not run' },
];

const barsOf = (c: HTMLElement, kind: string) => Array.from(c.querySelectorAll(`[data-bar="${kind}"]`));

describe('Gantt', () => {
    afterEach(() => undefined);

    it('shows the empty text and no svg when there is no row', () => {
        const { container } = render(<Gantt rows={[]} emptyText="Nothing here" />);
        expect(screen.getByText('Nothing here')).toBeInTheDocument();
        expect(container.querySelector('svg')).toBeNull();
    });

    it('uses a default empty text and a default accessible name', () => {
        const empty = render(<Gantt rows={[]} />);
        expect(screen.getByText('Nothing to show.')).toBeInTheDocument();
        empty.unmount();
        render(<Gantt rows={rows} />);
        expect(screen.getByRole('group', { name: 'Bars on a shared axis' })).toBeInTheDocument();
    });

    it('draws one labelled row per item with its solid bar', () => {
        const { container } = render(<Gantt rows={rows} ariaLabel="Stages" />);
        expect(screen.getByRole('group', { name: 'Stages' })).toBeInTheDocument();
        expect(Array.from(container.querySelectorAll('[data-row]')).map((r) => r.getAttribute('data-row'))).toStrictEqual(['a', 'b', 'c']);
        expect(screen.getByText('Build')).toBeInTheDocument();
        expect(screen.getByText('Deploy')).toBeInTheDocument();
        expect(barsOf(container, 'solid')).toHaveLength(2);
    });

    it('places bars proportionally on the axis and clamps them inside it', () => {
        const { container } = render(
            <Gantt rows={[{ id: 'r', label: 'R', bars: [{ start: 0, end: 50 }, { start: -20, end: 500 }] }]} max={100} width={500} labelWidth={100} endRoom={100} />,
        );
        const [half, wide] = barsOf(container, 'solid');
        expect(Number(half!.getAttribute('x'))).toBe(100);
        expect(Number(half!.getAttribute('width'))).toBe(150);
        expect(Number(wide!.getAttribute('x'))).toBe(100);
        expect(Number(wide!.getAttribute('width'))).toBe(300);
    });

    it('starts the axis at min', () => {
        const { container } = render(<Gantt rows={[{ id: 'r', label: 'R', bars: [{ start: 10, end: 20 }] }]} min={10} max={20} width={500} labelWidth={100} endRoom={100} />);
        const bar = barsOf(container, 'solid')[0]!;
        expect(Number(bar.getAttribute('x'))).toBe(100);
        expect(Number(bar.getAttribute('width'))).toBe(300);
    });

    it('derives the axis end from the largest bar when max is not given', () => {
        const { container } = render(<Gantt rows={[{ id: 'r', label: 'R', bars: [{ start: 0, end: 20 }] }]} width={500} labelWidth={100} endRoom={100} />);
        expect(Number(barsOf(container, 'solid')[0]!.getAttribute('width'))).toBe(300);
    });

    it('gives a bar of zero length a width of 2', () => {
        const { container } = render(<Gantt rows={[{ id: 'r', label: 'R', bars: [{ start: 5, end: 5 }] }]} max={100} />);
        expect(barsOf(container, 'solid')[0]!.getAttribute('width')).toBe('2');
    });

    it('draws an outline bar dashed, without end text, behind the solid ones', () => {
        const { container } = render(
            <Gantt rows={[{ id: 'r', label: 'R', bars: [{ start: 0, end: 80, variant: 'outline', endText: 'ignored' }, { start: 0, end: 30, endText: '30' }] }]} max={100} />,
        );
        const outline = barsOf(container, 'outline');
        expect(outline).toHaveLength(1);
        expect(outline[0]!.getAttribute('stroke-dasharray')).toBe('4 3');
        expect(screen.queryByText('ignored')).toBeNull();
        expect(screen.getByText('30')).toBeInTheDocument();
    });

    it('marks a danger bar with the danger fill, a cross and the end text', () => {
        const { container } = render(<Gantt rows={rows} />);
        const danger = barsOf(container, 'solid')[1]!;
        expect(danger).toHaveClass('fill-danger');
        expect(container.querySelectorAll('[data-mark="cross"]')).toHaveLength(1);
        expect(screen.getByText('failed')).toHaveClass('fill-danger');
        expect(barsOf(container, 'solid')[0]).toHaveClass('fill-primary');
    });

    it('uses the fill class of the bar when given, and ignores it for a danger bar', () => {
        const { container } = render(
            <Gantt rows={[{ id: 'r', label: 'R', bars: [{ start: 0, end: 5, fillClass: 'fill-success' }, { start: 5, end: 9, tone: 'danger', fillClass: 'fill-success' }] }]} />,
        );
        const [ok, bad] = barsOf(container, 'solid');
        expect(ok).toHaveClass('fill-success');
        expect(bad).toHaveClass('fill-danger');
        expect(bad).not.toHaveClass('fill-success');
    });

    it('exposes the title of a bar as its tooltip', () => {
        render(<Gantt rows={rows} />);
        expect(screen.getByText('Build took 40 s').tagName.toLowerCase()).toBe('title');
    });

    it('writes the empty text of a row without a solid bar, and not otherwise', () => {
        render(<Gantt rows={rows} />);
        expect(screen.getByText('not run')).toBeInTheDocument();
        expect(screen.queryAllByText('not run')).toHaveLength(1);
    });

    it('draws labelled ticks and skips the ones that are not finite', () => {
        const { container } = render(<Gantt rows={rows} ticks={[{ value: 0, label: '0 s' }, { value: 50, label: '50 s' }, { value: Number.NaN, label: 'bad' }]} max={100} />);
        expect(screen.getByText('0 s')).toBeInTheDocument();
        expect(screen.getByText('50 s')).toBeInTheDocument();
        expect(screen.queryByText('bad')).toBeNull();
        expect(container.querySelectorAll('line')).toHaveLength(2);
    });

    it('survives odd values: non-finite bars are dropped, an inverted axis does not break', () => {
        const { container } = render(
            <Gantt rows={[{ id: 'r', label: 'R', bars: [{ start: Number.NaN, end: 4 }, { start: 0, end: Number.POSITIVE_INFINITY }, { start: 1, end: 2 }] }]} max={0} min={5} width={10} />,
        );
        expect(barsOf(container, 'solid')).toHaveLength(1);
        expect(container.querySelector('svg')).not.toBeNull();
        expect(container.innerHTML).not.toContain('NaN');
    });

    it('sizes the svg from width and the row count', () => {
        const { container } = render(<Gantt rows={rows} width={700} rowHeight={20} />);
        const svg = container.querySelector('svg')!;
        expect(svg.getAttribute('width')).toBe('700');
        expect(svg.getAttribute('height')).toBe(String(8 + 3 * 20 + 30));
    });
});
