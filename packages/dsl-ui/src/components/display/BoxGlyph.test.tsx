import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BoxGlyph, boxZones, type BoxStats } from './BoxGlyph.js';

const stats: BoxStats = { p10: 10, p25: 25, median: 50, p75: 75, p90: 90 };
const scale = (v: number): number => v * 2;
const fmt = (v: number): string => `${v}u`;

const draw = (props: Partial<Parameters<typeof BoxGlyph>[0]> = {}) => {
    const { container } = render(<svg><BoxGlyph stats={stats} scale={scale} orientation="vertical" center={50} thickness={20} {...props} /></svg>);
    return container;
};
const attrs = (el: Element, names: string[]) => names.map((n) => el.getAttribute(n));

describe('boxZones', () => {
    it('lists the four parts from low to high with their ranges', () => {
        const z = boxZones(stats);
        expect(z.map((p) => [p.id, p.from, p.to])).toStrictEqual([['whisker-low', 10, 25], ['box-low', 25, 50], ['box-high', 50, 75], ['whisker-high', 75, 90]]);
    });
    it('writes each text with the formatter', () => {
        const z = boxZones(stats);
        expect(z[0]!.text(fmt)).toBe('Whisker, 10th to 25th percentile: 10u to 25u. The next 15% of the values.');
        expect(z[1]!.text(fmt)).toBe('Box, lower half: 25u to 50u. A quarter of the values.');
        expect(z[2]!.text(fmt)).toBe('Box, upper half: 50u to 75u. A quarter of the values.');
        expect(z[3]!.text(fmt)).toBe('Whisker, 75th to 90th percentile: 75u to 90u. The next 15% of the values.');
    });
});

describe('BoxGlyph vertical', () => {
    it('draws the box between the quartiles, centred, as thick as asked', () => {
        const box = draw().querySelector('[data-part="box"]')!;
        expect(attrs(box, ['x', 'y', 'width', 'height'])).toStrictEqual(['40', '50', '20', '100']);
    });

    it('draws the whisker from the 10th to the 90th percentile with a cap at each end', () => {
        const lines = Array.from(draw().querySelectorAll('line'));
        expect(attrs(lines[0]!, ['x1', 'x2', 'y1', 'y2'])).toStrictEqual(['50', '50', '20', '180']);
        expect(attrs(lines[1]!, ['x1', 'x2', 'y1'])).toStrictEqual(['45', '55', '20']);
        expect(attrs(lines[2]!, ['x1', 'x2', 'y1'])).toStrictEqual(['45', '55', '180']);
    });

    it('draws the median across the box, wider than the box, and thicker', () => {
        const median = Array.from(draw().querySelectorAll('line')).at(-1)!;
        expect(attrs(median, ['x1', 'x2', 'y1', 'y2', 'stroke-width'])).toStrictEqual(['38', '62', '100', '100', '3']);
    });
});

describe('BoxGlyph horizontal', () => {
    it('lays the same glyph along the x axis', () => {
        const c = draw({ orientation: 'horizontal' });
        expect(attrs(c.querySelector('[data-part="box"]')!, ['x', 'y', 'width', 'height'])).toStrictEqual(['50', '40', '100', '20']);
        const lines = Array.from(c.querySelectorAll('line'));
        expect(attrs(lines[0]!, ['x1', 'x2', 'y1', 'y2'])).toStrictEqual(['20', '180', '50', '50']);
        expect(attrs(lines.at(-1)!, ['x1', 'x2', 'y1', 'y2'])).toStrictEqual(['100', '100', '38', '62']);
    });
});

