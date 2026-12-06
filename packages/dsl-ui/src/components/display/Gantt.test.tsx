import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { Gantt, type GanttData } from './Gantt.js';

const data: GanttData = [
	{ row: 'Build', start: 0, end: 40, endText: '40 s', title: 'Build took 40 s' },
	{ row: 'Test', start: 40, end: 100, tone: 'danger', endText: 'failed' },
];

// width 500, label 100, end room 100: the axis is 300px wide and starts at x=100.
const GEOMETRY = { width: 500, labelWidth: 100, endRoom: 100 };

const bars = (c: HTMLElement, kind: string) => Array.from(c.querySelectorAll(`[data-bar="${kind}"]`));
const attrs = (el: Element, names: string[]) => names.map(n => el.getAttribute(n));

function reports(run: () => void): string[] {
	const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	run();
	const messages = [...error.mock.calls, ...warn.mock.calls].map(call => String(call[0]));
	error.mockRestore();
	warn.mockRestore();
	return messages;
}

beforeEach(() => resetReportedMessages());

describe('Gantt states', () => {
	it('shows a skeleton while the data is undefined, and no chart', () => {
		const { container } = render(<Gantt data={undefined} />);
		expect(screen.getByRole('status')).toBeInTheDocument();
		expect(container.querySelector('svg')).toBeNull();
	});

	it('shows the empty message for an empty array, with a default, in the same card look as Chart', () => {
		const a = render(<Gantt data={[]} emptyMessage="Nothing planned" />);
		expect(screen.getByText('Nothing planned')).toBeInTheDocument();
		expect(screen.getByText('Nothing planned')).toHaveClass('rounded-lg', 'border-border', 'bg-surface');
		expect(a.container.querySelector('svg')).toBeNull();
		a.unmount();
		render(<Gantt data={[]} />);
		expect(screen.getByText('No data')).toBeInTheDocument();
		expect(screen.queryByRole('status')).toBeNull();
	});

	it('draws the bars in the same card as Chart', () => {
		const { container } = render(<Gantt data={data} />);
		expect(container.querySelector('svg')!.parentElement).toHaveClass('rounded-lg', 'border-border', 'bg-surface', 'p-4');
	});

	it('shows the empty message and says why when no record can be drawn', () => {
		const messages = reports(() => render(<Gantt data={[{ row: 'A', start: 'x', end: 1 }, { start: 0, end: 1 }, { row: null, start: 0, end: 1 }]} />));
		expect(screen.getByText('No data')).toBeInTheDocument();
		expect(messages.some(m => m.includes('3 of 3 records are not drawn') && m.includes('record 0') && m.includes('"start" is not a number'))).toBe(true);
	});

	it('draws nothing and reports data that is not a list', () => {
		const messages = reports(() => render(<Gantt data={{ row: 'A' } as never} />));
		expect(screen.getByText('No data')).toBeInTheDocument();
		expect(messages.some(m => m.includes('data must be a list'))).toBe(true);
	});
});

