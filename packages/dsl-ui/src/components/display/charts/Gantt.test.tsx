import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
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
		expect(label.textContent!.endsWith('\u2026')).toBe(true);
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

const three: GanttData = [
	{ row: 'Build', start: 0, end: 40 },
	{ row: 'Test', start: 40, end: 80 },
	{ row: 'Ship', start: 80, end: 100 },
];
const rowEl = (c: HTMLElement, name: string) => c.querySelector(`[data-row="${name}"]`)!;

describe('Gantt selectable rows', () => {
	it('changes nothing without onSelect: no button, no aria-pressed, the same focus stops, no tint', () => {
		const { container } = render(<Gantt data={three} selected="Test" />);
		const rows = Array.from(container.querySelectorAll('[data-row]'));
		expect(screen.queryAllByRole('button')).toHaveLength(0);
		expect(rows.every(r => !r.hasAttribute('aria-pressed') && r.getAttribute('tabindex') === '0' && r.getAttribute('role') === 'img')).toBe(true);
	});

	it('makes each row a button named like before, with aria-pressed only on the selected one', () => {
		const { container } = render(<Gantt data={three} onSelect={() => undefined} selected="Test" />);
		expect(screen.getAllByRole('button')).toHaveLength(3);
		expect(rowEl(container, 'Build').getAttribute('aria-label')).toBe('Build: 0 to 40');
		expect(rows(container).map(r => r.getAttribute('aria-pressed'))).toStrictEqual(['false', 'true', 'false']);
		expect(rows(container).every(r => r.getAttribute('tabindex') === '0')).toBe(true);
	});

	it('tints the selected row with a token, and only that one, with or without onSelect', () => {
		const a = render(<Gantt data={three} onSelect={() => undefined} selected="Ship" />);
		const tint = a.container.querySelectorAll('[data-selected]');
		expect(tint).toHaveLength(1);
		expect(tint[0]!.parentElement).toBe(rowEl(a.container, 'Ship'));
		expect(tint[0]!.getAttribute('class')).toContain('fill-primary/15');
		a.unmount();
		const b = render(<Gantt data={three} selected="Ship" />);
		expect(b.container.querySelectorAll('[data-selected]')).toHaveLength(1);
		expect(rowEl(b.container, 'Ship')).toHaveAttribute('aria-current', 'true');
		expect(rowEl(b.container, 'Build')).not.toHaveAttribute('aria-current');
	});

	it('calls onSelect with the row name on click, Enter and Space, and no other key', () => {
		const onSelect = vi.fn();
		const { container } = render(<Gantt data={three} onSelect={onSelect} />);
		fireEvent.click(rowEl(container, 'Build'));
		fireEvent.keyDown(rowEl(container, 'Test'), { key: 'Enter' });
		const space = fireEvent.keyDown(rowEl(container, 'Ship'), { key: ' ' });
		fireEvent.keyDown(rowEl(container, 'Ship'), { key: 'a' });
		expect(onSelect.mock.calls).toStrictEqual([['Build'], ['Test'], ['Ship']]);
		// Space must not scroll the page.
		expect(space).toBe(false);
	});

	it('moves the focus between rows with the arrow keys, Home and End, and stops at the ends', () => {
		const { container } = render(<Gantt data={three} onSelect={() => undefined} />);
		const focused = () => (document.activeElement as Element).getAttribute('data-row');
		(rowEl(container, 'Build') as unknown as SVGElement).focus();
		expect(focused()).toBe('Build');
		fireEvent.keyDown(rowEl(container, 'Build'), { key: 'ArrowDown' });
		expect(focused()).toBe('Test');
		fireEvent.keyDown(rowEl(container, 'Test'), { key: 'ArrowDown' });
		expect(focused()).toBe('Ship');
		fireEvent.keyDown(rowEl(container, 'Ship'), { key: 'ArrowDown' });
		expect(focused()).toBe('Ship');
		fireEvent.keyDown(rowEl(container, 'Ship'), { key: 'ArrowUp' });
		expect(focused()).toBe('Test');
		fireEvent.keyDown(rowEl(container, 'Test'), { key: 'Home' });
		expect(focused()).toBe('Build');
		fireEvent.keyDown(rowEl(container, 'Build'), { key: 'End' });
		expect(focused()).toBe('Ship');
		fireEvent.keyDown(rowEl(container, 'Ship'), { key: 'ArrowUp' });
		fireEvent.keyDown(rowEl(container, 'Test'), { key: 'ArrowUp' });
		fireEvent.keyDown(rowEl(container, 'Build'), { key: 'ArrowUp' });
		expect(focused()).toBe('Build');
	});

	it('is controlled by selected: a click asks, the host decides', () => {
		const onSelect = vi.fn();
		const { container, rerender } = render(<Gantt data={three} onSelect={onSelect} selected="Build" />);
		fireEvent.click(rowEl(container, 'Test'));
		expect(onSelect).toHaveBeenCalledWith('Test');
		expect(rowEl(container, 'Build')).toHaveAttribute('aria-pressed', 'true');
		expect(rowEl(container, 'Test')).toHaveAttribute('aria-pressed', 'false');
		rerender(<Gantt data={three} onSelect={onSelect} selected="Test" />);
		expect(rowEl(container, 'Test')).toHaveAttribute('aria-pressed', 'true');
		expect(rowEl(container, 'Build')).toHaveAttribute('aria-pressed', 'false');
	});

	it('keeps its own selection from defaultSelected and follows the clicks when selected is not given', () => {
		const onSelect = vi.fn();
		const { container } = render(<Gantt data={three} onSelect={onSelect} defaultSelected="Build" />);
		expect(rowEl(container, 'Build')).toHaveAttribute('aria-pressed', 'true');
		fireEvent.click(rowEl(container, 'Ship'));
		expect(onSelect).toHaveBeenCalledWith('Ship');
		expect(rowEl(container, 'Ship')).toHaveAttribute('aria-pressed', 'true');
		expect(rowEl(container, 'Build')).toHaveAttribute('aria-pressed', 'false');
	});

	it('reports a selected row that does not exist, and a onSelect that is not a function, and still draws', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(<Gantt data={three} selected="Nope" onSelect={'go' as never} />));
		});
		expect(container.querySelectorAll('[data-selected]')).toHaveLength(0);
		expect(messages.some(m => m.includes('selected "Nope"') && m.includes('Build, Test, Ship'))).toBe(true);
		expect(messages.some(m => m.includes('onSelect must be a function'))).toBe(true);
		expect(screen.queryAllByRole('button')).toHaveLength(0);
	});
});

