import { fireEvent, render, screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
import type { BadgeVariant } from '../labels/Badge.js';
import { HEAT_GRID_HUES, HEAT_MAX_SHADE, HeatGrid, heatShade, type HeatGridData, type HeatGridHeader, type HeatGridHue } from './HeatGrid.js';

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

describe('hue names', () => {
	it('are Badge variants: one vocabulary for the semantic colours', () => {
		expectTypeOf<HeatGridHue>().toExtend<BadgeVariant>();
		expect(HEAT_GRID_HUES).toStrictEqual(['primary', 'success', 'warning', 'danger']);
	});
});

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
	it('runs from minShade at a tiny value to the darkest shade at max, and clamps above max', () => {
		expect(heatShade(10, 10)).toBe(`color-mix(in srgb, var(--color-primary-solid) ${HEAT_MAX_SHADE}%, transparent)`);
		expect(heatShade(0.0001, 10)).toContain(' 15%');
		expect(heatShade(5, 10)).toContain(' 30%');
		expect(heatShade(50, 10)).toContain(` ${HEAT_MAX_SHADE}%`);
		expect(heatShade(5, 10, 'primary', 0)).toContain(' 23%');
	});
	it('keeps minShade between 0 and the darkest shade, and reads a non-finite one as the default', () => {
		expect(heatShade(1, 10, 'primary', 500)).toContain(` ${HEAT_MAX_SHADE}%`);
		expect(heatShade(1, 10, 'primary', -5)).toContain(' 5%');
		expect(heatShade(1, 10, 'primary', Number.NaN)).not.toContain('NaN');
	});
	it('picks the hue', () => {
		expect(heatShade(1, 1, 'warning')).toContain('var(--color-warning)');
		expect(heatShade(1, 1, 'success')).toContain('var(--color-success)');
		expect(heatShade(1, 1, 'danger')).toContain('var(--color-danger)');
		expect(heatShade(1, 1, undefined)).toContain('var(--color-primary-solid)');
	});
});