describe('Gantt rows and bars', () => {
	it('draws one labelled row per name, in order of first appearance, with an accessible name', () => {
		const { container } = render(<Gantt data={[...data, { row: 'Build', start: 50, end: 60 }]} ariaLabel="Stages" />);
		expect(screen.getByRole('group', { name: 'Stages' })).toBeInTheDocument();
		expect(Array.from(container.querySelectorAll('[data-row]')).map(r => r.getAttribute('data-row'))).toStrictEqual(['Build', 'Test']);
		expect(bars(container, 'solid')).toHaveLength(3);
	});

	it('uses a default accessible name', () => {
		render(<Gantt data={data} />);
		expect(screen.getByRole('group', { name: 'Bars on a shared axis' })).toBeInTheDocument();
	});

	it('reads the fields named by rowKey, startKey and endKey', () => {
		const { container } = render(<Gantt data={[{ stage: 'S', from: 0, to: 50 }]} rowKey="stage" startKey="from" endKey="to" max={100} {...GEOMETRY} />);
		expect(screen.getByText('S')).toBeInTheDocument();
		expect(attrs(bars(container, 'solid')[0]!, ['x', 'width'])).toStrictEqual(['100', '150']);
	});

	it('reads numeric strings and a numeric row name', () => {
		const { container } = render(<Gantt data={[{ row: 7, start: '0', end: '20' }]} max={20} {...GEOMETRY} />);
		expect(screen.getByText('7')).toBeInTheDocument();
		expect(attrs(bars(container, 'solid')[0]!, ['width'])).toStrictEqual(['300']);
	});

	it('does not read null, an empty text, a boolean, a list or a date as 0: the record is skipped and reported', () => {
		const odd = [null, '', false, [], new Date(0), '  '];
		for (const value of odd) {
			resetReportedMessages();
			let container!: HTMLElement;
			const messages = reports(() => {
				({ container } = render(
					<Gantt
						data={[
							{ row: 'R', start: 0, end: value },
							{ row: 'R', start: 1, end: 2 },
						]}
					/>
				));
			});
			expect(bars(container, 'solid'), `end: ${String(value)}`).toHaveLength(1);
			expect(messages.some(m => m.includes('1 of 2 records are not drawn') && m.includes('"end" is not a number'))).toBe(true);
			container.remove();
		}
	});

	it('says to give the timestamp when a Date is received', () => {
		const messages = reports(() => render(<Gantt data={[{ row: 'R', start: new Date(0), end: 5 }]} />));
		expect(messages.some(m => m.includes('give its timestamp'))).toBe(true);
	});

	it('places bars proportionally on the axis and clamps them inside it', () => {
		const { container } = render(
			<Gantt
				data={[
					{ row: 'R', start: 0, end: 50 },
					{ row: 'R', start: -20, end: 500 },
				]}
				max={100}
				{...GEOMETRY}
			/>
		);
		const [half, wide] = bars(container, 'solid');
		expect(attrs(half!, ['x', 'width'])).toStrictEqual(['100', '150']);
		expect(attrs(wide!, ['x', 'width'])).toStrictEqual(['100', '300']);
	});

	it('starts the axis at min', () => {
		const { container } = render(<Gantt data={[{ row: 'R', start: 10, end: 20 }]} min={10} max={20} {...GEOMETRY} />);
		expect(attrs(bars(container, 'solid')[0]!, ['x', 'width'])).toStrictEqual(['100', '300']);
	});

	it('derives the axis end from the largest bar when max is not given', () => {
		const { container } = render(<Gantt data={[{ row: 'R', start: 0, end: 20 }]} {...GEOMETRY} />);
		expect(attrs(bars(container, 'solid')[0]!, ['width'])).toStrictEqual(['300']);
	});

	it('gives a bar of zero length a width of 2', () => {
		const { container } = render(<Gantt data={[{ row: 'R', start: 5, end: 5 }]} max={100} />);
		expect(bars(container, 'solid')[0]!.getAttribute('width')).toBe('2');
	});

	it('draws an outline bar dashed, without end text, behind the solid ones', () => {
		const { container } = render(
			<Gantt
				data={[
					{ row: 'R', start: 0, end: 80, variant: 'outline', endText: 'ignored' },
					{ row: 'R', start: 0, end: 30, endText: '30' },
				]}
				max={100}
			/>
		);
		const outline = bars(container, 'outline');
		expect(outline).toHaveLength(1);
		expect(outline[0]!.getAttribute('stroke-dasharray')).toBe('4 3');
		expect(screen.queryByText('ignored')).toBeNull();
		expect(screen.getByText('30')).toBeInTheDocument();
		expect(bars(container, 'solid')).toHaveLength(1);
	});

	it('marks a danger bar with the danger colour, a cross hidden from a screen reader and the end text', () => {
		const { container } = render(<Gantt data={data} />);
		const [ok, bad] = bars(container, 'solid');
		expect(bad!.getAttribute('fill')).toBe('var(--color-danger)');
		expect(ok!.getAttribute('fill')).not.toBe('var(--color-danger)');
		const cross = container.querySelectorAll('[data-mark="cross"]');
		expect(cross).toHaveLength(1);
		expect(cross[0]).toHaveAttribute('aria-hidden', 'true');
		expect(screen.getByText('failed')).toHaveClass('fill-danger');
		expect(screen.getByText('40 s')).toHaveClass('fill-content');
	});

	it('colours a bar with its color, the first palette colour by default, and ignores color on a danger bar', () => {
		const { container } = render(
			<Gantt
				data={[
					{ row: 'R', start: 0, end: 5, color: 'rgb(1, 2, 3)' },
					{ row: 'R', start: 5, end: 9 },
					{ row: 'R', start: 9, end: 12, tone: 'danger', color: 'rgb(1, 2, 3)' },
					{ row: 'R', start: 12, end: 14, color: '' },
				]}
			/>
		);
		const fills = bars(container, 'solid').map(b => b.getAttribute('fill'));
		expect(fills[0]).toBe('rgb(1, 2, 3)');
		expect(fills[1]).toBe('var(--color-primary-solid)');
		expect(fills[2]).toBe('var(--color-danger)');
		expect(fills[3]).toBe('var(--color-primary-solid)');
	});

	it('writes one end text per row, from the bar that ends last, and says when another one is dropped', () => {
		let messages: string[] = [];
		messages = reports(() =>
			render(
				<Gantt
					data={[
						{ row: 'R', start: 0, end: 90, endText: 'late' },
						{ row: 'R', start: 0, end: 10, endText: 'early' },
					]}
					max={100}
					{...GEOMETRY}
				/>
			)
		);
		expect(screen.queryByText('early')).toBeNull();
		expect(Number(screen.getByText('late').getAttribute('x'))).toBe(100 + 0.9 * 300 + 8);
		expect(messages.some(m => m.includes('1 endText values are not drawn'))).toBe(true);
	});

	it('puts the cross only where the closing bar of the row is danger', () => {
		const { container } = render(
			<Gantt
				data={[
					{ row: 'R', start: 0, end: 90 },
					{ row: 'R', start: 0, end: 10, tone: 'danger' },
				]}
			/>
		);
		expect(container.querySelectorAll('[data-mark="cross"]')).toHaveLength(0);
		expect(bars(container, 'solid')[1]!.getAttribute('fill')).toBe('var(--color-danger)');
	});

	it('cuts a long row name and keeps the whole name in the accessible name of the row', () => {
		const long = 'A very long stage name that cannot fit';
		const { container } = render(<Gantt data={[{ row: long, start: 0, end: 5 }]} labelWidth={100} />);
		const label = container.querySelector('[data-row] text')!;
		expect(label.textContent!.endsWith('…')).toBe(true);
		expect(label.textContent!.length).toBeLessThan(long.length);
		expect(container.querySelector('[data-row]')!.getAttribute('aria-label')!.startsWith(`${long}:`)).toBe(true);
	});

	it('reports an unknown variant or tone and draws a default solid bar', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(<Gantt data={[{ row: 'R', start: 0, end: 5, tone: 'warn' }]} />));
		});
		expect(bars(container, 'solid')[0]!.getAttribute('fill')).toBe('var(--color-primary-solid)');
		expect(messages.some(m => m.includes('unknown tone "warn"'))).toBe(true);
	});
});

