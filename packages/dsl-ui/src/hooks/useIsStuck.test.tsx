import { act, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetReportedMessages } from '../components/dev/reportOnce.js';
import { isStuck, useIsStuck } from './useIsStuck.js';

describe('isStuck', () => {
	it('is stuck once the sentinel left the viewport by the top', () => {
		expect(isStuck({ isIntersecting: false, boundingClientRect: { top: -12 } })).toBe(true);
	});
	it('is not stuck while the sentinel is visible', () => {
		expect(isStuck({ isIntersecting: true, boundingClientRect: { top: -12 } })).toBe(false);
	});
	it('is not stuck when the sentinel is below the viewport', () => {
		expect(isStuck({ isIntersecting: false, boundingClientRect: { top: 1200 } })).toBe(false);
	});
	it('compares the top with the fixed header: at the header edge it is not stuck yet, one pixel above it is', () => {
		expect(isStuck({ isIntersecting: false, boundingClientRect: { top: 48 } }, 48)).toBe(false);
		expect(isStuck({ isIntersecting: false, boundingClientRect: { top: 47 } }, 48)).toBe(true);
	});
});

type Entry = { isIntersecting: boolean; boundingClientRect: { top: number } };
let observers: FakeIntersectionObserver[] = [];

class FakeIntersectionObserver {
	disconnected = false;
	observed: Element[] = [];
	constructor(
		public callback: (entries: Entry[]) => void,
		public options: IntersectionObserverInit,
	) {
		observers.push(this);
	}
	observe(el: Element) {
		this.observed.push(el);
	}
	disconnect() {
		this.disconnected = true;
	}
}

function Probe({ offset }: { offset?: number }) {
	const { sentinel, stuck } = useIsStuck<HTMLDivElement>(offset);
	return (
		<div>
			<div ref={sentinel} data-testid="sentinel" />
			<span data-testid="state">{String(stuck)}</span>
		</div>
	);
}

beforeEach(() => {
	resetReportedMessages();
	observers = [];
	vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
});
afterEach(() => {
	vi.unstubAllGlobals();
});

describe('useIsStuck', () => {
	it('observes the sentinel, with the viewport starting under the fixed header', () => {
		const { getByTestId } = render(<Probe offset={56} />);
		expect(observers).toHaveLength(1);
		expect(observers[0]!.observed).toEqual([getByTestId('sentinel')]);
		expect(observers[0]!.options.rootMargin).toBe('-56px 0px 0px 0px');
	});

	it('is not stuck at first, turns stuck when the sentinel leaves by the top and back when it returns', () => {
		const { getByTestId } = render(<Probe offset={56} />);
		expect(getByTestId('state').textContent).toBe('false');
		act(() => observers[0]!.callback([{ isIntersecting: false, boundingClientRect: { top: -4 } }]));
		expect(getByTestId('state').textContent).toBe('true');
		act(() => observers[0]!.callback([{ isIntersecting: true, boundingClientRect: { top: 80 } }]));
		expect(getByTestId('state').textContent).toBe('false');
	});

	it('reads the last entry of a batch', () => {
		const { getByTestId } = render(<Probe />);
		act(() =>
			observers[0]!.callback([
				{ isIntersecting: false, boundingClientRect: { top: -4 } },
				{ isIntersecting: true, boundingClientRect: { top: 10 } },
			]),
		);
		expect(getByTestId('state').textContent).toBe('false');
	});

	it('ignores an empty batch', () => {
		const { getByTestId } = render(<Probe />);
		act(() => observers[0]!.callback([]));
		expect(getByTestId('state').textContent).toBe('false');
	});

	it('watches again when the header height changes, and disconnects the old observer', () => {
		const { rerender } = render(<Probe offset={0} />);
		rerender(<Probe offset={40} />);
		expect(observers).toHaveLength(2);
		expect(observers[0]!.disconnected).toBe(true);
		expect(observers[1]!.options.rootMargin).toBe('-40px 0px 0px 0px');
	});

	it('disconnects on unmount', () => {
		const { unmount } = render(<Probe />);
		unmount();
		expect(observers[0]!.disconnected).toBe(true);
	});

	it('stays not stuck without IntersectionObserver', () => {
		vi.stubGlobal('IntersectionObserver', undefined);
		const { getByTestId } = render(<Probe />);
		expect(getByTestId('state').textContent).toBe('false');
	});

	it('reports a topOffset that is not a finite number once and reads it as 0', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Probe offset={Number.NaN} />);
		expect(observers[0]!.options.rootMargin).toBe('-0px 0px 0px 0px');
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('topOffset must be a finite number'))).toBe(true);
		error.mockRestore();
		warn.mockRestore();
	});

	it('leaves no observer connected after a StrictMode double mount and an unmount', () => {
		const { unmount } = render(
			<StrictMode>
				<Probe />
			</StrictMode>
		);
		unmount();
		expect(observers.length).toBeGreaterThan(0);
		expect(observers.every(observer => observer.disconnected)).toBe(true);
	});
});
