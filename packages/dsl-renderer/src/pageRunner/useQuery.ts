import { useCallback, useEffect, useRef, useState } from 'react';

/** The runner a `$queries` entry puts on the page context (`ctx.<name>`): the payload fills the url placeholders, the answer is the response body, a failure rejects. */
export type QueryRunner = (payload?: unknown) => Promise<unknown>;

export interface UseQueryOptions<T> {
	/**
	 * Delay before the next read, given what the last read ended with; `null` stops. Without it the query is read once per set of parameters (and on `refresh`).
	 * The next read starts when the previous answer arrived, never while one is in flight; a hidden tab asks nothing and reads once when it shows again.
	 */
	paceMs?: (data: T | undefined, error: string | undefined) => number | null;
}

export interface QueryState<T> {
	/** The last good answer. Kept when a later read fails (then `error` is set too); cleared when the parameters change. */
	data: T | undefined;
	/** Why the last read failed, as the message of the rejection; undefined after a good answer. */
	error: string | undefined;
	/** True until the first answer for the current parameters. */
	loading: boolean;
	/** Reads now and restarts the pace. Settles when that read ended, whatever its outcome (read `error`/`data` after it). */
	refresh: () => Promise<void>;
}

// Parameters compared by value: an object built anew on every render must not read again.
function stableKey(value: unknown): string {
	return JSON.stringify(value, (_key, inner: unknown) =>
		inner !== null && typeof inner === 'object' && !Array.isArray(inner)
			? Object.fromEntries(Object.entries(inner as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
			: inner
	);
}

const NO_RUNNER = 'This read has no query behind it: declare it under `$queries` in the page and pass `$ctx.<name>` to the component.';

/**
 * Reads a `$queries` entry for a component: loading, last good data, error, latest-wins on the parameters, and an optional pace. The page runner owns the request
 * (url, placeholders, no notification); this hook owns the state a component would otherwise rebuild by hand.
 *
 * `params`: the payload of the read, or `null` when there is nothing to ask yet (no request, no data, not loading). Equal parameters are the same read.
 */
export function useQuery<T = unknown>(runner: QueryRunner | undefined, params: Record<string, unknown> | null, options: UseQueryOptions<T> = {}): QueryState<T> {
	const key = params === null ? null : stableKey(params);
	const runnerRef = useRef(runner);
	runnerRef.current = runner;
	const paramsRef = useRef(params);
	paramsRef.current = params;
	const paceRef = useRef(options.paceMs);
	paceRef.current = options.paceMs;

	const missing = runner === undefined;
	const [state, setState] = useState<Omit<QueryState<T>, 'refresh'>>({ data: undefined, error: undefined, loading: key !== null && !missing });
	const [tick, setTick] = useState(0);
	const waiters = useRef<Array<() => void>>([]);
	const lastKey = useRef<string | null | undefined>(undefined);

	useEffect(() => {
		const release = (): void => {
			const waiting = waiters.current;
			waiters.current = [];
			for (const resolve of waiting) {
				resolve();
			}
		};
		if (missing) {
			setState({ data: undefined, error: NO_RUNNER, loading: false });
			release();
			return;
		}
		if (key === null) {
			lastKey.current = null;
			setState({ data: undefined, error: undefined, loading: false });
			release();
			return;
		}
		if (lastKey.current !== key) {
			lastKey.current = key;
			setState({ data: undefined, error: undefined, loading: true });
		}

		let cancelled = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		let waitingForTab = false;

		const run = async (): Promise<void> => {
			if (document.visibilityState === 'hidden') {
				waitingForTab = true;
				return;
			}
			waitingForTab = false;
			let data: T | undefined;
			let error: string | undefined;
			try {
				data = (await runnerRef.current?.(paramsRef.current ?? undefined)) as T;
			} catch (caught) {
				error = caught instanceof Error ? caught.message : String(caught);
			}
			if (cancelled) {
				return;
			}
			setState((previous) => (error === undefined ? { data, error: undefined, loading: false } : { data: previous.data, error, loading: false }));
			release();
			const next = paceRef.current?.(error === undefined ? data : undefined, error);
			if (next !== null && next !== undefined) {
				timer = setTimeout(() => void run(), next);
			}
		};
		const onVisibility = (): void => {
			if (document.visibilityState !== 'hidden' && waitingForTab) {
				void run();
			}
		};
		document.addEventListener('visibilitychange', onVisibility);
		void run();
		return () => {
			cancelled = true;
			clearTimeout(timer);
			document.removeEventListener('visibilitychange', onVisibility);
		};
	}, [key, tick, missing]);

	const refresh = useCallback(
		() =>
			new Promise<void>((resolve) => {
				waiters.current.push(resolve);
				setTick((value) => value + 1);
			}),
		[]
	);
	return { ...state, refresh };
}
