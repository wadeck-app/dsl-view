import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Gantt, type GanttData } from './Gantt.js';

const data: GanttData = [
    { row: 'Build', start: 0, end: 40, endText: '40 s', title: 'Build took 40 s' },
    { row: 'Test', start: 40, end: 100, tone: 'danger', endText: 'failed' },
];

const bars = (c: HTMLElement, kind: string) => Array.from(c.querySelectorAll(`[data-bar="${kind}"]`));
const attrs = (el: Element, names: string[]) => names.map((n) => el.getAttribute(n));

describe('Gantt states', () => {
    it('shows a skeleton while the data is undefined, and no chart', () => {
        const { container } = render(<Gantt data={undefined} />);
        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(container.querySelector('svg')).toBeNull();
    });

    it('shows the empty message for an empty array, with a default', () => {
        const a = render(<Gantt data={[]} emptyMessage="Nothing planned" />);
        expect(screen.getByText('Nothing planned')).toBeInTheDocument();
        expect(a.container.querySelector('svg')).toBeNull();
        a.unmount();
        render(<Gantt data={[]} />);
        expect(screen.getByText('No data')).toBeInTheDocument();
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('shows the empty message when no record can be drawn', () => {
        render(<Gantt data={[{ row: 'A', start: 'x', end: 1 }, { start: 0, end: 1 }, { row: null, start: 0, end: 1 }]} />);
        expect(screen.getByText('No data')).toBeInTheDocument();
    });
});

describe('Gantt rows and bars', () => {
    it('draws one labelled row per name, in order of first appearance, with an accessible name', () => {
        const { container } = render(<Gantt data={[...data, { row: 'Build', start: 50, end: 60 }]} ariaLabel="Stages" />);
        expect(screen.getByRole('group', { name: 'Stages' })).toBeInTheDocument();
        expect(Array.from(container.querySelectorAll('[data-row]')).map((r) => r.getAttribute('data-row'))).toStrictEqual(['Build', 'Test']);
        expect(bars(container, 'solid')).toHaveLength(3);
    });

    it('uses a default accessible name', () => {
        render(<Gantt data={data} />);
        expect(screen.getByRole('group', { name: 'Bars on a shared axis' })).toBeInTheDocument();
    });

    it('reads the fields named by rowKey, startKey and endKey', () => {
        const { container } = render(<Gantt data={[{ stage: 'S', from: 0, to: 50 }]} rowKey="stage" startKey="from" endKey="to" max={100} width={500} labelWidth={100} endRoom={100} />);
        expect(screen.getByText('S')).toBeInTheDocument();
        expect(attrs(bars(container, 'solid')[0]!, ['x', 'width'])).toStrictEqual(['100', '150']);
    });

    it('reads numeric strings and a numeric row name', () => {
        const { container } = render(<Gantt data={[{ row: 7, start: '0', end: '20' }]} max={20} width={500} labelWidth={100} endRoom={100} />);
        expect(screen.getByText('7')).toBeInTheDocument();
        expect(attrs(bars(container, 'solid')[0]!, ['width'])).toStrictEqual(['300']);
    });

    it('places bars proportionally on the axis and clamps them inside it', () => {
        const { container } = render(<Gantt data={[{ row: 'R', start: 0, end: 50 }, { row: 'R', start: -20, end: 500 }]} max={100} width={500} labelWidth={100} endRoom={100} />);
        const [half, wide] = bars(container, 'solid');
        expect(attrs(half!, ['x', 'width'])).toStrictEqual(['100', '150']);
        expect(attrs(wide!, ['x', 'width'])).toStrictEqual(['100', '300']);
    });

    it('starts the axis at min', () => {
        const { container } = render(<Gantt data={[{ row: 'R', start: 10, end: 20 }]} min={10} max={20} width={500} labelWidth={100} endRoom={100} />);
        expect(attrs(bars(container, 'solid')[0]!, ['x', 'width'])).toStrictEqual(['100', '300']);
    });

    it('derives the axis end from the largest bar when max is not given', () => {
        const { container } = render(<Gantt data={[{ row: 'R', start: 0, end: 20 }]} width={500} labelWidth={100} endRoom={100} />);
        expect(attrs(bars(container, 'solid')[0]!, ['width'])).toStrictEqual(['300']);
    });

    it('gives a bar of zero length a width of 2', () => {
        const { container } = render(<Gantt data={[{ row: 'R', start: 5, end: 5 }]} max={100} />);
        expect(bars(container, 'solid')[0]!.getAttribute('width')).toBe('2');
    });

    it('draws an outline bar dashed, without end text, behind the solid ones', () => {
        const { container } = render(
            <Gantt data={[{ row: 'R', start: 0, end: 80, variant: 'outline', endText: 'ignored' }, { row: 'R', start: 0, end: 30, endText: '30' }]} max={100} />,
        );
        const outline = bars(container, 'outline');
        expect(outline).toHaveLength(1);
        expect(outline[0]!.getAttribute('stroke-dasharray')).toBe('4 3');
        expect(screen.queryByText('ignored')).toBeNull();
        expect(screen.getByText('30')).toBeInTheDocument();
        expect(bars(container, 'solid')).toHaveLength(1);
    });

    it('marks a danger bar with the danger colour, a cross and the end text', () => {
        const { container } = render(<Gantt data={data} />);
        const [ok, bad] = bars(container, 'solid');
        expect(bad!.getAttribute('fill')).toBe('var(--color-danger)');
        expect(ok!.getAttribute('fill')).not.toBe('var(--color-danger)');
        expect(container.querySelectorAll('[data-mark="cross"]')).toHaveLength(1);
        expect(screen.getByText('failed')).toHaveClass('fill-danger');
        expect(screen.getByText('40 s')).toHaveClass('fill-content');
    });

    it('colours a bar with its color, the first palette colour by default, and ignores color on a danger bar', () => {
        const { container } = render(
            <Gantt data={[{ row: 'R', start: 0, end: 5, color: 'rgb(1, 2, 3)' }, { row: 'R', start: 5, end: 9 }, { row: 'R', start: 9, end: 12, tone: 'danger', color: 'rgb(1, 2, 3)' }, { row: 'R', start: 12, end: 14, color: '' }]} />,
        );
        const fills = bars(container, 'solid').map((b) => b.getAttribute('fill'));
        expect(fills[0]).toBe('rgb(1, 2, 3)');
        expect(fills[1]).toBe('var(--color-primary-solid)');
        expect(fills[2]).toBe('var(--color-danger)');
        expect(fills[3]).toBe('var(--color-primary-solid)');
    });

    it('exposes the title of a bar as its tooltip', () => {
        render(<Gantt data={data} />);
        expect(screen.getByText('Build took 40 s').tagName.toLowerCase()).toBe('title');
    });

    it('writes the end text after the last bar of the row', () => {
        render(<Gantt data={[{ row: 'R', start: 0, end: 90, endText: 'late' }, { row: 'R', start: 0, end: 10, endText: 'early' }]} max={100} width={500} labelWidth={100} endRoom={100} />);
        expect(Number(screen.getByText('early').getAttribute('x'))).toBe(Number(screen.getByText('late').getAttribute('x')));
        expect(Number(screen.getByText('late').getAttribute('x'))).toBe(100 + 0.9 * 300 + 8);
    });
});

describe('Gantt axis and size', () => {
    it('draws labelled ticks and skips the ones that are not finite', () => {
        const { container } = render(<Gantt data={data} ticks={[{ value: 0, label: '0 s' }, { value: 50, label: '50 s' }, { value: Number.NaN, label: 'bad' }]} max={100} />);
        expect(screen.getByText('0 s')).toBeInTheDocument();
        expect(screen.getByText('50 s')).toBeInTheDocument();
        expect(screen.queryByText('bad')).toBeNull();
        expect(container.querySelectorAll('line')).toHaveLength(2);
    });

    it('sizes the svg from width, row height and the row count', () => {
        const { container } = render(<Gantt data={[...data, { row: 'Deploy', start: 0, end: 1 }]} width={700} rowHeight={20} />);
        const svg = container.querySelector('svg')!;
        expect(svg.getAttribute('width')).toBe('700');
        expect(svg.getAttribute('height')).toBe(String(8 + 3 * 20 + 30));
    });

    it('survives odd values: non-finite records are dropped and an inverted axis does not break', () => {
        const { container } = render(
            <Gantt data={[{ row: 'R', start: Number.NaN, end: 4 }, { row: 'R', start: 0, end: Number.POSITIVE_INFINITY }, { row: 'R', start: 1, end: 2 }]} max={0} min={5} width={10} />,
        );
        expect(bars(container, 'solid')).toHaveLength(1);
        expect(container.innerHTML).not.toContain('NaN');
    });

    it('ignores a min that is not finite', () => {
        const { container } = render(<Gantt data={[{ row: 'R', start: 0, end: 10 }]} min={Number.NaN} width={500} labelWidth={100} endRoom={100} />);
        expect(container.innerHTML).not.toContain('NaN');
        expect(attrs(bars(container, 'solid')[0]!, ['width'])).toStrictEqual(['300']);
    });
});
