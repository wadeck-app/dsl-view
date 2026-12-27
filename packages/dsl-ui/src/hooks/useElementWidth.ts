import { useEffect, useState } from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

export interface UseElementWidthOptions {
	/** The width returned until the element is measured (first render, no layout, server render). Default 0. */
	fallback?: number;
	/** The width never goes below this value, so a collapsed or hidden element does not give a 0 px canvas. Default 0. */
	min?: number;
}

/** A finite number from an option; anything else is reported once and replaced by the default. */
function finiteOr(name: string, value: unknown, fallback: number): number {
	if (typeof value === 'number' && Number.isFinite(value)) {
		return value;
	}
	reportAuthoringMistakeByKey(`useElementWidth.${name}`, () => `useElementWidth: \`${name}\` must be a finite number, received ${String(value)}; using ${fallback}.`);
	return fallback;
}

/**
 * Measured width (px, rounded down) of an element, kept up to date with a `ResizeObserver`: `fallback` (0) until measured, never under `min`.
 * Use it when something draws at the real size of its box (an SVG chart whose text must stay readable) rather than scaling a fixed viewBox.
 * Returns a callback ref, not a ref object: the element may mount after the first render (a chart that shows a placeholder while its data
 * loads), and an effect that ran once on an empty ref object would never measure it. The third value is the element itself, for the pointer
 * handlers of the caller. Without `ResizeObserver` the width is measured once.
 */
export function useElementWidth(options: UseElementWidthOptions = {}): [(element: HTMLElement | null) => void, number, HTMLElement | null] {
	const fallback = options.fallback === undefined ? 0 : finiteOr('fallback', options.fallback, 0);
	const min = options.min === undefined ? 0 : finiteOr('min', options.min, 0);
	const [element, setElement] = useState<HTMLElement | null>(null);
	const [measured, setMeasured] = useState<number | undefined>(undefined);
	useEffect(() => {
		if (!element) {
			return;
		}
		setMeasured(Math.floor(element.getBoundingClientRect().width));
		if (typeof ResizeObserver === 'undefined') {
			return;
		}
		const observer = new ResizeObserver(entries => {
			const first = entries[0];
			if (first) {
				setMeasured(Math.floor(first.contentRect.width));
			}
		});
		observer.observe(element);
		return () => observer.disconnect();
	}, [element]);
	return [setElement, measured === undefined ? fallback : Math.max(min, measured), element];
}