const rows = (c: HTMLElement) => Array.from(c.querySelectorAll('[data-row]'));

describe('Gantt status icon', () => {
	const withStatus: Array<Record<string, unknown>> = [
		{ row: 'Build', start: 0, end: 40, state: 'check', stateText: 'Succeeded' },
		{ row: 'Test', start: 40, end: 80, state: 'x', stateText: 'Failed' },
		{ row: 'Ship', start: 80, end: 100 },
	];

	it('draws no icon without statusKey, even when the records carry the field', () => {
		const { container } = render(<Gantt data={withStatus} />);
		expect(container.querySelectorAll('[data-mark="status"]')).toHaveLength(0);
	});

	it('draws the named icon before the label, hidden from a screen reader, only on the rows that have one', () => {
		const { container } = render(<Gantt data={withStatus} statusKey="state" />);
		const marks = container.querySelectorAll('[data-mark="status"]');
		expect(marks).toHaveLength(2);
		expect(marks[0]).toHaveAttribute('aria-hidden', 'true');
		expect(marks[0]!.parentElement).toBe(rowEl(container, 'Build'));
		expect(marks[0]!.querySelector('svg')).not.toBeNull();
		expect(rowEl(container, 'Ship').querySelector('[data-mark="status"]')).toBeNull();
	});

	it('puts the status text in the accessible name of the row, only with statusLabelKey', () => {
		const a = render(<Gantt data={withStatus} statusKey="state" statusLabelKey="stateText" />);
		expect(rowEl(a.container, 'Test').getAttribute('aria-label')).toBe('Test (Failed): 40 to 80');
		expect(rowEl(a.container, 'Ship').getAttribute('aria-label')).toBe('Ship: 80 to 100');
		a.unmount();
		const b = render(<Gantt data={withStatus} statusKey="state" />);
		expect(rowEl(b.container, 'Test').getAttribute('aria-label')).toBe('Test: 40 to 80');
	});

	it('keeps the label readable: the text moves right of the icon only on a row that has one', () => {
		const { container } = render(<Gantt data={withStatus} statusKey="state" {...GEOMETRY} />);
		const x = (name: string) => Number(rowEl(container, name).querySelector('text')!.getAttribute('x'));
		expect(x('Build')).toBe(x('Ship'));
	});

	it('reports an unknown icon name once, draws no icon for it, and keeps the row', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(<Gantt data={[{ row: 'A', start: 0, end: 1, s: 'banana' }, { row: 'B', start: 0, end: 1, s: 'banana' }]} statusKey="s" />));
		});
		expect(container.querySelectorAll('[data-mark="status"]')).toHaveLength(0);
		expect(messages.filter(m => m.includes('unknown icon "banana"'))).toHaveLength(1);
		expect(container.querySelectorAll('[data-row]')).toHaveLength(2);
	});

	it('reports a status field that is not a text, and a statusKey that is not a text', () => {
		const messages = reports(() => render(<Gantt data={[{ row: 'A', start: 0, end: 1, s: 4 }]} statusKey="s" statusLabelKey={3 as never} />));
		expect(messages.some(m => m.includes('"s" is not an icon name') && m.includes('4'))).toBe(true);
		expect(messages.some(m => m.includes('statusLabelKey must be a text'))).toBe(true);
	});
});