describe('Gantt keyboard and tooltip', () => {
	it('names each row with its spans, formatted, and makes it a focus stop', () => {
		const { container } = render(<Gantt data={data} formatValue={v => `${v} s`} />);
		const rows = Array.from(container.querySelectorAll('[data-row]'));
		expect(rows[0]!.getAttribute('aria-label')).toBe('Build: 0 s to 40 s: Build took 40 s');
		expect(rows[1]!.getAttribute('aria-label')).toBe('Test: 40 s to 100 s (failed)');
		expect(rows.every(r => r.getAttribute('tabindex') === '0')).toBe(true);
	});

	it('names an outline span as a reference', () => {
		const { container } = render(<Gantt data={[{ row: 'R', start: 0, end: 8, variant: 'outline' }]} />);
		expect(container.querySelector('[data-row]')!.getAttribute('aria-label')).toBe('R: Reference 0 to 8');
	});

	it('opens a tooltip on hover and on focus, described by the row, and closes it when the pointer leaves', () => {
		const { container } = render(<Gantt data={data} formatValue={v => `${v} s`} />);
		const row = container.querySelector('[data-row="Test"]')!;
		fireEvent.mouseMove(row, { clientX: 10, clientY: 10 });
		const tip = screen.getByRole('tooltip');
		expect(tip).toHaveTextContent('Test');
		expect(tip).toHaveTextContent('40 s to 100 s (failed)');
		expect(row.getAttribute('aria-describedby')).toBe(tip.id);
		fireEvent.mouseLeave(container.firstElementChild!);
		expect(screen.queryByRole('tooltip')).toBeNull();
		fireEvent.focus(row);
		expect(screen.getByRole('tooltip')).toHaveTextContent('Test');
		fireEvent.blur(row);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});
});

