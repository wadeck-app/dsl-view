import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
import { ChartTip } from './_ChartTip.js';
import { ChartFrame, chartMarkProps, useChartHover } from './ChartFrame.js';

const move = (el: Element, x: number, y: number) => fireEvent.mouseMove(el, { clientX: x, clientY: y });

beforeEach(() => resetReportedMessages());

describe('useChartHover', () => {
	it('starts with nothing lit and gives the tooltip an id', () => {
		const { result } = renderHook(() => useChartHover());
		expect(result.current.hi).toBeNull();
		expect(result.current.tip).toBeNull();
		expect(result.current.tipId).not.toBe('');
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

	const focusEvent = (rect: Partial<DOMRect>) => ({ currentTarget: { getBoundingClientRect: () => rect } }) as unknown as React.FocusEvent<Element>;

	it('lights a column on focus without a tooltip when the mark gives no lines', () => {
		const { result } = renderHook(() => useChartHover());
		act(() => result.current.focus(1).onFocus(focusEvent({})));
		expect(result.current.hi).toBe(1);
		expect(result.current.tip).toBeNull();
		act(() => result.current.focus(1).onBlur());
		expect(result.current.hi).toBeNull();
	});

	it('opens the tooltip under the focused mark when it gives lines, and closes it on blur', () => {
		const { result } = renderHook(() => useChartHover());
		act(() => result.current.focus(1, ['Mar', '22 orders']).onFocus(focusEvent({ left: 100, width: 40, bottom: 200 })));
		expect(result.current.tip).toStrictEqual({ x: 120, y: 186, lines: ['Mar', '22 orders'] });
		act(() => result.current.focus(1, ['Mar']).onBlur());
		expect(result.current.tip).toBeNull();
	});
});

describe('useChartHover stop', () => {
	it('gives a mark everything it needs: a focus stop described by the tooltip, with the hover and focus handlers', () => {
		const { result } = renderHook(() => useChartHover());
		const props = result.current.stop(3, ['Title']);
		expect(props.tabIndex).toBe(0);
		expect(props['aria-describedby']).toBe(result.current.tipId);
		expect(typeof props.onMouseMove).toBe('function');
		expect(typeof props.onFocus).toBe('function');
		expect(typeof props.onBlur).toBe('function');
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

	it('draws every line in the body, the first one as the title, with the given id', () => {
		const { container } = render(<ChartTip tip={{ x: 100, y: 50, lines: ['Title', 'Detail'] }} id="tip-1" />);
		const tip = screen.getByRole('tooltip');
		expect(container.contains(tip)).toBe(false);
		expect(document.body.contains(tip)).toBe(true);
		expect(tip).toHaveAttribute('id', 'tip-1');
		expect(screen.getByText('Title')).toHaveClass('font-medium');
		expect(screen.getByText('Detail')).toHaveClass('text-muted');
	});

	it('wears the same card and layer as the other chart tooltips', () => {
		render(<ChartTip tip={{ x: 1, y: 1, lines: ['a'] }} />);
		expect(screen.getByRole('tooltip')).toHaveClass('fixed', 'z-[9999]', 'rounded-md', 'border-border', 'bg-surface', 'shadow-md', 'pointer-events-none');
	});

	it('is drawn in the theme scope of its host, so it wears the palette of the chart', () => {
		const { container } = render(
			<div data-theme-scope="dark">
				<span data-testid="host" />
			</div>
		);
		const scope = container.querySelector('[data-theme-scope]')!;
		render(<ChartTip tip={{ x: 1, y: 1, lines: ['a'] }} host={screen.getByTestId('host')} />);
		expect(scope.contains(screen.getByRole('tooltip'))).toBe(true);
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
});

function Demo() {
	const hover = useChartHover();
	return (
		<ChartFrame hover={hover} note={<p>Note</p>} legend={<p>Legend</p>}>
			<svg data-testid="svg">
				<rect data-testid="col" width={10} height={10} {...hover.over(0, ['Column 0', 'value 1'])} />
			</svg>
			<span data-testid="hi">{String(hover.hi)}</span>
		</ChartFrame>
	);
}

describe('ChartFrame', () => {
	it('puts the note above the drawing and the legend under it', () => {
		const { container } = render(
			<ChartFrame note={<p>Note</p>} legend={<p>Legend</p>}>
				<svg />
			</ChartFrame>
		);
		expect(Array.from(container.firstElementChild!.children).map(c => c.tagName.toLowerCase() + ':' + c.textContent)).toStrictEqual(['p:Note', 'svg:', 'p:Legend']);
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

	it('gives the tooltip the id of the hover, so a mark can point to it', () => {
		render(<Demo />);
		move(screen.getByTestId('col'), 10, 10);
		expect(screen.getByRole('tooltip').id).not.toBe('');
	});

	it('works without hover and shows no tooltip', () => {
		const { container } = render(
			<ChartFrame>
				<svg />
			</ChartFrame>
		);
		fireEvent.mouseLeave(container.firstElementChild!);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});

	it('takes class, style and an object ref for the frame', () => {
		const ref = React.createRef<HTMLDivElement>();
		const { container } = render(
			<ChartFrame className="w-full" style={{ height: 40 }} frameRef={ref}>
				<svg />
			</ChartFrame>
		);
		expect(ref.current).toBe(container.firstElementChild);
		expect(ref.current).toHaveClass('w-full');
		expect(ref.current).toHaveStyle({ height: '40px' });
	});

	it('takes a callback ref, even an inline one, without rendering in a loop', () => {
		const seen: (HTMLDivElement | null)[] = [];
		const { container } = render(
			<ChartFrame hover={undefined} frameRef={el => void seen.push(el)}>
				<svg />
			</ChartFrame>
		);
		expect(seen.at(-1)).toBe(container.firstElementChild);
		expect(seen.length).toBeLessThan(6);
	});

	it('is relative by default so a tooltip or overlay can anchor to it', () => {
		const { container } = render(
			<ChartFrame>
				<svg />
			</ChartFrame>
		);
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
		expect(props.className).toContain('cursor-pointer');
		(props.onClick as () => void)();
		(props.onKeyDown as (e: { key: string }) => void)({ key: 'Enter' });
		(props.onKeyDown as (e: { key: string }) => void)({ key: 'a' });
		expect(opened).toBe(2);
	});

	it('is inert without onOpen and not focusable: it only keeps its name', () => {
		const plain = chartMarkProps({ label: 'x' });
		expect(plain).toMatchObject({ tabIndex: undefined, role: undefined, 'aria-label': 'x', onClick: undefined, onKeyDown: undefined });
		expect(chartMarkProps({ label: 'x', onOpen: () => undefined, focusable: false }).tabIndex).toBeUndefined();
	});

	it('a focusable mark without onOpen is an image with a visible focus ring', () => {
		const props = chartMarkProps({ label: 'Mar: 22', focusable: true });
		expect(props.tabIndex).toBe(0);
		expect(props.role).toBe('img');
		expect(props.className).toContain('focus-visible:outline');
	});

	it('lets the caller pick the role', () => {
		expect(chartMarkProps({ label: 'x', role: 'img' }).role).toBe('img');
		expect(chartMarkProps({ label: 'x', onOpen: () => undefined, role: 'img' }).role).toBe('img');
	});

	it('reports a focusable mark without a name once', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		chartMarkProps({ focusable: true } as never);
		chartMarkProps({ onOpen: () => undefined, label: '  ' });
		const reports = [...error.mock.calls, ...warn.mock.calls].filter(call => String(call[0]).includes('needs a label'));
		expect(reports).toHaveLength(1);
		error.mockRestore();
		warn.mockRestore();
	});
});
