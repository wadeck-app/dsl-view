import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ChartFrame, ChartTip, chartMarkProps, useChartHover } from './ChartFrame.js';

const move = (el: Element, x: number, y: number) => fireEvent.mouseMove(el, { clientX: x, clientY: y });

describe('useChartHover', () => {
    it('starts with nothing lit', () => {
        const { result } = renderHook(() => useChartHover());
        expect(result.current.hi).toBeNull();
        expect(result.current.tip).toBeNull();
    });

    it('lights a column and opens its tooltip on pointer move, then clears on leave', () => {
        const { result } = renderHook(() => useChartHover());
        act(() => result.current.over(2, ['Title', 'Detail']).onMouseMove({ clientX: 30, clientY: 40 } as React.MouseEvent));
        expect(result.current.hi).toBe(2);
        expect(result.current.tip).toStrictEqual({ x: 30, y: 40, lines: ['Title', 'Detail'] });
        act(() => result.current.leave());
        expect(result.current.hi).toBeNull();
        expect(result.current.tip).toBeNull();
    });

    it('lights a column while a mark has the focus, without a tooltip', () => {
        const { result } = renderHook(() => useChartHover());
        act(() => result.current.focus(1).onFocus());
        expect(result.current.hi).toBe(1);
        expect(result.current.tip).toBeNull();
        act(() => result.current.focus(1).onBlur());
        expect(result.current.hi).toBeNull();
    });
});

describe('ChartTip', () => {
    afterEach(() => {
        Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
    });

    it('renders nothing for null and for no line', () => {
        const a = render(<ChartTip tip={null} />);
        expect(screen.queryByRole('tooltip')).toBeNull();
        a.unmount();
        render(<ChartTip tip={{ x: 1, y: 1, lines: [] }} />);
        expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('draws every line in the body, the first one as the title', () => {
        const { container } = render(<ChartTip tip={{ x: 100, y: 50, lines: ['Title', 'Detail'] }} />);
        const tip = screen.getByRole('tooltip');
        expect(container.contains(tip)).toBe(false);
        expect(document.body.contains(tip)).toBe(true);
        expect(screen.getByText('Title')).toHaveClass('font-medium');
        expect(screen.getByText('Detail')).toHaveClass('text-muted');
    });

    it('sits at the right of the pointer in the left half of the window and flips in the right half', () => {
        Object.defineProperty(window, 'innerWidth', { value: 1000, configurable: true });
        const left = render(<ChartTip tip={{ x: 100, y: 50, lines: ['a'] }} />);
        expect(screen.getByRole('tooltip')).toHaveStyle({ left: '114px', top: '64px' });
        expect(screen.getByRole('tooltip').style.transform).toBe('');
        left.unmount();
        render(<ChartTip tip={{ x: 800, y: 50, lines: ['a'] }} />);
        expect(screen.getByRole('tooltip')).toHaveStyle({ left: '786px', transform: 'translateX(-100%)' });
    });

    it('does not intercept the pointer', () => {
        render(<ChartTip tip={{ x: 1, y: 1, lines: ['a'] }} />);
        expect(screen.getByRole('tooltip')).toHaveClass('pointer-events-none');
    });
});

function Demo() {
    const hover = useChartHover();
    return (
        <ChartFrame hover={hover} note={<p>Note</p>} legend={<p>Legend</p>}>
            <svg data-testid="svg"><rect data-testid="col" width={10} height={10} {...hover.over(0, ['Column 0', 'value 1'])} /></svg>
            <span data-testid="hi">{String(hover.hi)}</span>
        </ChartFrame>
    );
}

describe('ChartFrame', () => {
    it('puts the note above the drawing and the legend under it', () => {
        const { container } = render(<ChartFrame note={<p>Note</p>} legend={<p>Legend</p>}><svg /></ChartFrame>);
        expect(Array.from(container.firstElementChild!.children).map((c) => c.tagName.toLowerCase() + ':' + c.textContent)).toStrictEqual(['p:Note', 'svg:', 'p:Legend']);
    });

    it('shows the tooltip of the hovered column and clears it when the pointer leaves the frame', () => {
        const { container } = render(<Demo />);
        move(screen.getByTestId('col'), 10, 10);
        expect(screen.getByRole('tooltip')).toHaveTextContent('Column 0');
        expect(screen.getByTestId('hi')).toHaveTextContent('0');
        fireEvent.mouseLeave(container.firstElementChild!);
        expect(screen.queryByRole('tooltip')).toBeNull();
        expect(screen.getByTestId('hi')).toHaveTextContent('null');
    });

    it('works without hover and shows no tooltip', () => {
        const { container } = render(<ChartFrame><svg /></ChartFrame>);
        fireEvent.mouseLeave(container.firstElementChild!);
        expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('takes class, style and a ref for the frame', () => {
        const ref = React.createRef<HTMLDivElement>();
        const { container } = render(<ChartFrame className="w-full" style={{ height: 40 }} frameRef={ref}><svg /></ChartFrame>);
        expect(ref.current).toBe(container.firstElementChild);
        expect(ref.current).toHaveClass('w-full');
        expect(ref.current).toHaveStyle({ height: '40px' });
    });

    it('is relative by default so a tooltip or overlay can anchor to it', () => {
        const { container } = render(<ChartFrame><svg /></ChartFrame>);
        expect(container.firstElementChild).toHaveClass('relative');
    });
});

describe('chartMarkProps', () => {
    it('makes a link of a mark with onOpen: focusable, Enter opens it, other keys do not', () => {
        let opened = 0;
        const props = chartMarkProps({ onOpen: () => opened++, label: 'Open it' });
        expect(props.role).toBe('link');
        expect(props.tabIndex).toBe(0);
        expect(props['aria-label']).toBe('Open it');
        expect(props.className).toBe('cursor-pointer');
        (props.onClick as () => void)();
        (props.onKeyDown as (e: { key: string }) => void)({ key: 'Enter' });
        (props.onKeyDown as (e: { key: string }) => void)({ key: 'a' });
        expect(opened).toBe(2);
    });

    it('is inert without onOpen, and focusable only on request', () => {
        const plain = chartMarkProps({ label: 'x' });
        expect(plain).toStrictEqual({ className: undefined, tabIndex: undefined, role: undefined, 'aria-label': 'x', onClick: undefined, onKeyDown: undefined });
        expect(chartMarkProps({ focusable: true }).tabIndex).toBe(0);
        expect(chartMarkProps({ onOpen: () => undefined, focusable: false }).tabIndex).toBeUndefined();
    });

    it('lets the caller pick the role', () => {
        expect(chartMarkProps({ role: 'img' }).role).toBe('img');
        expect(chartMarkProps({ onOpen: () => undefined, role: 'img' }).role).toBe('img');
    });
});
