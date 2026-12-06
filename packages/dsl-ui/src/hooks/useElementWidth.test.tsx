import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../components/dev/reportOnce.js';
import { useElementWidth } from './useElementWidth.js';
import type { UseElementWidthOptions } from './useElementWidth.js';

type ResizeCallback = (entries: Array<{ contentRect: { width: number } }>) => void;
let observers: FakeResizeObserver[] = [];

class FakeResizeObserver {
	disconnected = false;
	observed: Element[] = [];
	constructor(public callback: ResizeCallback) {
		observers.push(this);
	}
	observe(element: Element) {
		this.observed.push(element);
	}
	unobserve() {}
	disconnect() {
		this.disconnected = true;
	}
}

let boxWidth = 500;

function Probe({ options, mounted = true }: { options?: UseElementWidthOptions; mounted?: boolean }) {
	const [ref, width] = useElementWidth(options);
	return mounted ? <div ref={ref} data-testid="box">{width}</div> : <span data-testid="width">{width}</span>;
}

beforeEach(() => {
	resetReportedMessages();
	observers = [];
	boxWidth = 500;
	vi.stubGlobal('ResizeObserver', FakeResizeObserver);
	vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width: boxWidth }) as DOMRect);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('useElementWidth', () => {
	it('measures the element once mounted, rounding down', () => {
		boxWidth = 512.9;
		expect(render(<Probe />).getByTestId('box').textContent).toBe('512');
	});

	it('follows the element when it is resized', () => {
		const { getByTestId } = render(<Probe />);
		act(() => observers[0]!.callback([{ contentRect: { width: 321.7 } }]));
		expect(getByTestId('box').textContent).toBe('321');
	});

	it('observes the measured element and stops observing on unmount', () => {
		const { getByTestId, unmount } = render(<Probe />);
		expect(observers).toHaveLength(1);
		expect(observers[0]!.observed).toEqual([getByTestId('box')]);
		unmount();
		expect(observers[0]!.disconnected).toBe(true);
	});

	it('measures an element that mounts after the first render', () => {
		const { getByTestId, rerender } = render(<Probe mounted={false} />);
		expect(getByTestId('width').textContent).toBe('0');
		rerender(<Probe />);
		expect(getByTestId('box').textContent).toBe('500');
	});

	it('never goes below `min`, and `min` itself is allowed', () => {
		boxWidth = 100;
		const { getByTestId } = render(<Probe options={{ min: 240 }} />);
		expect(getByTestId('box').textContent).toBe('240');
		act(() => observers[0]!.callback([{ contentRect: { width: 241 } }]));
		expect(getByTestId('box').textContent).toBe('241');
	});

	it('has no minimum by default: a collapsed element gives 0', () => {
		boxWidth = 0;
		expect(render(<Probe />).getByTestId('box').textContent).toBe('0');
	});

	it('returns the fallback until an element is measured, 0 by default', () => {
		const withFallback = render(<Probe mounted={false} options={{ fallback: 333 }} />);
		expect(withFallback.getByTestId('width').textContent).toBe('333');
		withFallback.unmount();
		expect(render(<Probe mounted={false} />).getByTestId('width').textContent).toBe('0');
	});

	it('measures once and observes nothing when ResizeObserver does not exist', () => {
		vi.stubGlobal('ResizeObserver', undefined);
		boxWidth = 410;
		expect(render(<Probe />).getByTestId('box').textContent).toBe('410');
		expect(observers).toHaveLength(0);
	});

	it('reports a non-finite option once and uses the default', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		expect(render(<Probe options={{ min: Number.NaN }} />).getByTestId('box').textContent).toBe('500');
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('`min` must be a finite number'))).toBe(true);
	});
});
