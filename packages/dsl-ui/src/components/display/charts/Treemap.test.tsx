import { fireEvent, render, screen } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
import { CHART_PALETTE } from './chartFormat.js';
import { fitTreemapLabel, layoutTreemap, Treemap, TREEMAP_TINT, type TreemapData } from './Treemap.js';

const identity = (n: number): number => n;
const area = (b: { w: number; h: number }): number => b.w * b.h;

beforeEach(() => resetReportedMessages());

function reports(run: () => void): string[] {
	const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	run();
	const messages = [...error.mock.calls, ...warn.mock.calls].map(call => String(call[0]));
	error.mockRestore();
	warn.mockRestore();
	return messages;
}

describe('layoutTreemap', () => {
	it('returns nothing for no item and the whole rectangle for one', () => {
		expect(layoutTreemap([], identity, 0, 0, 100, 50)).toStrictEqual([]);
		expect(layoutTreemap([{ id: 'a', value: 3 }], identity, 5, 6, 100, 50)).toStrictEqual([{ id: 'a', x: 5, y: 6, w: 100, h: 50 }]);
	});

	it('splits a wide rectangle left to right in proportion to the weights', () => {
		const [a, b] = layoutTreemap(
			[
				{ id: 'a', value: 1 },
				{ id: 'b', value: 3 },
			],
			identity,
			0,
			0,
			200,
			100
		);
		expect(a).toStrictEqual({ id: 'a', x: 0, y: 0, w: 50, h: 100 });
		expect(b).toStrictEqual({ id: 'b', x: 50, y: 0, w: 150, h: 100 });
	});

	it('splits a tall rectangle top to bottom', () => {
		const [a, b] = layoutTreemap(
			[
				{ id: 'a', value: 1 },
				{ id: 'b', value: 1 },
			],
			identity,
			0,
			0,
			100,
			200
		);
		expect(a).toStrictEqual({ id: 'a', x: 0, y: 0, w: 100, h: 100 });
		expect(b).toStrictEqual({ id: 'b', x: 0, y: 100, w: 100, h: 100 });
	});

	it('fills the rectangle exactly and gives each item an area proportional to its weight', () => {
		const items = [
			{ id: 'a', value: 4 },
			{ id: 'b', value: 3 },
			{ id: 'c', value: 2 },
			{ id: 'd', value: 1 },
		];
		const boxes = layoutTreemap(items, identity, 0, 0, 300, 200);
		expect(boxes.map(b => b.id)).toStrictEqual(['a', 'b', 'c', 'd']);
		expect(boxes.reduce((s, b) => s + area(b), 0)).toBeCloseTo(60000);
		boxes.forEach((b, i) => expect(area(b)).toBeCloseTo((items[i]!.value / 10) * 60000));
	});

	it('applies the weight function to the values', () => {
		const [a, b] = layoutTreemap(
			[
				{ id: 'a', value: 1 },
				{ id: 'b', value: 4 },
			],
			Math.sqrt,
			0,
			0,
			300,
			100
		);
		expect(a!.w).toBeCloseTo(100);
		expect(b!.w).toBeCloseTo(200);
	});

	it('skips items whose value is zero, negative or not finite', () => {
		const boxes = layoutTreemap(
			[
				{ id: 'z', value: 0 },
				{ id: 'n', value: -1 },
				{ id: 'x', value: Number.NaN },
				{ id: 'i', value: Number.POSITIVE_INFINITY },
				{ id: 'ok', value: 2 },
			],
			identity,
			0,
			0,
			10,
			10
		);
		expect(boxes.map(b => b.id)).toStrictEqual(['ok']);
	});

	it('skips items whose weight is not a positive finite number, instead of writing NaN', () => {
		const boxes = layoutTreemap(
			[
				{ id: 'log1', value: 1 },
				{ id: 'ok', value: 8 },
				{ id: 'ok2', value: 8 },
			],
			Math.log,
			0,
			0,
			100,
			100
		);
		expect(boxes.map(b => b.id)).toStrictEqual(['ok', 'ok2']);
		expect(JSON.stringify(boxes)).not.toContain('null');
	});

	it('does not overflow when the weights are huge', () => {
		const boxes = layoutTreemap(
			[
				{ id: 'a', value: 1e308 },
				{ id: 'b', value: 1e308 },
			],
			identity,
			0,
			0,
			100,
			100
		);
		expect(boxes.map(b => b.w + b.h)).toStrictEqual([150, 150]);
	});
});

