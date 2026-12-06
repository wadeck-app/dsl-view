import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ChartAxisText, ChartHitArea, ChartHoverBand, ChartLegend, ChartLegendItem, ChartSvg, ChartYGrid } from './ChartParts.js';

describe('ChartSvg', () => {
    it('announces a labelled drawing as an image', () => {
        render(<ChartSvg label="Sales" width={10} height={10} />);
        const svg = screen.getByRole('img', { name: 'Sales' });
        expect(svg).not.toHaveAttribute('aria-hidden');
    });

    it('uses the group role when asked, for marks read one by one', () => {
        render(<ChartSvg label="Bars" role="group" />);
        expect(screen.getByRole('group', { name: 'Bars' })).toBeInTheDocument();
    });

    it('hides an unlabelled drawing from a screen reader', () => {
        const { container } = render(<ChartSvg width={5} height={5} />);
        const svg = container.querySelector('svg')!;
        expect(svg).toHaveAttribute('aria-hidden', 'true');
        expect(svg.getAttribute('role')).toBeNull();
    });

    it('lets decorative override both ways', () => {
        const a = render(<ChartSvg label="L" decorative />);
        expect(a.container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
        a.unmount();
        const b = render(<ChartSvg decorative={false} />);
        expect(b.container.querySelector('svg')).not.toHaveAttribute('aria-hidden');
    });

    it('passes other svg props through', () => {
        const { container } = render(<ChartSvg width={12} height={7} viewBox="0 0 12 7" />);
        expect(container.querySelector('svg')).toHaveAttribute('viewBox', '0 0 12 7');
        expect(container.querySelector('svg')).toHaveAttribute('width', '12');
    });
});

describe('ChartAxisText', () => {
    const text = (children: string, props: Partial<Parameters<typeof ChartAxisText>[0]> = {}) => {
        const { container } = render(<svg><ChartAxisText x={1} y={2} {...props}>{children}</ChartAxisText></svg>);
        return container.querySelector('text')!;
    };
    it('is muted by default, centred, at its position', () => {
        const t = text('Jan');
        expect(t).toHaveClass('fill-muted');
        expect(t.getAttribute('text-anchor')).toBe('middle');
        expect([t.getAttribute('x'), t.getAttribute('y')]).toStrictEqual(['1', '2']);
    });
    it('lights the hot label and bolds a strong one', () => {
        expect(text('A', { hot: true })).toHaveClass('fill-content', 'font-bold');
        expect(text('B', { strong: true })).toHaveClass('fill-content', 'font-semibold');
        expect(text('C', { hot: true, strong: true })).toHaveClass('font-bold');
    });
    it('honours the anchor', () => {
        expect(text('D', { anchor: 'end' }).getAttribute('text-anchor')).toBe('end');
    });
});

describe('ChartYGrid', () => {
    it('draws a line and a right-aligned label for each tick', () => {
        const { container } = render(<svg><ChartYGrid ticks={[0, 50, 100]} y={(t) => 100 - t} x1={10} x2={90} labelX={8} /></svg>);
        const lines = Array.from(container.querySelectorAll('line'));
        expect(lines.map((l) => l.getAttribute('y1'))).toStrictEqual(['100', '50', '0']);
        expect(lines[0]!.getAttribute('x1')).toBe('10');
        expect(lines[0]!.getAttribute('x2')).toBe('90');
        expect(Array.from(container.querySelectorAll('text')).map((t) => t.textContent)).toStrictEqual(['0', '50', '100']);
        expect(container.querySelector('text')!.getAttribute('text-anchor')).toBe('end');
        expect(container.querySelector('text')!.getAttribute('y')).toBe('104');
    });
    it('formats object ticks and takes custom classes', () => {
        const { container } = render(<svg><ChartYGrid ticks={[{ v: 1, l: 'one' }]} y={(t) => t.v} x1={0} x2={1} labelX={0} format={(t) => t.l} lineClass="stroke-primary" textClass="fill-content" /></svg>);
        expect(container.querySelector('text')!.textContent).toBe('one');
        expect(container.querySelector('line')).toHaveClass('stroke-primary');
        expect(container.querySelector('text')).toHaveClass('fill-content');
    });
    it('draws nothing for no tick', () => {
        const { container } = render(<svg><ChartYGrid ticks={[]} y={() => 0} x1={0} x2={1} labelX={0} /></svg>);
        expect(container.querySelectorAll('line')).toHaveLength(0);
    });
});

describe('ChartHitArea and ChartHoverBand', () => {
    it('draws an invisible rectangle at the given place', () => {
        const { container } = render(<svg><ChartHitArea x={1} y={2} width={3} height={4} /></svg>);
        const r = container.querySelector('rect')!;
        expect(['x', 'y', 'width', 'height', 'fill'].map((a) => r.getAttribute(a))).toStrictEqual(['1', '2', '3', '4', 'transparent']);
    });
    it('draws the hover band that ignores the pointer', () => {
        const { container } = render(<svg><ChartHoverBand x={5} width={20} top={1} height={30} /></svg>);
        const r = container.querySelector('rect')!;
        expect(['x', 'y', 'width', 'height'].map((a) => r.getAttribute(a))).toStrictEqual(['5', '1', '20', '30']);
        expect(r).toHaveClass('pointer-events-none');
    });
});

describe('ChartLegend', () => {
    it('is a labelled list of its items', () => {
        render(<ChartLegend label="Series"><ChartLegendItem color="red">Red</ChartLegendItem><ChartLegendItem>Plain</ChartLegendItem></ChartLegend>);
        expect(screen.getByRole('list', { name: 'Series' })).toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });
    it('adds the class to the list', () => {
        render(<ChartLegend className="mt-4" label="L"><li>x</li></ChartLegend>);
        expect(screen.getByRole('list')).toHaveClass('mt-4', 'flex');
    });
    it('draws a swatch with the colour, with a class, with both, or none', () => {
        const { container } = render(
            <ChartLegend>
                <ChartLegendItem color="rgb(1, 2, 3)">Colour</ChartLegendItem>
                <ChartLegendItem swatchClass="rounded-full">Class</ChartLegendItem>
                <ChartLegendItem color="red" swatchClass="rounded-full">Both</ChartLegendItem>
                <ChartLegendItem>None</ChartLegendItem>
            </ChartLegend>,
        );
        const items = Array.from(container.querySelectorAll('li'));
        const sw = items.map((i) => i.querySelector('[data-swatch]'));
        expect(sw[0]).toHaveStyle({ background: 'rgb(1, 2, 3)' });
        expect(sw[1]).toHaveClass('rounded-full');
        expect(sw[1]!.getAttribute('style')).toBeNull();
        expect(sw[2]).toHaveClass('rounded-full');
        expect(sw[2]).toHaveStyle({ background: 'red' });
        expect(sw[3]).toBeNull();
    });
    it('makes an item with a title focusable', () => {
        render(<ChartLegend><ChartLegendItem title="Explains">With</ChartLegendItem><ChartLegendItem>Without</ChartLegendItem></ChartLegend>);
        const [a, b] = screen.getAllByRole('listitem');
        expect(a).toHaveAttribute('title', 'Explains');
        expect(a).toHaveAttribute('tabindex', '0');
        expect(b).not.toHaveAttribute('tabindex');
        expect(b).not.toHaveAttribute('title');
    });
});