describe('Gantt axis and size', () => {
	it('draws labelled ticks and skips the ones that are not finite, saying so', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(
				<Gantt
					data={data}
					ticks={[
						{ value: 0, label: '0 s' },
						{ value: 50, label: '50 s' },
						{ value: Number.NaN, label: 'bad' },
					]}
					max={100}
				/>
			));
		});
		expect(screen.getByText('0 s')).toBeInTheDocument();
		expect(screen.getByText('50 s')).toBeInTheDocument();
		expect(screen.queryByText('bad')).toBeNull();
		expect(container.querySelectorAll('svg > g > line')).toHaveLength(2);
		expect(messages.some(m => m.includes('1 of 3 ticks'))).toBe(true);
	});

	it('draws at the width given, and sizes the height from the row height and count', () => {
		const { container } = render(<Gantt data={[...data, { row: 'Deploy', start: 0, end: 1 }]} width={700} rowHeight={20} />);
		const svg = container.querySelector('svg')!;
		expect(svg.getAttribute('width')).toBe('700');
		expect(svg.getAttribute('height')).toBe(String(8 + 3 * 20 + 30));
	});

	it('follows the width of its box when no width is given, never under the room the bars need', () => {
		const { container } = render(<Gantt data={data} />);
		// jsdom measures 0: the drawing takes its least width, labelWidth 160 + endRoom 96 + 80 for the bars.
		expect(container.querySelector('svg')!.getAttribute('width')).toBe('336');
	});

	it('reports a width that leaves no room for the bars', () => {
		const messages = reports(() => render(<Gantt data={data} width={200} />));
		expect(messages.some(m => m.includes('leaves no room for the bars'))).toBe(true);
	});

	it('survives odd values: non-finite records are dropped and an inverted axis does not break', () => {
		let container!: HTMLElement;
		reports(() => {
			({ container } = render(
				<Gantt
					data={[
						{ row: 'R', start: Number.NaN, end: 4 },
						{ row: 'R', start: 0, end: Number.POSITIVE_INFINITY },
						{ row: 'R', start: 1, end: 2 },
					]}
					max={0}
					min={5}
					width={10}
				/>
			));
		});
		expect(bars(container, 'solid')).toHaveLength(1);
		expect(container.innerHTML).not.toContain('NaN');
	});

	it('reports a min, max or width that is not a finite number and uses the default', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(<Gantt data={[{ row: 'R', start: 0, end: 10 }]} min={Number.NaN} max={Number.POSITIVE_INFINITY} width={Number.NaN} />));
		});
		expect(container.innerHTML).not.toContain('NaN');
		expect(messages.some(m => m.includes('min must be a finite number'))).toBe(true);
		expect(messages.some(m => m.includes('max must be a finite number'))).toBe(true);
		expect(messages.some(m => m.includes('width must be a positive number'))).toBe(true);
	});
});
