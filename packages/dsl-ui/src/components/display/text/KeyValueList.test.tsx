import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { KeyValueList } from './KeyValueList.js';

/*
 * A two-column list of label and value for a details panel: a semantic description list, one grid so the label column has
 * one width for the whole list.
 */

const ITEMS = [
	{ label: 'Name', value: 'build-42' },
	{ label: 'Attempts', value: 3 },
	{ label: 'Commit', value: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678', mono: true, breakAll: true },
];

function reports(run: () => void): { errors: string[]; warns: string[] } {
	const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	run();
	return { errors: error.mock.calls.map(call => String(call[0])), warns: warn.mock.calls.map(call => String(call[0])) };
}

afterEach(() => vi.restoreAllMocks());

describe('render and semantics', () => {
	it('is a description list with one dt then one dd per item, in order', () => {
		const { container } = render(<KeyValueList items={ITEMS} />);
		const list = container.querySelector('dl');
		expect(list).not.toBeNull();
		const children = Array.from(list!.children).map(el => `${el.tagName}:${el.textContent}`);
		expect(children).toStrictEqual([
			'DT:Name',
			'DD:build-42',
			'DT:Attempts',
			'DD:3',
			'DT:Commit',
			'DD:a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
		]);
	});

	it('shows the number 0 as a value', () => {
		const { container } = render(<KeyValueList items={[{ label: 'Retries', value: 0 }]} />);
		expect(container.querySelector('dd')).toHaveTextContent('0');
	});

	it('shows an empty string value as an empty dd (the label stays)', () => {
		const { container } = render(<KeyValueList items={[{ label: 'Note', value: '' }]} />);
		expect(container.querySelectorAll('dt')).toHaveLength(1);
		expect(container.querySelector('dd')).toBeEmptyDOMElement();
	});

	it('takes its accessible name from ariaLabel', () => {
		const { container } = render(<KeyValueList ariaLabel="Build details" items={ITEMS} />);
		expect(container.querySelector('dl')).toHaveAttribute('aria-label', 'Build details');
	});

	it('has no aria-label without ariaLabel', () => {
		const { container } = render(<KeyValueList items={ITEMS} />);
		expect(container.querySelector('dl')).not.toHaveAttribute('aria-label');
	});

	it('is not interactive', () => {
		render(<KeyValueList items={ITEMS} />);
		expect(screen.queryByRole('button')).toBeNull();
		expect(screen.queryByRole('link')).toBeNull();
	});
});

describe('one list = one grid', () => {
	it('puts every pair in the same two-column grid, so the label column has one width', () => {
		const { container } = render(<KeyValueList items={ITEMS} />);
		const lists = container.querySelectorAll('dl');
		expect(lists).toHaveLength(1);
		expect(lists[0]!.className).toContain('grid');
		expect(lists[0]!.className).toContain('grid-cols-[fit-content(40%)_minmax(0,1fr)]');
		// No per-row wrapper: dt and dd are direct children of the grid.
		expect(Array.from(lists[0]!.children).every(el => el.tagName === 'DT' || el.tagName === 'DD')).toBe(true);
	});

	it('renders two lists as two independent grids', () => {
		const { container } = render(
			<>
				<KeyValueList items={[{ label: 'A', value: '1' }]} />
				<KeyValueList items={[{ label: 'B', value: '2' }]} />
			</>
		);
		expect(container.querySelectorAll('dl')).toHaveLength(2);
	});

	it('lets the value column shrink (minmax(0,1fr)) and the label keep its words', () => {
		const { container } = render(<KeyValueList items={[{ label: 'A very long label that explains the value', value: 'x' }]} />);
		expect(container.querySelector('dd')!.className).toContain('min-w-0');
	});
});

describe('look', () => {
	it('mutes the labels and keeps the values in the default ink', () => {
		const { container } = render(<KeyValueList items={ITEMS} />);
		for (const dt of Array.from(container.querySelectorAll('dt'))) {
			expect(dt.className).toContain('text-muted');
		}
		for (const dd of Array.from(container.querySelectorAll('dd'))) {
			expect(dd.className).toContain('text-content');
			expect(dd.className).not.toContain('text-muted');
		}
	});

	it('uses monospace for a mono value only', () => {
		const { container } = render(<KeyValueList items={ITEMS} />);
		const dds = container.querySelectorAll('dd');
		expect(dds[0]!.className).not.toContain('font-mono');
		expect(dds[1]!.className).not.toContain('font-mono');
		expect(dds[2]!.className).toContain('font-mono');
	});

	it('breaks a breakAll value anywhere, and only that one', () => {
		const { container } = render(<KeyValueList items={ITEMS} />);
		const dds = container.querySelectorAll('dd');
		expect(dds[0]!.className).not.toContain('break-all');
		expect(dds[2]!.className).toContain('break-all');
	});

	it('lets a value without breakAll wrap on words, not overflow', () => {
		const { container } = render(<KeyValueList items={[{ label: 'A', value: 'x' }]} />);
		expect(container.querySelector('dd')!.className).toContain('break-words');
	});

	it('mono does not imply breakAll and breakAll does not imply mono', () => {
		const { container } = render(
			<KeyValueList
				items={[
					{ label: 'M', value: 'm', mono: true },
					{ label: 'B', value: 'b', breakAll: true },
				]}
			/>
		);
		const dds = container.querySelectorAll('dd');
		expect(dds[0]!.className).toContain('font-mono');
		expect(dds[0]!.className).not.toContain('break-all');
		expect(dds[1]!.className).toContain('break-all');
		expect(dds[1]!.className).not.toContain('font-mono');
	});

	it('has no uppercase and no dark variant', () => {
		const { container } = render(<KeyValueList items={ITEMS} />);
		expect(container.innerHTML).not.toMatch(/uppercase|dark:/);
	});
});

describe('empty items', () => {
	it('renders nothing and reports an error once', () => {
		let container: HTMLElement | undefined;
		const { errors } = reports(() => {
			const view = render(<KeyValueList items={[]} />);
			container = view.container;
			view.rerender(<KeyValueList items={[]} />);
		});
		expect(container).toBeEmptyDOMElement();
		expect(errors).toHaveLength(1);
		expect(errors[0]).toContain('[KeyValueList]');
		expect(errors[0]).toContain('items');
	});

	it('renders nothing and reports when items is not an array', () => {
		let container: HTMLElement | undefined;
		const { errors } = reports(() => {
			container = render(<KeyValueList items={'oops' as never} />).container;
		});
		expect(container).toBeEmptyDOMElement();
		expect(errors).toHaveLength(1);
		expect(errors[0]).toContain('"oops"');
	});

	it('renders nothing and reports when every item is invalid', () => {
		let container: HTMLElement | undefined;
		const { errors, warns } = reports(() => {
			container = render(<KeyValueList items={[{ label: 'A' }, { value: 'x' }] as never} />).container;
		});
		expect(container).toBeEmptyDOMElement();
		expect(errors.length + warns.length).toBeGreaterThanOrEqual(1);
		expect([...errors, ...warns].join('\n')).toContain('[KeyValueList]');
	});
});

describe('invalid items', () => {
	const INVALID: [string, unknown][] = [
		['a missing value', { label: 'A' }],
		['a null value', { label: 'A', value: null }],
		['a boolean value', { label: 'A', value: true }],
		['an object value', { label: 'A', value: { x: 1 } }],
		['a NaN value', { label: 'A', value: Number.NaN }],
		['an infinite value', { label: 'A', value: Number.POSITIVE_INFINITY }],
		['a missing label', { value: 'x' }],
		['an empty label', { label: '', value: 'x' }],
		['a numeric label', { label: 4, value: 'x' }],
		['a null item', null],
		['a string item', 'text'],
	];

	it.each(INVALID)('drops %s, keeps the valid items and reports once', (_name, bad) => {
		let container: HTMLElement | undefined;
		const { errors, warns } = reports(() => {
			const view = render(<KeyValueList items={[{ label: 'Good', value: 'ok' }, bad, { label: 'Fine', value: 2 }] as never} />);
			container = view.container;
			view.rerender(<KeyValueList items={[{ label: 'Good', value: 'ok' }, bad, { label: 'Fine', value: 2 }] as never} />);
		});
		const dts = Array.from(container!.querySelectorAll('dt')).map(el => el.textContent);
		const dds = Array.from(container!.querySelectorAll('dd')).map(el => el.textContent);
		expect(dts).toStrictEqual(['Good', 'Fine']);
		expect(dds).toStrictEqual(['ok', '2']);
		expect([...errors, ...warns]).toHaveLength(1);
		expect([...errors, ...warns][0]).toContain('[KeyValueList]');
		expect([...errors, ...warns][0]).toContain('items[1]');
	});

	it('reports several dropped items in one message naming each index', () => {
		const { errors, warns } = reports(() => {
			render(<KeyValueList items={[{ label: 'A' }, { label: 'B', value: 'ok' }, { value: 'x' }] as never} />);
		});
		const all = [...errors, ...warns];
		expect(all).toHaveLength(1);
		expect(all[0]).toContain('items[0]');
		expect(all[0]).toContain('items[2]');
		expect(all[0]).not.toContain('items[1]');
	});

	it('stays silent for valid items, including 0 and an empty value', () => {
		const { errors, warns } = reports(() => {
			render(<KeyValueList items={[{ label: 'A', value: 0 }, { label: 'B', value: '' }]} />);
		});
		expect(errors).toStrictEqual([]);
		expect(warns).toStrictEqual([]);
	});

	it('ignores mono and breakAll that are not booleans instead of crashing', () => {
		const { container } = render(<KeyValueList items={[{ label: 'A', value: 'x', mono: 'yes', breakAll: 1 }] as never} />);
		const dd = container.querySelector('dd')!;
		expect(dd.className).not.toContain('font-mono');
		expect(dd.className).not.toContain('break-all');
	});
});

describe('layout', () => {
	it('caps the label column by default', () => {
		const { container } = render(<KeyValueList items={ITEMS} />);
		expect(container.querySelector('dl')?.className).toContain('grid-cols-[fit-content(40%)_minmax(0,1fr)]');
	});

	it('stacked keeps each label with its value in one group, without columns', () => {
		const { container } = render(<KeyValueList items={ITEMS} layout="stacked" />);
		const list = container.querySelector('dl');
		expect(list?.className).not.toContain('grid');
		const groups = Array.from(list?.children ?? []);
		expect(groups.map(g => Array.from(g.children).map(c => c.tagName))).toEqual([['DT', 'DD'], ['DT', 'DD'], ['DT', 'DD']]);
		expect(groups[1]?.textContent).toBe('Attempts3');
	});

	it('reports an unknown layout and falls back to columns', () => {
		const { errors } = reports(() => render(<KeyValueList items={ITEMS} layout={'rows' as 'stacked'} />));
		expect(errors).toEqual([expect.stringContaining('[KeyValueList] layout must be "columns" or "stacked"')]);
		expect(screen.getByText('build-42').parentElement?.className).toContain('grid');
	});
});
