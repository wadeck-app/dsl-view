import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePollTick } from './usePollTick.js';

function setHidden(hidden: boolean): void {
	Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
	document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
	vi.useFakeTimers();
	setHidden(false);
});

afterEach(() => {
	vi.restoreAllMocks();
	vi.useRealTimers();
	// Drop the own property set by setHidden: the prototype getter of jsdom is back.
	Reflect.deleteProperty(document, 'visibilityState');
});

describe('usePollTick', () => {
	it('starts at 0 and counts one more every interval while active', () => {
		const { result } = renderHook(() => usePollTick({ active: true, intervalMs: 2000 }));
		expect(result.current).toBe(0);
		act(() => {
			vi.advanceTimersByTime(1999);
		});
		expect(result.current).toBe(0);
		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(result.current).toBe(1);
		act(() => {
			vi.advanceTimersByTime(4000);
		});
		expect(result.current).toBe(3);
	});

	it('starts no timer while inactive, and stops the one it had when it becomes inactive', () => {
		const { result, rerender } = renderHook(({ active }) => usePollTick({ active, intervalMs: 1000 }), { initialProps: { active: false } });
		act(() => {
			vi.advanceTimersByTime(5000);
		});
		expect(result.current).toBe(0);
		expect(vi.getTimerCount()).toBe(0);
		rerender({ active: true });
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(result.current).toBe(1);
		rerender({ active: false });
		expect(vi.getTimerCount()).toBe(0);
	});

	it('follows a changed interval from the next tick on', () => {
		const { result, rerender } = renderHook(({ ms }) => usePollTick({ active: true, intervalMs: ms }), { initialProps: { ms: 2000 } });
		act(() => {
			vi.advanceTimersByTime(2000);
		});
		expect(result.current).toBe(1);
		rerender({ ms: 10000 });
		act(() => {
			vi.advanceTimersByTime(9999);
		});
		expect(result.current).toBe(1);
		act(() => {
			vi.advanceTimersByTime(1);
		});
		expect(result.current).toBe(2);
	});

	it('does not count while the tab is hidden, and counts once at once when it is shown again', () => {
		const { result } = renderHook(() => usePollTick({ active: true, intervalMs: 1000 }));
		act(() => {
			setHidden(true);
			vi.advanceTimersByTime(5000);
		});
		expect(result.current).toBe(0);
		act(() => {
			setHidden(false);
		});
		expect(result.current).toBe(1);
	});

	it('does not count a return to visible when it never was hidden while active', () => {
		const { result } = renderHook(() => usePollTick({ active: true, intervalMs: 1000 }));
		act(() => {
			setHidden(false);
		});
		expect(result.current).toBe(0);
	});

	it('warns once and uses 1000 ms when the interval is not a positive finite number', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { result } = renderHook(() => usePollTick({ active: true, intervalMs: 0 }));
		act(() => {
			vi.advanceTimersByTime(1000);
		});
		expect(result.current).toBe(1);
		expect(warn.mock.calls.length + error.mock.calls.length).toBeGreaterThan(0);
	});
});
