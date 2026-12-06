import { useEffect, useRef, useState, type RefObject } from 'react';

export interface UseElementWidthOptions {
	/** Width returned until the element is measured (first render, no layout). Default 600. */
	fallback?: number;
	/** The width never goes below this value, so a collapsed or hidden element does not give a 0 px canvas. Default 0. */
	min?: number;
}

/**
 * Width of an element in px, kept up to date with a `ResizeObserver`. Use it when something draws at the real size of its box
 * (an SVG chart whose text must stay readable) rather than scaling a fixed viewBox.
 *
 * Returns `[ref, width]`: put `ref` on the element to measure. Without `ResizeObserver` the width is measured once on mount.
 */
export function useElementWidth<T extends HTMLElement>({ fallback = 600, min = 0 }: UseElementWidthOptions = {}): [RefObject<T | null>, number] {
	const ref = useRef<T | null>(null);
	const [width, setWidth] = useState(fallback);
	useEffect(() => {
		const el = ref.current;
		if (!el) {
			return;
		}
		const update = (): void => setWidth(Math.max(min, Math.floor(el.getBoundingClientRect().width)));
		update();
		if (typeof ResizeObserver === 'undefined') {
			return;
		}
		const observer = new ResizeObserver(update);
		observer.observe(el);
		return () => observer.disconnect();
	}, [min]);
	return [ref, width];
}
