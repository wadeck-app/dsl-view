import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
import { ChartAxisText, ChartHitArea, ChartHoverBand, ChartLegend, ChartSvg, ChartYGrid } from './ChartParts.js';

beforeEach(() => resetReportedMessages());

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
		const { container } = render(
			<svg>
				<ChartAxisText x={1} y={2} {...props}>
					{children}
				</ChartAxisText>
			</svg>
		);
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
		const { container } = render(
			<svg>
				<ChartYGrid ticks={[0, 50, 100]} y={t => 100 - t} x1={10} x2={90} labelX={8} />
			</svg>
		);
		const lines = Array.from(container.querySelectorAll('line'));
		expect(lines.map(l => l.getAttribute('y1'))).toStrictEqual(['100', '50', '0']);
		expect(lines[0]!.getAttribute('x1')).toBe('10');
		expect(lines[0]!.getAttribute('x2')).toBe('90');
		expect(Array.from(container.querySelectorAll('text')).map(t => t.textContent)).toStrictEqual(['0', '50', '100']);
		expect(container.querySelector('text')!.getAttribute('text-anchor')).toBe('end');
		expect(container.querySelector('text')!.getAttribute('y')).toBe('104');
	});
	it('formats object ticks and takes custom classes', () => {
		const { container } = render(
			<svg>
				<ChartYGrid ticks={[{ v: 1, l: 'one' }]} y={t => t.v} x1={0} x2={1} labelX={0} format={t => t.l} lineClass="stroke-primary" textClass="fill-content" />
			</svg>
		);
		expect(container.querySelector('text')!.textContent).toBe('one');
		expect(container.querySelector('line')).toHaveClass('stroke-primary');
		expect(container.querySelector('text')).toHaveClass('fill-content');
	});
	it('draws nothing for no tick', () => {
		const { container } = render(
			<svg>
				<ChartYGrid ticks={[]} y={() => 0} x1={0} x2={1} labelX={0} />
			</svg>
		);
		expect(container.querySelectorAll('line')).toHaveLength(0);
	});
	it('draws nothing and reports once for ticks that are not a list, instead of throwing', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(
			<svg>
				<ChartYGrid ticks={'0,50' as never} y={() => 0} x1={0} x2={1} labelX={0} />
			</svg>
		);
		expect(container.querySelectorAll('line')).toHaveLength(0);
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('ticks must be a list'))).toBe(true);
		error.mockRestore();
		warn.mockRestore();
	});
});

describe('ChartHitArea and ChartHoverBand', () => {
	it('draws an invisible rectangle at the given place', () => {
		const { container } = render(
			<svg>
				<ChartHitArea x={1} y={2} width={3} height={4} />
			</svg>
		);
		const r = container.querySelector('rect')!;
		expect(['x', 'y', 'width', 'height', 'fill'].map(a => r.getAttribute(a))).toStrictEqual(['1', '2', '3', '4', 'transparent']);
	});
	it('draws the hover band that ignores the pointer', () => {
		const { container } = render(
			<svg>
				<ChartHoverBand x={5} width={20} top={1} height={30} />
			</svg>
		);
		const r = container.querySelector('rect')!;
		expect(['x', 'y', 'width', 'height'].map(a => r.getAttribute(a))).toStrictEqual(['5', '1', '20', '30']);
		expect(r).toHaveClass('pointer-events-none');
	});
});

describe('ChartLegend', () => {
	it('is a labelled list of its entries', () => {
		render(<ChartLegend label="Series" items={[{ text: 'Red', color: 'red' }, { text: 'Plain' }]} />);
		expect(screen.getByRole('list', { name: 'Series' })).toBeInTheDocument();
		expect(screen.getAllByRole('listitem')).toHaveLength(2);
	});
	it('adds the class to the list', () => {
		render(<ChartLegend className="mt-4" label="L" items={[{ text: 'x' }]} />);
		expect(screen.getByRole('list')).toHaveClass('mt-4', 'flex');
	});
	it('draws the swatch the charts of dsl-ui draw, in the colour given: no inline style, hidden from a screen reader', () => {
		const { container } = render(<ChartLegend items={[{ text: 'Bar', color: 'rgb(1, 2, 3)' }, { text: 'Dot', color: 'red', shape: 'dot' }, { text: 'None' }]} />);
		const swatches = Array.from(container.querySelectorAll('li')).map(i => i.querySelector('svg'));
		expect(swatches[0]!.querySelector('rect')).toHaveAttribute('fill', 'rgb(1, 2, 3)');
		expect(swatches[1]!.querySelector('circle')).toHaveAttribute('fill', 'red');
		expect(swatches[0]).toHaveAttribute('aria-hidden', 'true');
		expect(container.querySelector('[style]')).toBeNull();
		expect(swatches[2]).toBeNull();
	});
	it('keeps a title as a dsl-ui tooltip (no native title), not as a focus stop', () => {
		const { container } = render(<ChartLegend items={[{ text: 'With', title: 'Explains' }, { text: 'Without' }]} />);
		const [item, plain] = screen.getAllByRole('listitem');
		expect(container.querySelector('[title]')).toBeNull();
		expect(screen.getByRole('tooltip')).toHaveTextContent('Explains');
		expect(item).not.toHaveAttribute('tabindex');
		expect(plain.querySelector('[role="tooltip"]')).toBeNull();
	});
	it('draws a dashed or dotted line marker with `dash`, and a solid one by default', () => {
		const { container } = render(
			<ChartLegend items={[{ text: 'Solid', color: 'red', shape: 'line' }, { text: 'Dashed', color: 'red', shape: 'line', dash: 'dashed' }, { text: 'Dotted', color: 'red', shape: 'line', dash: 'dotted' }]} />,
		);
		const [solid, dashed, dotted] = Array.from(container.querySelectorAll('li')).map(i => i.querySelector('svg')!);
		expect(solid.querySelector('line')).toBeNull();
		expect(solid.querySelector('rect')).toHaveAttribute('fill', 'red');
		expect(dashed.querySelector('line')).toHaveAttribute('stroke', 'red');
		expect(dashed.querySelector('line')?.getAttribute('stroke-dasharray')).toBe('4 3');
		expect(dotted.querySelector('line')?.getAttribute('stroke-dasharray')).toBe('1 3');
		expect(container.querySelector('[style]')).toBeNull();
	});
	it('draws a marker of several colours with `colors`, side by side, and needs no `color`', () => {
		const { container } = render(<ChartLegend items={[{ text: 'Mixed', colors: ['red', 'blue', 'green'], shape: 'dot' }]} />);
		const svg = container.querySelector('li svg')!;
		const fills = Array.from(svg.querySelectorAll('rect, circle, path')).map(n => n.getAttribute('fill'));
		expect(fills).toEqual(['red', 'blue', 'green']);
		expect(svg).toHaveAttribute('aria-hidden', 'true');
	});
	it('reports a `dash` on a shape that is not a line, and keeps drawing the shape', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container } = render(<ChartLegend items={[{ text: 'Bar', color: 'red', shape: 'bar', dash: 'dashed' }]} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('dash'));
		expect(container.querySelector('li svg rect')).toHaveAttribute('fill', 'red');
		warn.mockRestore();
	});
});