describe('fitTreemapLabel', () => {
	it('keeps a label that fits, cuts one that does not, and empties it when nothing fits', () => {
		expect(fitTreemapLabel('abc', 100)).toBe('abc');
		expect(fitTreemapLabel('abcdefghijklmnop', 100)).toBe('abcdefghij\u2026');
		expect(fitTreemapLabel('abcdefghijklmnop', 30)).toBe('');
	});
	it('keeps a label whose length equals the room', () => {
		expect(fitTreemapLabel('abcdef', 16 + 6 * 7)).toBe('abcdef');
	});
});

// The ink is text-content over the colour tinted onto the surface: every palette colour must keep it readable in both themes.
describe('contrast of the box text on the tinted palette colours', () => {
	const css = readFileSync(resolve(__dirname, '../../../theme.css'), 'utf8');
	const bodyOf = (selector: RegExp): string => {
		const match = selector.exec(css);
		if (!match) {
			throw new Error(`theme.css has no rule matching ${String(selector)}`);
		}
		return css.slice(match.index, css.indexOf('}', match.index));
	};
	const rgb = (body: string, name: string): [number, number, number] => {
		const match = new RegExp(`${name}\\s*:\\s*#([0-9a-fA-F]{6})\\s*;`).exec(body);
		if (!match) {
			throw new Error(`${name} is not a 6-digit hex in theme.css`);
		}
		return [0, 2, 4].map(i => parseInt(match[1]!.slice(i, i + 2), 16)) as [number, number, number];
	};
	const luminance = (c: [number, number, number]): number => {
		const [r, g, b] = c.map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
	};
	const ratio = (a: [number, number, number], b: [number, number, number]): number => {
		const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
		return (hi! + 0.05) / (lo! + 0.05);
	};

	it.each(CHART_PALETTE.flatMap(colour => [['light', /:root/, colour] as const, ['dark', /\.dark/, colour] as const]))('keeps %s text readable (4.5:1) on %s... %s', (_theme, selector, colour) => {
		const token = /^var\((--[\w-]+)\)$/.exec(colour)![1]!;
		const body = bodyOf(selector);
		const surface = rgb(body, '--color-surface');
		const accent = rgb(body, token);
		const blended = surface.map((v, i) => Math.round(accent[i]! * TREEMAP_TINT + v * (1 - TREEMAP_TINT))) as [number, number, number];
		expect(ratio(rgb(body, '--color-content'), blended)).toBeGreaterThanOrEqual(4.5);
	});
});

const data: TreemapData = [
	{ label: 'Alpha', value: 90 },
	{ label: 'Beta', value: 10, color: 'rgb(1, 2, 3)', title: 'Custom title' },
	{ label: 'Gamma', value: 0 },
];
const boxEl = (c: HTMLElement, label: string) => c.querySelector(`[data-box="${label}"]`)!;
const fillOf = (c: HTMLElement, label: string) => boxEl(c, label).querySelector('rect')!.getAttribute('fill');

describe('Treemap states', () => {
	it('shows a skeleton while the data is undefined', () => {
		const { container } = render(<Treemap data={undefined} />);
		expect(screen.getByRole('status')).toBeInTheDocument();
		expect(container.querySelector('svg')).toBeNull();
	});

	it('shows the empty message for an empty array, in the card look of Chart', () => {
		render(<Treemap data={[]} emptyMessage="Nothing here" />);
		expect(screen.getByText('Nothing here')).toHaveClass('rounded-lg', 'border-border', 'bg-surface');
	});

	it('shows the empty message and says why when no record can be drawn', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(
				<Treemap
					data={[
						{ label: 'Z', value: 0 },
						{ label: 'N', value: 'x' },
					]}
				/>
			));
		});
		expect(screen.getByText('No data')).toBeInTheDocument();
		expect(container.querySelector('svg')).toBeNull();
		expect(messages.some(m => m.includes('2 of 2 records get no box') && m.includes('record 0 has 0 in "value"'))).toBe(true);
	});

	it('draws nothing and reports data that is not a list', () => {
		const messages = reports(() => render(<Treemap data={{ label: 'A' } as never} />));
		expect(screen.getByText('No data')).toBeInTheDocument();
		expect(messages.some(m => m.includes('data must be a list'))).toBe(true);
	});
});

