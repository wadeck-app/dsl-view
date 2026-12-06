import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fitTreemapLabel, layoutTreemap, Treemap, type TreemapData } from './Treemap.js';

const identity = (n: number): number => n;
const area = (b: { w: number; h: number }): number => b.w * b.h;

describe('layoutTreemap', () => {
    it('returns nothing for no item and the whole rectangle for one', () => {
        expect(layoutTreemap([], identity, 0, 0, 100, 50)).toStrictEqual([]);
        expect(layoutTreemap([{ id: 'a', value: 3 }], identity, 5, 6, 100, 50)).toStrictEqual([{ id: 'a', x: 5, y: 6, w: 100, h: 50 }]);
    });

    it('splits a wide rectangle left to right in proportion to the weights', () => {
        const [a, b] = layoutTreemap([{ id: 'a', value: 1 }, { id: 'b', value: 3 }], identity, 0, 0, 200, 100);
        expect(a).toStrictEqual({ id: 'a', x: 0, y: 0, w: 50, h: 100 });
        expect(b).toStrictEqual({ id: 'b', x: 50, y: 0, w: 150, h: 100 });
    });

    it('splits a tall rectangle top to bottom', () => {
        const [a, b] = layoutTreemap([{ id: 'a', value: 1 }, { id: 'b', value: 1 }], identity, 0, 0, 100, 200);
        expect(a).toStrictEqual({ id: 'a', x: 0, y: 0, w: 100, h: 100 });
        expect(b).toStrictEqual({ id: 'b', x: 0, y: 100, w: 100, h: 100 });
    });

    it('fills the rectangle exactly and gives each item an area proportional to its weight', () => {
        const items = [{ id: 'a', value: 4 }, { id: 'b', value: 3 }, { id: 'c', value: 2 }, { id: 'd', value: 1 }];
        const boxes = layoutTreemap(items, identity, 0, 0, 300, 200);
        expect(boxes.map((b) => b.id)).toStrictEqual(['a', 'b', 'c', 'd']);
        expect(boxes.reduce((s, b) => s + area(b), 0)).toBeCloseTo(60000);
        boxes.forEach((b, i) => expect(area(b)).toBeCloseTo((items[i]!.value / 10) * 60000));
    });

    it('applies the weight function to the values', () => {
        const [a, b] = layoutTreemap([{ id: 'a', value: 1 }, { id: 'b', value: 4 }], Math.sqrt, 0, 0, 300, 100);
        expect(a!.w).toBeCloseTo(100);
        expect(b!.w).toBeCloseTo(200);
    });

    it('skips items whose value is zero, negative or not finite', () => {
        const boxes = layoutTreemap([{ id: 'z', value: 0 }, { id: 'n', value: -1 }, { id: 'x', value: Number.NaN }, { id: 'i', value: Number.POSITIVE_INFINITY }, { id: 'ok', value: 2 }], identity, 0, 0, 10, 10);
        expect(boxes.map((b) => b.id)).toStrictEqual(['ok']);
    });
});

