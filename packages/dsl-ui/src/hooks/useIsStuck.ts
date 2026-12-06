import { useEffect, useRef, useState, type RefObject } from 'react';

/** The part of an `IntersectionObserverEntry` that decides whether the sentinel is above the viewport. */
export interface SentinelEntry {
	isIntersecting: boolean;
	boundingClientRect: { top: number };
}

/**
 * A sticky element counts as stuck once the sentinel placed just above it has left the viewport by the top,
 * under a fixed header of `topOffset` px. A sentinel below the viewport (a short window) is not a stuck bar.
 */
export function isStuck(sentinel: SentinelEntry, topOffset = 0): boolean {
	return !sentinel.isIntersecting && sentinel.boundingClientRect.top < topOffset;
}

/**
 * Tells whether a `position: sticky` element is currently stuck. Put `sentinel` on an empty element just above the sticky
 * element; `stuck` turns true when the page has scrolled past it, e.g. to switch the bar to a compact layout.
 * Without `IntersectionObserver` it stays false.
 */
export function useIsStuck<T extends HTMLElement>(topOffset = 0): { sentinel: RefObject<T | null>; stuck: boolean } {
	const sentinel = useRef<T | null>(null);
	const [stuck, setStuck] = useState(false);
	useEffect(() => {
		const el = sentinel.current;
		if (!el || typeof IntersectionObserver === 'undefined') {
			return;
		}
		// The sentinel's viewport starts under the fixed header.
		const observer = new IntersectionObserver(
			(entries) => {
				const last = entries[entries.length - 1];
				if (last) {
					setStuck(isStuck(last, topOffset));
				}
			},
			{ rootMargin: `-${topOffset}px 0px 0px 0px` },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, [topOffset]);
	return { sentinel, stuck };
}