describe('Gantt span tooltip', () => {
	const tipped: Array<Record<string, unknown>> = [
		{ row: 'Build', start: 0, end: 40, tip: 'Cache miss, 3 retries' },
		{ row: 'Build', start: 40, end: 50, tip: 'Second span' },
		{ row: 'Test', start: 50, end: 90 },
	];

	it('adds the tooltipKey text of each span under its own line in the tooltip, and in the accessible name', () => {
		const { container } = render(<Gantt data={tipped} tooltipKey="tip" />);
		fireEvent.mouseMove(rowEl(container, 'Build'), { clientX: 10, clientY: 10 });
		const lines = Array.from(screen.getByRole('tooltip').children).map(l => l.textContent);
		expect(lines).toStrictEqual(['Build', '0 to 40', 'Cache miss, 3 retries', '40 to 50', 'Second span']);
		expect(rowEl(container, 'Build').getAttribute('aria-label')).toBe('Build: 0 to 40: Cache miss, 3 retries; 40 to 50: Second span');
	});

	it('shows nothing more without tooltipKey, and for a span without text', () => {
		const a = render(<Gantt data={tipped} />);
		fireEvent.mouseMove(rowEl(a.container, 'Build'), { clientX: 10, clientY: 10 });
		expect(Array.from(screen.getByRole('tooltip').children).map(l => l.textContent)).toStrictEqual(['Build', '0 to 40', '40 to 50']);
		a.unmount();
		const b = render(<Gantt data={tipped} tooltipKey="tip" />);
		fireEvent.mouseMove(rowEl(b.container, 'Test'), { clientX: 10, clientY: 10 });
		expect(Array.from(screen.getByRole('tooltip').children).map(l => l.textContent)).toStrictEqual(['Test', '50 to 90']);
	});

	it('keeps the title field as a line next to the tooltipKey text, and never writes a native title attribute', () => {
		const { container } = render(<Gantt data={[{ row: 'R', start: 0, end: 5, title: 'T', tip: 'More' }]} tooltipKey="tip" />);
		fireEvent.mouseMove(rowEl(container, 'R'), { clientX: 10, clientY: 10 });
		expect(Array.from(screen.getByRole('tooltip').children).map(l => l.textContent)).toStrictEqual(['R', '0 to 5: T', 'More']);
		expect(container.querySelector('[title]')).toBeNull();
		expect(document.querySelector('[title]')).toBeNull();
	});

	it('reports a tooltipKey that is not a text, and a tooltip field that is not a text', () => {
		const messages = reports(() => render(<Gantt data={[{ row: 'R', start: 0, end: 5, tip: { a: 1 } }]} tooltipKey="tip" />));
		expect(messages.some(m => m.includes('"tip" is not a text'))).toBe(true);
		const more = reports(() => render(<Gantt data={three} tooltipKey={5 as never} />));
		expect(more.some(m => m.includes('tooltipKey must be a text'))).toBe(true);
	});
});