describe('fitTreemapLabel', () => {
    it('keeps a label that fits, cuts one that does not, and empties it when nothing fits', () => {
        expect(fitTreemapLabel('abc', 100)).toBe('abc');
        expect(fitTreemapLabel('abcdefghijklmnop', 100)).toBe('abcdefghi...');
        expect(fitTreemapLabel('abcdefghijklmnop', 30)).toBe('');
    });
    it('keeps a label whose length equals the room', () => {
        expect(fitTreemapLabel('abcdef', 16 + 6 * 7)).toBe('abcdef');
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

    it('shows the empty message for an empty array, and when nothing can be drawn', () => {
        const a = render(<Treemap data={[]} emptyMessage="Nothing here" />);
        expect(screen.getByText('Nothing here')).toBeInTheDocument();
        a.unmount();
        const b = render(<Treemap data={[{ label: 'Z', value: 0 }, { label: 'N', value: 'x' }]} />);
        expect(screen.getByText('No data')).toBeInTheDocument();
        expect(b.container.querySelector('svg')).toBeNull();
        expect(screen.queryByRole('status')).toBeNull();
    });
});

describe('Treemap', () => {
    it('draws one box per drawable record, in order, with a default tooltip', () => {
        const { container } = render(<Treemap data={data} ariaLabel="Sizes" formatValue={(n) => `${n} units`} />);
        expect(screen.getByRole('group', { name: 'Sizes' })).toBeInTheDocument();
        expect(Array.from(container.querySelectorAll('[data-box]')).map((e) => e.getAttribute('data-box'))).toStrictEqual(['Alpha', 'Beta']);
        expect(screen.getByText('Alpha: 90 units').tagName.toLowerCase()).toBe('title');
        expect(screen.getByText('Custom title')).toBeInTheDocument();
    });

    it('uses the default accessible name', () => {
        render(<Treemap data={data} />);
        expect(screen.getByRole('group', { name: 'Boxes sized by value' })).toBeInTheDocument();
    });

    it('reads the fields named by labelKey and valueKey', () => {
        const { container } = render(<Treemap data={[{ name: 'N', size: 5 }]} labelKey="name" valueKey="size" />);
        expect(boxEl(container, 'N')).toBeTruthy();
    });

    it('colours a box with its color, and otherwise cycles the theme palette by drawn box', () => {
        const { container } = render(<Treemap data={[{ label: 'Skipped', value: 0 }, { label: 'A', value: 1 }, { label: 'B', value: 1, color: 'rgb(1, 2, 3)' }, { label: 'C', value: 1, color: '' }]} />);
        expect(fillOf(container, 'A')).toBe('var(--color-primary-solid)');
        expect(fillOf(container, 'B')).toBe('rgb(1, 2, 3)');
        expect(fillOf(container, 'C')).toBe('var(--color-warning)');
    });

    it('writes the label and value in a box big enough and only the tooltip in a small one', () => {
        const { container } = render(<Treemap data={data} width={400} height={200} formatValue={(n) => `${n}!`} />);
        expect(boxEl(container, 'Alpha').querySelectorAll('text')).toHaveLength(2);
        expect(boxEl(container, 'Alpha').textContent).toContain('Alpha');
        expect(boxEl(container, 'Alpha').textContent).toContain('90!');
        const tiny = render(<Treemap data={data} width={60} height={30} />);
        expect(tiny.container.querySelectorAll('text')).toHaveLength(0);
    });

    it('is not interactive without onRowClick', () => {
        const { container } = render(<Treemap data={data} />);
        expect(boxEl(container, 'Alpha').getAttribute('role')).toBeNull();
        expect(screen.queryAllByRole('button')).toHaveLength(0);
    });

    it('calls onRowClick with the record on click, Enter and Space, and not on other keys', () => {
        const onRowClick = vi.fn();
        render(<Treemap data={data} onRowClick={onRowClick} />);
        const a = screen.getByRole('button', { name: 'Alpha: 90' });
        fireEvent.click(a);
        fireEvent.keyDown(a, { key: 'Enter' });
        fireEvent.keyDown(a, { key: ' ' });
        fireEvent.keyDown(a, { key: 'Tab' });
        expect(onRowClick).toHaveBeenCalledTimes(3);
        expect(onRowClick).toHaveBeenNthCalledWith(1, data[0]);
        expect(screen.getAllByRole('button')).toHaveLength(2);
    });

    it('marks the selected box with a heavy outline and aria-pressed', () => {
        const { container } = render(<Treemap data={data} onRowClick={() => undefined} selected="Beta" />);
        expect(screen.getByRole('button', { name: 'Custom title' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Alpha: 90' })).toHaveAttribute('aria-pressed', 'false');
        expect(boxEl(container, 'Beta').querySelector('rect')!.getAttribute('stroke-width')).toBe('3');
        expect(boxEl(container, 'Alpha').querySelector('rect')!.getAttribute('stroke-width')).toBe('1');
    });

    it('uses the weight prop for the layout', () => {
        const linear = render(<Treemap data={data} width={100} height={50} weight={(n) => n} />);
        const sqrt = render(<Treemap data={data} width={100} height={50} />);
        const w = (c: HTMLElement) => Number(boxEl(c, 'Alpha').querySelector('rect')!.getAttribute('width'));
        expect(w(linear.container)).toBeGreaterThan(w(sqrt.container));
    });

    it('keeps two records with the same label as two boxes', () => {
        const { container } = render(<Treemap data={[{ label: 'Same', value: 1 }, { label: 'Same', value: 1 }]} />);
        expect(container.querySelectorAll('[data-box="Same"]')).toHaveLength(2);
    });

    it('never writes NaN or a negative size for odd inputs', () => {
        const { container } = render(<Treemap data={[{ label: 'A', value: 1 }, { label: 'B', value: 1 }]} width={1} height={1} />);
        expect(container.innerHTML).not.toContain('NaN');
        expect(container.innerHTML).not.toContain('width="-');
    });
});