describe('BoxGlyph options', () => {
    it('keeps a box visible with minLen, centred on its place', () => {
        const flat = { p10: 10, p25: 50, median: 50, p75: 50, p90: 90 };
        expect(attrs(draw({ stats: flat }).querySelector('[data-part="box"]')!, ['y', 'height'])).toStrictEqual(['100', '2']);
        expect(attrs(draw({ stats: flat, minLen: 10 }).querySelector('[data-part="box"]')!, ['y', 'height'])).toStrictEqual(['95', '10']);
    });

    it('handles a scale that runs downwards', () => {
        const box = draw({ scale: (v) => 200 - v * 2 }).querySelector('[data-part="box"]')!;
        expect(attrs(box, ['y', 'height'])).toStrictEqual(['50', '100']);
    });

    it('dashes the outline for few data and leaves it solid otherwise', () => {
        expect(draw({ dashed: true }).querySelector('[data-part="box"]')!.getAttribute('stroke-dasharray')).toBe('3 2');
        const c = draw();
        expect(c.querySelector('[data-part="box"]')!.getAttribute('stroke-dasharray')).toBeNull();
        expect(Array.from(c.querySelectorAll('line')).every((l) => l.getAttribute('stroke-dasharray') === null)).toBe(true);
        expect(Array.from(draw({ dashed: true }).querySelectorAll('line')).slice(0, 3).every((l) => l.getAttribute('stroke-dasharray') === '3 2')).toBe(true);
    });

    it('does not dash the median', () => {
        const median = Array.from(draw({ dashed: true }).querySelectorAll('line')).at(-1)!;
        expect(median.getAttribute('stroke-dasharray')).toBeNull();
    });

    it('takes the classes of the box and of the outliers, with defaults', () => {
        const d = draw({ outliers: [5] });
        expect(d.querySelector('[data-part="box"]')).toHaveClass('fill-content/15', 'stroke-content');
        expect(d.querySelector('[data-part="outlier"]')).toHaveClass('fill-muted');
        const c = draw({ className: 'fill-primary/30 stroke-primary', outlierClassName: 'fill-danger', outliers: [5] });
        expect(c.querySelector('[data-part="box"]')).toHaveClass('fill-primary/30');
        expect(c.querySelector('[data-part="box"]')).not.toHaveClass('fill-content/15');
        expect(c.querySelector('[data-part="outlier"]')).toHaveClass('fill-danger');
    });

    it('draws an outlier at its value on the value axis and at the centre on the other', () => {
        const v = draw({ outliers: [95, 3] }).querySelectorAll('[data-part="outlier"]');
        expect(v).toHaveLength(2);
        expect(attrs(v[0]!, ['cx', 'cy'])).toStrictEqual(['50', '190']);
        expect(attrs(v[1]!, ['cx', 'cy'])).toStrictEqual(['50', '6']);
        const h = draw({ orientation: 'horizontal', outliers: [95] }).querySelector('[data-part="outlier"]')!;
        expect(attrs(h, ['cx', 'cy'])).toStrictEqual(['190', '50']);
    });

    it('draws no outlier when there is none', () => {
        expect(draw().querySelectorAll('[data-part="outlier"]')).toHaveLength(0);
    });
});

describe('BoxGlyph accessibility and tooltips', () => {
    it('gives the whole glyph a name and a tooltip when there is a title and no formatter', () => {
        const c = draw({ title: 'Group A' });
        const g = c.querySelector('[data-glyph="box"]')!;
        expect(g.getAttribute('aria-label')).toBe('Group A');
        expect(g.getAttribute('tabindex')).toBe('0');
        expect(screen.getByText('Group A').tagName.toLowerCase()).toBe('title');
        expect(c.querySelectorAll('[data-zone]')).toHaveLength(0);
    });

    it('is not focusable and has no name without a title', () => {
        const g = draw().querySelector('[data-glyph="box"]')!;
        expect(g.getAttribute('tabindex')).toBeNull();
        expect(g.getAttribute('aria-label')).toBeNull();
        expect(draw().querySelectorAll('title')).toHaveLength(0);
    });

    it('with a formatter, draws five zones, each with its own tooltip', () => {
        const c = draw({ format: fmt });
        expect(Array.from(c.querySelectorAll('[data-zone]')).map((z) => z.getAttribute('data-zone'))).toStrictEqual(['whisker-low', 'box-low', 'box-high', 'whisker-high', 'median']);
        expect(screen.getByText('Box, lower half: 25u to 50u. A quarter of the values.')).toBeInTheDocument();
        expect(screen.getByText('Median: 50u. Half of the values are below it.')).toBeInTheDocument();
    });

    it('with a formatter, the title is not repeated on the whole glyph', () => {
        draw({ format: fmt, title: 'Group A' });
        expect(screen.queryByText('Group A')).toBeNull();
    });

    it('prefixes the tooltips with the subject and names each outlier', () => {
        draw({ format: fmt, subject: 'Group A', outliers: [95] });
        expect(screen.getByText('Group A: Median: 50u. Half of the values are below it.')).toBeInTheDocument();
        expect(screen.getByText('Group A: one value beyond the whiskers: 95u.')).toBeInTheDocument();
    });

    it('gives an outlier no tooltip without a formatter', () => {
        expect(draw({ outliers: [95] }).querySelector('[data-part="outlier"] title')).toBeNull();
    });

    it('lays the zones over the box along the value axis, at least as wide as the hit size', () => {
        const zones = draw({ format: fmt }).querySelectorAll('[data-zone]');
        expect(attrs(zones[1]!, ['x', 'y', 'width', 'height'])).toStrictEqual(['40', '50', '20', '50']);
        const median = zones[4]!;
        expect(attrs(median, ['y', 'height'])).toStrictEqual(['98', '4']);
        const h = draw({ format: fmt, orientation: 'horizontal' }).querySelectorAll('[data-zone]');
        expect(attrs(h[1]!, ['x', 'y', 'width', 'height'])).toStrictEqual(['50', '40', '50', '20']);
    });

    it('highlights a zone on hover with theme classes only', () => {
        const z = draw({ format: fmt }).querySelector('[data-zone]')!;
        expect(z).toHaveClass('fill-transparent', 'hover:fill-primary/20');
    });

    it('survives odd stats without writing NaN', () => {
        const c = draw({ stats: { p10: 0, p25: 0, median: 0, p75: 0, p90: 0 }, format: fmt, outliers: [0] });
        expect(c.innerHTML).not.toContain('NaN');
    });
});