describe('Gantt now anchor', () => {
	const now = (c: HTMLElement) => c.querySelector('[data-mark="now"]');

	it('draws nothing without now', () => {
		const { container } = render(<Gantt data={three} />);
		expect(now(container)).toBeNull();
	});

	it('draws a thin vertical line named "Now" at its place on the axis, over the rows', () => {
		const { container } = render(<Gantt data={three} max={100} now={50} {...GEOMETRY} />);
		const mark = now(container)!;
		expect(mark).toHaveAttribute('role', 'img');
		expect(mark).toHaveAttribute('aria-label', 'Now');
		const line = mark.querySelector('line')!;
		expect(attrs(line, ['x1', 'x2'])).toStrictEqual(['250', '250']);
		expect(screen.getByRole('img', { name: 'Now' })).toBe(mark);
		expect(Number(line.getAttribute('stroke-width'))).toBeLessThanOrEqual(2);
	});

	it('draws it on both edges of the axis, and not just outside, reporting once', () => {
		const a = render(<Gantt data={three} min={10} max={100} now={10} {...GEOMETRY} />);
		expect(now(a.container)!.querySelector('line')!.getAttribute('x1')).toBe('100');
		a.unmount();
		const b = render(<Gantt data={three} min={10} max={100} now={100} {...GEOMETRY} />);
		expect(now(b.container)!.querySelector('line')!.getAttribute('x1')).toBe('400');
		b.unmount();
		for (const out of [9.99, 100.01]) {
			resetReportedMessages();
			let container!: HTMLElement;
			const messages = reports(() => {
				({ container } = render(<Gantt data={three} min={10} max={100} now={out} />));
			});
			expect(now(container), `now ${out}`).toBeNull();
			expect(messages.some(m => m.includes('now') && m.includes('outside') && m.includes('10') && m.includes('100'))).toBe(true);
			container.remove();
		}
	});

	it('reports a now that is not a finite number and draws nothing', () => {
		for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, '50' as never]) {
			resetReportedMessages();
			let container!: HTMLElement;
			const messages = reports(() => {
				({ container } = render(<Gantt data={three} now={bad} />));
			});
			expect(now(container)).toBeNull();
			expect(messages.some(m => m.includes('now must be a finite number'))).toBe(true);
			container.remove();
		}
	});
});

describe('Gantt row cap', () => {
	const many: GanttData = ['A', 'B', 'C', 'D', 'E'].map((row, i) => ({ row, start: i, end: i + 1 }));
	const names = (c: HTMLElement) => rows(c).map(r => r.getAttribute('data-row'));

	it('shows every row and no button by default', () => {
		const { container } = render(<Gantt data={many} />);
		expect(names(container)).toStrictEqual(['A', 'B', 'C', 'D', 'E']);
		expect(screen.queryByRole('button')).toBeNull();
		expect(screen.queryByRole('status')).toBeNull();
	});

	it('shows the first maxRows rows and a button that says how many are hidden, collapsed', () => {
		const { container } = render(<Gantt data={many} maxRows={2} />);
		expect(names(container)).toStrictEqual(['A', 'B']);
		const button = screen.getByRole('button', { name: 'Show 3 more' });
		expect(button).toHaveAttribute('aria-expanded', 'false');
		expect(screen.getByRole('status')).toHaveTextContent('Showing 2 of 5 rows');
	});

	it('expands to every row and offers to show fewer, announcing both', () => {
		const { container } = render(<Gantt data={many} maxRows={2} />);
		fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }));
		expect(names(container)).toStrictEqual(['A', 'B', 'C', 'D', 'E']);
		const button = screen.getByRole('button', { name: 'Show fewer' });
		expect(button).toHaveAttribute('aria-expanded', 'true');
		expect(screen.getByRole('status')).toHaveTextContent('Showing all 5 rows');
		fireEvent.click(button);
		expect(names(container)).toStrictEqual(['A', 'B']);
		expect(screen.getByRole('button', { name: 'Show 3 more' })).toHaveAttribute('aria-expanded', 'false');
	});

	it('sizes the drawing to the rows shown', () => {
		const { container } = render(<Gantt data={many} maxRows={2} rowHeight={20} />);
		expect(container.querySelector('svg')!.getAttribute('height')).toBe(String(8 + 2 * 20 + 30));
	});

	it('has no button when the cap is not under the row count (equal, or larger)', () => {
		for (const cap of [5, 9]) {
			const { container, unmount } = render(<Gantt data={many} maxRows={cap} />);
			expect(names(container)).toHaveLength(5);
			expect(screen.queryByRole('button')).toBeNull();
			unmount();
		}
	});

	it('reports a maxRows that is not a positive whole number and shows every row', () => {
		for (const bad of [0, -2, 1.5, Number.NaN, '3' as never]) {
			resetReportedMessages();
			let container!: HTMLElement;
			const messages = reports(() => {
				({ container } = render(<Gantt data={many} maxRows={bad} />));
			});
			expect(names(container), `maxRows ${String(bad)}`).toHaveLength(5);
			expect(screen.queryByRole('button')).toBeNull();
			expect(messages.some(m => m.includes('maxRows must be a positive whole number'))).toBe(true);
			container.remove();
		}
	});

	it('keeps the arrow keys inside the rows shown', () => {
		const { container } = render(<Gantt data={many} maxRows={2} onSelect={() => undefined} />);
		(rowEl(container, 'B') as unknown as SVGElement).focus();
		fireEvent.keyDown(rowEl(container, 'B'), { key: 'ArrowDown' });
		expect((document.activeElement as Element).getAttribute('data-row')).toBe('B');
	});
});
