import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { fitTreemapLabel, layoutTreemap, Treemap, type TreemapItem } from './Treemap.js';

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

const items: TreemapItem[] = [
    { id: 'a', label: 'Alpha', value: 90 },
    { id: 'b', label: 'Beta', value: 10, color: 'var(--color-hue-blue-text)', opacity: 0.5, title: 'Custom title' },
    { id: 'c', label: 'Gamma', value: 0 },
];
const boxEl = (c: HTMLElement, id: string) => c.querySelector(`[data-box="${id}"]`)!;

describe('Treemap', () => {
    it('shows the empty text when nothing can be drawn', () => {
        const none = render(<Treemap items={[]} emptyText="No data" />);
        expect(screen.getByText('No data')).toBeInTheDocument();
        none.unmount();
        const zeros = render(<Treemap items={[{ id: 'z', label: 'Z', value: 0 }]} />);
        expect(screen.getByText('Nothing to show.')).toBeInTheDocument();
        expect(zeros.container.querySelector('svg')).toBeNull();
    });

    it('draws one box per drawable item, in order, with a default name and tooltip', () => {
        const { container } = render(<Treemap items={items} ariaLabel="Sizes" formatValue={(n) => `${n} units`} />);
        expect(screen.getByRole('group', { name: 'Sizes' })).toBeInTheDocument();
        expect(Array.from(container.querySelectorAll('[data-box]')).map((e) => e.getAttribute('data-box'))).toStrictEqual(['a', 'b']);
        expect(screen.getByText('Alpha: 90 units').tagName.toLowerCase()).toBe('title');
        expect(screen.getByText('Custom title')).toBeInTheDocument();
    });

    it('uses the default aria-label and the default colour and opacity', () => {
        const { container } = render(<Treemap items={items} />);
        expect(screen.getByRole('group', { name: 'Boxes sized by value' })).toBeInTheDocument();
        const a = boxEl(container, 'a').querySelector('rect')!;
        expect(a.getAttribute('fill')).toBe('var(--color-primary)');
        expect(a.getAttribute('opacity')).toBe('0.9');
        const b = boxEl(container, 'b').querySelector('rect')!;
        expect(b.getAttribute('fill')).toBe('var(--color-hue-blue-text)');
        expect(b.getAttribute('opacity')).toBe('0.5');
    });

    it('writes the label and value in a box big enough and only the tooltip in a small one', () => {
        const { container } = render(<Treemap items={items} width={400} height={200} formatValue={(n) => `${n}!`} />);
        expect(boxEl(container, 'a').querySelectorAll('text')).toHaveLength(2);
        expect(boxEl(container, 'a').textContent).toContain('Alpha');
        expect(boxEl(container, 'a').textContent).toContain('90!');
        const tiny = render(<Treemap items={items} width={60} height={30} />);
        expect(tiny.container.querySelectorAll('text')).toHaveLength(0);
    });

    it('is not interactive without onSelect', () => {
        const { container } = render(<Treemap items={items} />);
        expect(boxEl(container, 'a').getAttribute('role')).toBeNull();
        expect(screen.queryAllByRole('button')).toHaveLength(0);
    });

    it('calls onSelect with the item on click, Enter and Space, and not on other keys', () => {
        const onSelect = vi.fn();
        render(<Treemap items={items} onSelect={onSelect} />);
        const a = screen.getByRole('button', { name: 'Alpha: 90' });
        fireEvent.click(a);
        fireEvent.keyDown(a, { key: 'Enter' });
        fireEvent.keyDown(a, { key: ' ' });
        fireEvent.keyDown(a, { key: 'Tab' });
        expect(onSelect).toHaveBeenCalledTimes(3);
        expect(onSelect).toHaveBeenNthCalledWith(1, items[0]);
        expect(screen.getAllByRole('button')).toHaveLength(2);
    });

    it('marks the selected box with a heavy outline and aria-pressed', () => {
        const { container } = render(<Treemap items={items} onSelect={() => undefined} selectedId="b" />);
        expect(screen.getByRole('button', { name: 'Custom title' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('button', { name: 'Alpha: 90' })).toHaveAttribute('aria-pressed', 'false');
        expect(boxEl(container, 'b').querySelector('rect')!.getAttribute('stroke-width')).toBe('3');
        expect(boxEl(container, 'a').querySelector('rect')!.getAttribute('stroke-width')).toBe('1');
    });

    it('uses the weight prop for the layout', () => {
        const linear = render(<Treemap items={items} width={100} height={50} weight={(n) => n} />);
        const sqrt = render(<Treemap items={items} width={100} height={50} />);
        const w = (c: HTMLElement) => Number(boxEl(c, 'a').querySelector('rect')!.getAttribute('width'));
        expect(w(linear.container)).toBeGreaterThan(w(sqrt.container));
    });

    it('never writes NaN or a negative size for odd inputs', () => {
        const { container } = render(<Treemap items={[{ id: 'a', label: 'A', value: 1 }, { id: 'b', label: 'B', value: 1 }]} width={1} height={1} />);
        expect(container.innerHTML).not.toContain('NaN');
        expect(container.innerHTML).not.toContain('width="-');
    });
});
