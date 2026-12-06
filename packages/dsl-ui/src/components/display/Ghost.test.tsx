import { render, renderHook, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { Ghost, GhostScope, useGhost, useGhostRows } from './Ghost.js';

const shapeOf = (c: HTMLElement) => c.querySelector('[data-ghost-shape]')?.getAttribute('data-ghost-shape') ?? null;

describe('Ghost', () => {
    it('is one status named after what loads, with the text', () => {
        render(<Ghost what="the orders" />);
        const status = screen.getByRole('status', { name: 'Loading the orders' });
        expect(status).toHaveAttribute('aria-busy', 'true');
        expect(status).toHaveTextContent('Loading the orders...');
    });

    it('hides every grey bar from a screen reader', () => {
        const { container } = render(<Ghost what="x" shape="table" />);
        const bars = container.querySelectorAll('[data-ghost-bar]');
        expect(bars.length).toBeGreaterThan(0);
        bars.forEach((b) => expect(b).toHaveAttribute('aria-hidden', 'true'));
    });

    it('draws the panel shape by default', () => {
        const { container } = render(<Ghost what="x" />);
        expect(shapeOf(container)).toBe('panel');
        expect(container.querySelectorAll('[data-ghost-bar]')).toHaveLength(4);
    });

    it('draws a table with a header and the given number of rows', () => {
        const { container } = render(<Ghost what="x" shape="table" rows={3} />);
        expect(shapeOf(container)).toBe('table');
        expect(container.querySelectorAll('[data-ghost-row]')).toHaveLength(3);
        expect(container.querySelectorAll('[data-ghost-bar]')).toHaveLength(6 + 3 * 6);
    });

    it('defaults to 5 rows', () => {
        const { container } = render(<Ghost what="x" shape="table" />);
        expect(container.querySelectorAll('[data-ghost-row]')).toHaveLength(5);
    });

    it('draws at least 3 cards, and more when asked', () => {
        const few = render(<Ghost what="x" shape="cards" rows={1} />);
        expect(few.container.querySelectorAll('[data-ghost-card]')).toHaveLength(3);
        few.unmount();
        const many = render(<Ghost what="x" shape="cards" rows={6} />);
        expect(many.container.querySelectorAll('[data-ghost-card]')).toHaveLength(6);
    });

    it('draws the chart as eight columns, a bar as one block and lines as many as asked', () => {
        const chart = render(<Ghost what="x" shape="chart" />);
        expect(chart.container.querySelectorAll('[data-ghost-bar]')).toHaveLength(8);
        chart.unmount();
        const bar = render(<Ghost what="x" shape="bar" />);
        expect(bar.container.querySelectorAll('[data-ghost-bar]')).toHaveLength(1);
        bar.unmount();
        const lines = render(<Ghost what="x" shape="lines" rows={4} />);
        expect(lines.container.querySelectorAll('[data-ghost-bar]')).toHaveLength(4);
    });

    it('keeps the width of a long list of lines positive', () => {
        const { container } = render(<Ghost what="x" shape="lines" rows={20} />);
        const widths = Array.from(container.querySelectorAll<HTMLElement>('[data-ghost-bar]')).map((b) => parseFloat(b.style.width));
        expect(Math.min(...widths)).toBeGreaterThanOrEqual(20);
    });

    it('survives odd row counts', () => {
        for (const rows of [0, -3, 2.7, Number.NaN]) {
            const { container, unmount } = render(<Ghost what="x" shape="table" rows={rows} />);
            expect(container.querySelectorAll('[data-ghost-row]').length).toBeGreaterThanOrEqual(0);
            unmount();
        }
    });

    it('uses a layout instead of the shape', () => {
        const { container } = render(<Ghost what="x" layout={<p>My layout</p>} />);
        expect(screen.getByText('My layout')).toBeInTheDocument();
        expect(shapeOf(container)).toBeNull();
    });

    it('stops the pulse for users who asked for less motion', () => {
        const { container } = render(<Ghost what="x" />);
        expect(container.querySelector('[data-ghost-bar]')!.className).toContain('motion-reduce:animate-none');
    });
});

function Probe() {
    return <span>{useGhost() ? 'ghost' : 'real'}</span>;
}

describe('GhostScope and useGhost', () => {
    it('is not a ghost outside a scope', () => {
        render(<Probe />);
        expect(screen.getByText('real')).toBeInTheDocument();
    });

    it('makes its children a ghost and hides them from the reader and the keyboard', () => {
        const { container } = render(<GhostScope><Probe /></GhostScope>);
        expect(screen.getByText('ghost')).toBeInTheDocument();
        const wrap = container.querySelector('[data-ghost-scope]')!;
        expect(wrap).toHaveAttribute('aria-hidden', 'true');
        expect(wrap).toHaveAttribute('inert');
    });

    it('does nothing when off, and does not wrap', () => {
        const { container } = render(<GhostScope on={false}><Probe /></GhostScope>);
        expect(screen.getByText('real')).toBeInTheDocument();
        expect(container.querySelector('[data-ghost-scope]')).toBeNull();
    });

    it('adds no second wrapper when nested', () => {
        const { container } = render(<GhostScope><GhostScope><Probe /></GhostScope></GhostScope>);
        expect(container.querySelectorAll('[data-ghost-scope]')).toHaveLength(1);
        expect(screen.getByText('ghost')).toBeInTheDocument();
    });

    it('keeps the ghost of an outer scope under an inner scope that is off', () => {
        render(<GhostScope><GhostScope on={false}><Probe /></GhostScope></GhostScope>);
        expect(screen.getByText('ghost')).toBeInTheDocument();
    });
});

describe('useGhostRows', () => {
    type Row = { id: string };
    const wrapper = ({ children }: { children: React.ReactNode }) => <GhostScope>{children}</GhostScope>;

    it('returns the rows it is given outside a ghost, even none', () => {
        expect(renderHook(() => useGhostRows<Row>([]), {}).result.current).toStrictEqual([]);
        const rows = [{ id: 'a' }];
        expect(renderHook(() => useGhostRows(rows)).result.current).toBe(rows);
    });

    it('returns placeholder rows in a ghost with no row, and keeps real rows', () => {
        expect(renderHook(() => useGhostRows<Row>([], 3), { wrapper }).result.current.map((r) => r.id)).toStrictEqual(['ghost-0', 'ghost-1', 'ghost-2']);
        expect(renderHook(() => useGhostRows<Row>([]), { wrapper }).result.current).toHaveLength(5);
        const rows = [{ id: 'a' }];
        expect(renderHook(() => useGhostRows(rows), { wrapper }).result.current).toBe(rows);
    });
});
