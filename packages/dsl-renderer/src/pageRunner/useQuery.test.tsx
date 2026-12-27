import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useQuery } from './useQuery.js';

type Runner = (payload?: unknown) => Promise<unknown>;

function deferred<T>() {
	let resolve!: (value: T) => void;
	let reject!: (error: Error) => void;
	const promise = new Promise<T>((res, rej) => {
		resolve = res;
		reject = rej;
	});
	return { promise, resolve, reject };
}

// The state update of `refresh` flushes when act's callback returns: start it in one act, await it in another.
async function refreshNow(refresh: () => Promise<void>): Promise<void> {
	let settled!: Promise<void>;
	act(() => {
		settled = refresh();
	});
	await act(async () => {
		await settled;
	});
}

function setHidden(hidden: boolean) {
	Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
	document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
	vi.useRealTimers();
	setHidden(false);
	// Drop the own property set by setHidden: the prototype getter of jsdom is back.
	Reflect.deleteProperty(document, 'visibilityState');
});

describe('useQuery: loading, data, error', () => {
	it('is loading until the first answer, then holds the data', async () => {
		const runner = vi.fn<Runner>(async () => ({ ok: true, n: 1 }));
		const { result } = renderHook(() => useQuery<{ n: number }>(runner, { id: 'a' }));
		expect(result.current.loading).toBe(true);
		await waitFor(() => expect(result.current.loading).toBe(false));
		expect(result.current.data).toEqual({ ok: true, n: 1 });
		expect(result.current.error).toBeUndefined();
		expect(runner).toHaveBeenCalledWith({ id: 'a' });
	});

	it('reports a rejection as its message and keeps the last good data', async () => {
		const runner = vi.fn<Runner>().mockResolvedValueOnce({ n: 1 }).mockRejectedValueOnce(new Error('daemon down'));
		const { result } = renderHook(() => useQuery<{ n: number }>(runner, { id: 'a' }));
		await waitFor(() => expect(result.current.data).toEqual({ n: 1 }));
		await refreshNow(result.current.refresh);
		expect(result.current.error).toBe('daemon down');
		expect(result.current.data).toEqual({ n: 1 });
		expect(result.current.loading).toBe(false);
	});

	it('a good answer after a failure clears the error', async () => {
		const runner = vi.fn<Runner>().mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce({ n: 2 });
		const { result } = renderHook(() => useQuery<{ n: number }>(runner, {}));
		await waitFor(() => expect(result.current.error).toBe('x'));
		await refreshNow(result.current.refresh);
		expect(result.current.error).toBeUndefined();
		expect(result.current.data).toEqual({ n: 2 });
	});
});

describe('useQuery: parameters', () => {
	it('reads again when a parameter changes, and drops the answer of the previous parameters (latest wins)', async () => {
		const first = deferred<unknown>();
		const second = deferred<unknown>();
		const runner = vi.fn<Runner>().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
		const { result, rerender } = renderHook(({ id }) => useQuery<{ id: string }>(runner, { id }), { initialProps: { id: 'a' } });
		rerender({ id: 'b' });
		await waitFor(() => expect(runner).toHaveBeenCalledTimes(2));
		second.resolve({ id: 'b' });
		await waitFor(() => expect(result.current.data).toEqual({ id: 'b' }));
		first.resolve({ id: 'a' });
		await act(async () => {
			await first.promise;
		});
		expect(result.current.data).toEqual({ id: 'b' });
	});

	it('does not read again for an equal parameter object built anew on every render', async () => {
		const runner = vi.fn<Runner>(async () => ({}));
		const { rerender } = renderHook(() => useQuery(runner, { id: 'a', n: 1 }));
		rerender();
		rerender();
		await waitFor(() => expect(runner).toHaveBeenCalledTimes(1));
		expect(runner).toHaveBeenCalledTimes(1);
	});

	it('null parameters mean nothing to ask: no request, no data, not loading', async () => {
		const runner = vi.fn<Runner>(async () => ({}));
		const { result } = renderHook(() => useQuery(runner, null));
		expect(result.current.loading).toBe(false);
		expect(result.current.data).toBeUndefined();
		expect(runner).not.toHaveBeenCalled();
	});

	it('clears the data when the parameters turn to null', async () => {
		const runner = vi.fn<Runner>(async () => ({ n: 1 }));
		const { result, rerender } = renderHook(({ p }) => useQuery(runner, p), { initialProps: { p: { id: 'a' } as Record<string, unknown> | null } });
		await waitFor(() => expect(result.current.data).toEqual({ n: 1 }));
		rerender({ p: null });
		expect(result.current.data).toBeUndefined();
	});

	it('no runner (a page that does not declare the query) is a loud error, not a silent idle', () => {
		const { result } = renderHook(() => useQuery(undefined, {}));
		expect(result.current.error).toMatch(/\$queries/);
		expect(result.current.loading).toBe(false);
	});
});

describe('useQuery: pace', () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	it('asks again after the delay the caller gives from the answer; null stops', async () => {
		const runner = vi.fn<Runner>(async () => ({ done: runner.mock.calls.length >= 3 }));
		const pace = (data: { done: boolean } | undefined) => (data?.done === true ? null : 2000);
		renderHook(() => useQuery<{ done: boolean }>(runner, {}, { paceMs: pace }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(runner).toHaveBeenCalledTimes(1);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(2000);
		});
		expect(runner).toHaveBeenCalledTimes(2);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(2000);
		});
		expect(runner).toHaveBeenCalledTimes(3);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(20_000);
		});
		expect(runner).toHaveBeenCalledTimes(3);
	});

	it('the next request starts when the previous answer arrived, never while one is in flight', async () => {
		const slow = deferred<unknown>();
		const runner = vi.fn<Runner>().mockReturnValueOnce(slow.promise).mockResolvedValue({});
		renderHook(() => useQuery(runner, {}, { paceMs: () => 1000 }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(5000);
		});
		expect(runner).toHaveBeenCalledTimes(1);
		slow.resolve({});
		await act(async () => {
			await vi.advanceTimersByTimeAsync(1000);
		});
		expect(runner).toHaveBeenCalledTimes(2);
	});

	it('a hidden tab skips the request and one read happens when it shows again', async () => {
		const runner = vi.fn<Runner>(async () => ({}));
		renderHook(() => useQuery(runner, {}, { paceMs: () => 1000 }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(runner).toHaveBeenCalledTimes(1);
		act(() => setHidden(true));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(10_000);
		});
		expect(runner).toHaveBeenCalledTimes(1);
		act(() => setHidden(false));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(0);
		});
		expect(runner).toHaveBeenCalledTimes(2);
	});

	it('stops asking after unmount', async () => {
		const runner = vi.fn<Runner>(async () => ({}));
		const { unmount } = renderHook(() => useQuery(runner, {}, { paceMs: () => 1000 }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(0);
		});
		unmount();
		await act(async () => {
			await vi.advanceTimersByTimeAsync(10_000);
		});
		expect(runner).toHaveBeenCalledTimes(1);
	});

	it('refresh asks now and restarts the pace', async () => {
		const runner = vi.fn<Runner>(async () => ({}));
		const { result } = renderHook(() => useQuery(runner, {}, { paceMs: () => 1000 }));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(0);
		});
		await refreshNow(result.current.refresh);
		expect(runner).toHaveBeenCalledTimes(2);
	});
});
