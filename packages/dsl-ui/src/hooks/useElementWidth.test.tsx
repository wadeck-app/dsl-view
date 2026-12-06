import { render, act } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useElementWidth } from './useElementWidth.js';

type Callback = () => void;
let observers: FakeResizeObserver[] = [];

class FakeResizeObserver {
	disconnected = false;
	observed: Element[] = [];
	constructor(public callback: Callback) {
		observers.push(this);
	}
	observe(el: Element) {
		this.observed.push(el);
	}
	unobserve() {}
	disconnect() {
		this.disconnected = true;
	}
}

let boxWidth = 500;

function Probe({ fallback, min }: { fallback?: number; min?: number }) {
	const [ref, width] = useElementWidth<HTMLDivElement>({ fallback, min });
	return <div ref={ref} data-testid="box">{width}</div>;
}

beforeEach(() => {
	observers = [];
	boxWidth = 500;
	vi.stubGlobal('ResizeObserver', FakeResizeObserver);
	vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width: boxWidth }) as DOMRect);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('useElementWidth', () => {
	it('measures the element once mounted, rounding down', () => {
		boxWidth = 512.9;
		const { getByTestId } = render(<Probe />);
		expect(getByTestId('box').textContent).toBe('512');
	});

	it('follows the element when it is resized', () => {
		const { getByTestId } = render(<Probe />);
		expect(getByTestId('box').textContent).toBe('500');
		boxWidth = 321;
		act(() => observers[0]!.callback());
		expect(getByTestId('box').textContent).toBe('321');
	});

	it('observes the measured element and stops observing on unmount', () => {
		const { getByTestId, unmount } = render(<Probe />);
		expect(observers).toHaveLength(1);
		expect(observers[0]!.observed).toEqual([getByTestId('box')]);
		unmount();
		expect(observers[0]!.disconnected).toBe(true);
	});

	it('never goes below `min`, and `min` itself is allowed', () => {
		boxWidth = 100;
		const { getByTestId } = render(<Probe min={240} />);
		expect(getByTestId('box').textContent).toBe('240');
		boxWidth = 240;
		act(() => observers[0]!.callback());
		expect(getByTestId('box').textContent).toBe('240');
		boxWidth = 241;
		act(() => observers[0]!.callback());
		expect(getByTestId('box').textContent).toBe('241');
	});

	it('has no minimum by default: a collapsed element gives 0', () => {
		boxWidth = 0;
		const { getByTestId } = render(<Probe />);
		expect(getByTestId('box').textContent).toBe('0');
	});

	it('measures once and observes nothing when ResizeObserver does not exist', () => {
		vi.stubGlobal('ResizeObserver', undefined);
		boxWidth = 410;
		const { getByTestId } = render(<Probe />);
		expect(getByTestId('box').textContent).toBe('410');
		expect(observers).toHaveLength(0);
	});

	it('returns the fallback before the first measure (server render)', () => {
		function Server() {
			const [, width] = useElementWidth<HTMLDivElement>({ fallback: 333 });
			return <span>{width}</span>;
		}
		const { container } = render(<Server />);
		// No element carries the ref: nothing to measure, the fallback stays.
		expect(container.textContent).toBe('333');
	});

	it('defaults the fallback to 600 without options', () => {
		function Server() {
			const [, width] = useElementWidth<HTMLDivElement>();
			return <span>{width}</span>;
		}
		expect(render(<Server />).container.textContent).toBe('600');
	});
});