describe('Treemap', () => {
	it('draws one box per drawable record, in order', () => {
		const { container } = render(<Treemap data={data} />);
		expect(Array.from(container.querySelectorAll('[data-box]')).map(e => e.getAttribute('data-box'))).toStrictEqual(['Alpha', 'Beta']);
	});

	it('reads the fields named by labelKey and valueKey, and a numeric text as a value', () => {
		const { container } = render(<Treemap data={[{ name: 'N', size: '5' }]} labelKey="name" valueKey="size" />);
		expect(boxEl(container, 'N')).toBeTruthy();
	});

	it('does not read null, an empty text or a boolean as a value: the record is skipped and reported', () => {
		for (const value of [null, '', false, [], undefined]) {
			resetReportedMessages();
			let container!: HTMLElement;
			const messages = reports(() => {
				({ container } = render(
					<Treemap
						data={[
							{ label: 'Bad', value },
							{ label: 'Ok', value: 3 },
						]}
					/>
				));
			});
			expect(container.querySelectorAll('[data-box]'), String(value)).toHaveLength(1);
			expect(messages.some(m => m.includes('1 of 2 records get no box'))).toBe(true);
			container.remove();
		}
	});

	it('tints the box with its colour over the surface and keeps the text in the normal ink', () => {
		const { container } = render(<Treemap data={data} width={400} height={200} />);
		const rect = boxEl(container, 'Alpha').querySelector('rect')!;
		expect(rect.getAttribute('fill-opacity')).toBe(String(TREEMAP_TINT));
		expect(rect.getAttribute('stroke')).toBe(rect.getAttribute('fill'));
		expect(boxEl(container, 'Alpha').querySelector('text')).toHaveClass('fill-content');
	});

	it('colours a box with its color, and otherwise cycles the theme palette by drawn box', () => {
		const { container } = render(
			<Treemap
				data={[
					{ label: 'Skipped', value: 0 },
					{ label: 'A', value: 1 },
					{ label: 'B', value: 1, color: 'rgb(1, 2, 3)' },
					{ label: 'C', value: 1, color: '' },
				]}
			/>
		);
		expect(fillOf(container, 'A')).toBe('var(--color-primary-solid)');
		expect(fillOf(container, 'B')).toBe('rgb(1, 2, 3)');
		expect(fillOf(container, 'C')).toBe('var(--color-warning)');
	});

	it('writes the label and value in a box big enough and nothing in a small one', () => {
		const { container } = render(<Treemap data={data} width={400} height={200} formatValue={n => `${n}!`} />);
		expect(boxEl(container, 'Alpha').querySelectorAll('text')).toHaveLength(2);
		expect(boxEl(container, 'Alpha').textContent).toContain('Alpha');
		expect(boxEl(container, 'Alpha').textContent).toContain('90!');
		const tiny = render(<Treemap data={data} width={60} height={30} />);
		expect(tiny.container.querySelectorAll('text')).toHaveLength(0);
	});

	it('uses the weight prop for the layout', () => {
		const linear = render(<Treemap data={data} width={100} height={50} weight={n => n} />);
		const sqrt = render(<Treemap data={data} width={100} height={50} />);
		const w = (c: HTMLElement) => Number(boxEl(c, 'Alpha').querySelector('rect')!.getAttribute('width'));
		expect(w(linear.container)).toBeGreaterThan(w(sqrt.container));
	});

	it('keeps two records with the same label as two boxes', () => {
		const { container } = render(
			<Treemap
				data={[
					{ label: 'Same', value: 1 },
					{ label: 'Same', value: 1 },
				]}
			/>
		);
		expect(container.querySelectorAll('[data-box="Same"]')).toHaveLength(2);
	});
});

describe('Treemap text alternative and tooltip', () => {
	it('without onRowClick, hides the drawing and reads a list: label, value, share, or the title', () => {
		const { container } = render(<Treemap data={data} ariaLabel="Sizes" formatValue={n => `${n} units`} />);
		expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
		const list = screen.getByRole('list', { name: 'Sizes' });
		expect(list).toHaveClass('sr-only');
		expect(screen.getAllByRole('listitem').map(i => i.textContent)).toStrictEqual(['Alpha: 90 units (90%)', 'Custom title']);
		expect(list).toBeInTheDocument();
	});

	it('says in the list which box is selected', () => {
		render(<Treemap data={data} selected="Beta" />);
		expect(screen.getAllByRole('listitem')[1]).toHaveTextContent('Custom title (selected)');
	});

	it('uses a default accessible name for the list', () => {
		render(<Treemap data={data} />);
		expect(screen.getByRole('list', { name: 'Boxes sized by value' })).toBeInTheDocument();
	});

	it('opens the tooltip of the charts on hover, with the name, the value and the share', () => {
		const { container } = render(<Treemap data={data} formatValue={n => `${n} units`} />);
		fireEvent.mouseMove(boxEl(container, 'Alpha'), { clientX: 5, clientY: 5 });
		expect(screen.getByRole('tooltip')).toHaveTextContent('Alpha');
		expect(screen.getByRole('tooltip')).toHaveTextContent('90 units (90%)');
		fireEvent.mouseLeave(container.firstElementChild!);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});
});