// The ink of a cell is text-content whatever the shade, so the darkest shade must keep it readable in every hue and theme.
describe('contrast of the cell text on the darkest shade', () => {
	const css = readFileSync(resolve(__dirname, '../../../theme.css'), 'utf8');
	const bodyOf = (selector: RegExp): string => {
		const match = selector.exec(css);
		if (!match) {
			throw new Error(`theme.css has no rule matching ${String(selector)}`);
		}
		return css.slice(match.index, css.indexOf('}', match.index));
	};
	const token = (body: string, name: string): [number, number, number] => {
		const match = new RegExp(`${name}\\s*:\\s*#([0-9a-fA-F]{6})\\s*;`).exec(body);
		if (!match) {
			throw new Error(`${name} is not a 6-digit hex in theme.css`);
		}
		const hex = match[1]!;
		return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
	};
	const luminance = ([r, g, b]: [number, number, number]): number => {
		const [lr, lg, lb] = [r, g, b].map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
		return 0.2126 * lr! + 0.7152 * lg! + 0.0722 * lb!;
	};
	const ratio = (a: [number, number, number], b: [number, number, number]): number => {
		const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
		return (hi! + 0.05) / (lo! + 0.05);
	};
	const tokenOfHue: Record<HeatGridHue, string> = { primary: '--color-primary-solid', success: '--color-success', warning: '--color-warning', danger: '--color-danger' };
	const themes: [string, RegExp][] = [
		['light', /:root/],
		['dark', /\.dark/],
	];

	it.each(themes.flatMap(([theme, selector]) => HEAT_GRID_HUES.map(hue => [theme, selector, hue] as const)))('keeps %s %s... readable (4.5:1) at the darkest shade of %s', (_theme, selector, hue) => {
		const body = bodyOf(selector);
		const surface = token(body, '--color-surface');
		const accent = token(body, tokenOfHue[hue]);
		const blended = surface.map((v, i) => Math.round(accent[i]! * (HEAT_MAX_SHADE / 100) + v * (1 - HEAT_MAX_SHADE / 100))) as [number, number, number];
		expect(ratio(token(body, '--color-content'), blended)).toBeGreaterThanOrEqual(4.5);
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
	it('shows the empty message for an empty array, in the card look of Chart', () => {
		const a = render(<HeatGrid data={[]} emptyMessage="Empty" />);
		expect(screen.getByText('Empty')).toBeInTheDocument();
		expect(screen.getByText('Empty')).toHaveClass('rounded-lg', 'border-border', 'bg-surface');
		expect(a.container.querySelector('table')).toBeNull();
	});
	it('shows the empty message and names the missing field when no record has a row and a column', () => {
		const messages = reports(() => render(<HeatGrid data={[{ row: 'A', value: 1 }, { column: 'B', value: 1 }, { row: null, column: 'B', value: 1 }]} />));
		expect(screen.getByText('No data')).toBeInTheDocument();
		expect(screen.queryByRole('status')).toBeNull();
		expect(messages.some(m => m.includes('3 of 3 records are not drawn') && m.includes('record 0 has no "column"') && m.includes('its fields are "row", "value"'))).toBe(true);
	});
	it('draws nothing and reports data that is not a list, and records that are not objects', () => {
		const a = reports(() => render(<HeatGrid data={{ row: 'A' } as never} />));
		expect(a.some(m => m.includes('data must be a list'))).toBe(true);
		const b = reports(() => render(<HeatGrid data={[null, 'x', { row: 'A', column: 'B', value: 1 }] as never} />));
		expect(screen.getAllByRole('cell')).toHaveLength(1);
		expect(b.some(m => m.includes('2 of 3 records are not drawn') && m.includes('not an object'))).toBe(true);
	});
});

describe('HeatGrid', () => {
	it('derives rows and columns from the records in order of first appearance', () => {
		render(<HeatGrid data={data} cornerLabel="Group" ariaLabel="Counts" />);
		expect(screen.getByRole('table', { name: 'Counts' })).toBeInTheDocument();
		expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toStrictEqual(['Group', 'North', 'South']);
		expect(screen.getAllByRole('rowheader').map(h => h.textContent)).toStrictEqual(['Red', 'Blue']);
	});

	it('uses the default accessible name', () => {
		render(<HeatGrid data={data} />);
		expect(screen.getByRole('table', { name: 'Values by row and column' })).toBeInTheDocument();
	});

	it('takes the order, label and note of the headers from columns and rows', () => {
		render(<HeatGrid data={data} rows={[{ key: 'Blue', label: 'Bleu' }, { key: 'Red', note: '(5)' }]} columns={[{ key: 'South', label: 'Sud' }, { key: 'North' }]} />);
		expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toStrictEqual(['', 'Sud', 'North']);
		expect(screen.getAllByRole('rowheader').map(h => h.textContent)).toStrictEqual(['Bleu', 'Red(5)']);
	});

	it('draws the columns and rows it is told even when no record mentions them', () => {
		render(<HeatGrid data={data} columns={[{ key: 'North' }, { key: 'Far' }]} rows={[{ key: 'Red' }, { key: 'Ghost' }]} />);
		expect(screen.getAllByRole('cell')).toHaveLength(4);
		expect(screen.getAllByRole('cell').map(c => c.textContent)).toStrictEqual(['8.0total 16', '', '', '']);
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
		expect(screen.getAllByRole('cell').map(c => c.textContent)).toStrictEqual(['8.0total 16', '0', '', '4']);
	});

	it('shades a cell by value against the largest one, with the hue of the cell', () => {
		render(<HeatGrid data={data} columns={columns} rows={rows} />);
		const cells = screen.getAllByRole('cell');
		expect(cells[0]!.getAttribute('style')).toContain(`var(--color-primary-solid) ${HEAT_MAX_SHADE}%`);
		expect(cells[3]!.getAttribute('style')).toContain('var(--color-warning) 30%');
		expect(cells[1]).toHaveAttribute('data-shaded', 'false');
		expect(cells[2]).toHaveAttribute('data-shaded', 'false');
	});

	it('reports an unknown hue and shades with the primary hue', () => {
		const messages = reports(() => render(<HeatGrid data={[{ row: 'A', column: 'B', value: 1, hue: 'pink' }]} />));
		expect(screen.getByRole('cell').getAttribute('style')).toContain('var(--color-primary-solid)');
		expect(messages.some(m => m.includes('unknown hue "pink"') && m.includes('"primary", "success", "warning", "danger"'))).toBe(true);
	});

	it('uses the max prop, and minShade', () => {
		render(<HeatGrid data={data} max={16} minShade={0} />);
		expect(screen.getAllByRole('cell')[0]!.getAttribute('style')).toContain(' 23%');
	});

	it('does not shade anything when every value is 0', () => {
		render(<HeatGrid data={[{ row: 'Z', column: 'A', value: 0 }, { row: 'Z', column: 'B', value: 0 }]} />);
		screen.getAllByRole('cell').forEach(c => expect(c).toHaveAttribute('data-shaded', 'false'));
	});

	it('lets a later record replace an earlier one for the same row and column', () => {
		render(<HeatGrid data={[{ row: 'A', column: 'B', value: 1 }, { row: 'A', column: 'B', value: 2 }]} />);
		expect(screen.getAllByRole('cell')).toHaveLength(1);
		expect(screen.getByRole('cell')).toHaveTextContent('2');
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
});

describe('HeatGrid tooltips and keyboard', () => {
	it('makes a cell or a header with a title a focus stop, and leaves the others alone', () => {
		render(<HeatGrid data={data} columns={columns} rows={rows} />);
		const cells = screen.getAllByRole('cell');
		expect(cells[0]).toHaveAttribute('tabindex', '0');
		expect(cells[1]).not.toHaveAttribute('tabindex');
		expect(screen.getByRole('columnheader', { name: 'South' })).toHaveAttribute('tabindex', '0');
		expect(screen.getByRole('rowheader', { name: /Red/ })).not.toHaveAttribute('tabindex');
	});

	it('does not use the native title: the text is in the tooltip', () => {
		render(<HeatGrid data={data} columns={columns} rows={rows} />);
		expect(screen.getAllByRole('cell')[0]).not.toHaveAttribute('title');
	});

	it('opens the tooltip on hover and on focus, with the place of the cell and its title, and closes it', () => {
		const { container } = render(<HeatGrid data={data} columns={columns} rows={rows} />);
		const cell = screen.getAllByRole('cell')[0]!;
		fireEvent.mouseMove(cell, { clientX: 5, clientY: 5 });
		const tip = screen.getByRole('tooltip');
		expect(tip).toHaveTextContent('Red / North');
		expect(tip).toHaveTextContent('Red/North');
		expect(cell.getAttribute('aria-describedby')).toBe(tip.id);
		fireEvent.mouseLeave(container.firstElementChild!);
		expect(screen.queryByRole('tooltip')).toBeNull();
		fireEvent.focus(cell);
		expect(screen.getByRole('tooltip')).toHaveTextContent('Red/North');
		fireEvent.blur(cell);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('gives a focus stop a visible focus ring', () => {
		render(<HeatGrid data={data} />);
		expect(screen.getAllByRole('cell')[0]).toHaveClass('focus-visible:outline');
	});

	it('exposes the title of a row header through the tooltip', () => {
		render(<HeatGrid data={data} rows={[{ key: 'Red', title: 'Row tip' }, { key: 'Blue' }]} />);
		fireEvent.focus(screen.getByRole('rowheader', { name: 'Red' }));
		expect(screen.getByRole('tooltip')).toHaveTextContent('Row tip');
		expect(within(screen.getAllByRole('row')[1]!).getAllByRole('cell')).toHaveLength(2);
	});
});

describe('HeatGrid odd input', () => {
	it('shows a cell without a usable value empty and unshaded, instead of the text "undefined", and reports once', () => {
		const odd = [undefined, null, '', {}, Number.NaN, 'abc'];
		for (const value of odd) {
			resetReportedMessages();
			let table!: HTMLElement;
			const messages = reports(() => {
				render(<HeatGrid data={[{ row: 'X', column: 'A', value }, { row: 'X', column: 'B', value: 2 }]} />);
			});
			table = screen.getByRole('table');
			const cells = within(table).getAllByRole('cell');
			expect(cells[0]!.textContent, String(value)).toBe('');
			expect(cells[0]).toHaveAttribute('data-shaded', 'false');
			expect(cells[1]).toHaveAttribute('data-shaded', 'true');
			expect(messages.some(m => m.includes('1 cells have no usable value') && m.includes('record 0'))).toBe(true);
			document.body.innerHTML = '';
		}
	});

	it('keeps the text of a cell whose value is unusable', () => {
		reports(() => render(<HeatGrid data={[{ row: 'X', column: 'A', value: null, text: 'n/a' }]} />));
		expect(screen.getByRole('cell')).toHaveTextContent('n/a');
	});

	it('reads a numeric text as a value', () => {
		render(<HeatGrid data={[{ row: 'X', column: 'A', value: '5' }]} />);
		expect(screen.getByRole('cell')).toHaveAttribute('data-shaded', 'true');
		expect(screen.getByRole('cell')).toHaveTextContent('5');
	});

	it('survives non-finite values without writing NaN', () => {
		let container!: HTMLElement;
		reports(() => {
			({ container } = render(<HeatGrid data={[{ row: 'X', column: 'A', value: Number.NaN }, { row: 'X', column: 'B', value: Number.POSITIVE_INFINITY, text: 'inf' }]} />));
		});
		expect(container.innerHTML).not.toContain('NaN');
		screen.getAllByRole('cell').forEach(c => expect(c).toHaveAttribute('data-shaded', 'false'));
	});

	it('reports a minShade or max that is not finite and keeps drawing', () => {
		let container!: HTMLElement;
		const messages = reports(() => {
			({ container } = render(<HeatGrid data={data} minShade={Number.NaN} max={Number.POSITIVE_INFINITY} />));
		});
		expect(container.innerHTML).not.toContain('NaN');
		expect(messages.some(m => m.includes('minShade must be a finite number'))).toBe(true);
		expect(messages.some(m => m.includes('max must be a finite number'))).toBe(true);
	});

	it('drops duplicate or malformed headers and says so, instead of duplicate React keys', () => {
		const messages = reports(() => render(<HeatGrid data={data} rows={[{ key: 'Red' }, { key: 'Red' }, 'Blue' as never]} columns={'North' as never} />));
		expect(screen.getAllByRole('rowheader').map(h => h.textContent)).toStrictEqual(['Red']);
		expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toStrictEqual(['', 'North', 'South']);
		expect(messages.some(m => m.includes('2 of 3 rows are dropped'))).toBe(true);
		expect(messages.some(m => m.includes('columns must be a list'))).toBe(true);
	});
});
