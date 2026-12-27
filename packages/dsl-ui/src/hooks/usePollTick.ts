import { useEffect, useRef, useState } from 'react';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

/** Options of {@link usePollTick}. */
export interface UsePollTickOptions {
	/** Count only while something wants fresh data (a card is open, a status is not final). No timer exists while false. */
	active: boolean;
	/** Milliseconds between two ticks. Default 1000. May change between renders (a quick pace while waiting, a slow one after a refusal). A value that is not a positive finite number warns once and falls back to the default. */
	intervalMs?: number;
}

const DEFAULT_INTERVAL_MS = 1000;

/**
 * A counter that goes up by one every `intervalMs` while `active`, for a component that re-reads data on each tick:
 * `useEffect(() => { void read(); }, [tick])`. The read itself belongs to the host (a `$actions` handler of the page): a named handler called
 * while its previous call still runs is ignored, so a slow answer never piles requests up.
 * A tick that falls while the tab is hidden is skipped; the tab becoming visible again counts once at once, so the data is fresh when the user looks.
 */
export function usePollTick({ active, intervalMs = DEFAULT_INTERVAL_MS }: UsePollTickOptions): number {
	const [tick, setTick] = useState(0);
	// True while a tick was skipped because the tab was hidden: the next visibility change to visible catches up once.
	const skippedRef = useRef(false);

	const intervalOk = typeof intervalMs === 'number' && Number.isFinite(intervalMs) && intervalMs > 0;
	if (!intervalOk) {
		reportAuthoringMistake(`usePollTick: intervalMs must be a positive finite number, received ${String(intervalMs)}; using ${DEFAULT_INTERVAL_MS} ms.`);
	}
	const period = intervalOk ? intervalMs : DEFAULT_INTERVAL_MS;

	useEffect(() => {
		if (!active) {
			skippedRef.current = false;
			return;
		}
		const id = setInterval(() => {
			if (document.visibilityState === 'hidden') {
				skippedRef.current = true;
				return;
			}
			setTick(t => t + 1);
		}, period);
		const onVisible = (): void => {
			if (document.visibilityState === 'visible' && skippedRef.current) {
				skippedRef.current = false;
				setTick(t => t + 1);
			}
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			clearInterval(id);
			document.removeEventListener('visibilitychange', onVisible);
		};
	}, [active, period]);

	return tick;
}