describe('Treemap interactive', () => {
	it('with onRowClick the boxes are buttons named with their text, and the drawing is a group', () => {
		render(<Treemap data={data} onRowClick={() => undefined} ariaLabel="Sizes" />);
		expect(screen.getByRole('group', { name: 'Sizes' })).toBeInTheDocument();
		expect(screen.getAllByRole('button')).toHaveLength(2);
		expect(screen.getByRole('button', { name: 'Alpha: 90 (90%)' })).toBeInTheDocument();
		expect(screen.queryByRole('list')).toBeNull();
	});

	it('calls onRowClick with the record on click, Enter and Space, and not on other keys', () => {
		const onRowClick = vi.fn();
		render(<Treemap data={data} onRowClick={onRowClick} />);
		const a = screen.getByRole('button', { name: 'Alpha: 90 (90%)' });
		fireEvent.click(a);
		fireEvent.keyDown(a, { key: 'Enter' });
		fireEvent.keyDown(a, { key: ' ' });
		fireEvent.keyDown(a, { key: 'Tab' });
		expect(onRowClick).toHaveBeenCalledTimes(3);
		expect(onRowClick).toHaveBeenNthCalledWith(1, data[0]);
	});

	it('draws a focus ring on a box and opens its tooltip on focus', () => {
		render(<Treemap data={data} onRowClick={() => undefined} />);
		const a = screen.getByRole('button', { name: 'Alpha: 90 (90%)' });
		expect(a).toHaveClass('focus-visible:outline');
		fireEvent.focus(a);
		expect(screen.getByRole('tooltip')).toHaveTextContent('Alpha');
		expect(a.getAttribute('aria-describedby')).toBe(screen.getByRole('tooltip').id);
		fireEvent.blur(a);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('marks the selected box with a heavy outline and aria-pressed', () => {
		const { container } = render(<Treemap data={data} onRowClick={() => undefined} selected="Beta" />);
		expect(screen.getByRole('button', { name: 'Custom title' })).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByRole('button', { name: 'Alpha: 90 (90%)' })).toHaveAttribute('aria-pressed', 'false');
		expect(boxEl(container, 'Beta').querySelector('rect')!.getAttribute('stroke-width')).toBe('3');
		expect(boxEl(container, 'Alpha').querySelector('rect')!.getAttribute('stroke-width')).toBe('1.5');
	});
});

describe('Treemap odd input', () => {
	it('drops the records whose weight is not a positive finite number, and says so', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(
				<Treemap
					data={[
						{ label: 'One', value: 1 },
						{ label: 'Big', value: 100 },
					]}
					weight={Math.log}
				/>
			));
		});
		expect(Array.from(container.querySelectorAll('[data-box]')).map(e => e.getAttribute('data-box'))).toStrictEqual(['Big']);
		expect(messages.some(m => m.includes('1 records get no box because weight must return a positive finite number') && m.includes('weight(1) is 0'))).toBe(true);
	});

	it('reports a width or height that is not a positive number and uses the default, never writing NaN', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(<Treemap data={data} width={Number.NaN} height={-4} />));
		});
		expect(container.innerHTML).not.toContain('NaN');
		expect(container.innerHTML).not.toContain('height="-');
		expect(container.querySelector('svg')!.getAttribute('height')).toBe('240');
		expect(messages.some(m => m.includes('width must be a positive number'))).toBe(true);
		expect(messages.some(m => m.includes('height must be a positive number'))).toBe(true);
	});

	it('follows the width of its box without a width, never writing NaN', () => {
		const { container } = render(<Treemap data={data} />);
		expect(container.innerHTML).not.toContain('NaN');
		expect(Number(container.querySelector('svg')!.getAttribute('width'))).toBeGreaterThan(0);
	});

	it('draws at most 200 boxes, keeps the largest in their order, and says so', () => {
		const many = Array.from({ length: 205 }, (_, i) => ({ label: `L${i}`, value: i + 1 }));
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(<Treemap data={many} width={800} height={600} />));
		});
		const labels = Array.from(container.querySelectorAll('[data-box]')).map(e => e.getAttribute('data-box')!);
		expect(labels).toHaveLength(200);
		expect(labels[0]).toBe('L5');
		expect(labels.at(-1)).toBe('L204');
		expect(messages.some(m => m.includes('205 boxes are too many to read') && m.includes('5 smallest'))).toBe(true);
	});

	it('survives a width and height of 1', () => {
		const { container } = render(
			<Treemap
				data={[
					{ label: 'A', value: 1 },
					{ label: 'B', value: 1 },
				]}
				width={1}
				height={1}
			/>
		);
		expect(container.innerHTML).not.toContain('NaN');
		expect(container.innerHTML).not.toContain('width="-');
	});
});
