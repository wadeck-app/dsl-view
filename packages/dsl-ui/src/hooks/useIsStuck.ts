import { useEffect, useRef, useState, type RefObject } from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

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
 * `topOffset` is the height in px of a fixed header the sticky element sits under (the shell bar). The sentinel is watched against the
 * viewport, so the page itself must be the scroller: inside a scrolling box the hook does not see the box scroll.
 * Without `IntersectionObserver` it stays false. A `topOffset` that is not a finite number is reported once and read as 0.
 */
export function useIsStuck<T extends HTMLElement>(topOffset = 0): { sentinel: RefObject<T | null>; stuck: boolean } {
	const offset = Number.isFinite(topOffset) ? topOffset : 0;
	if (offset !== topOffset) {
		reportAuthoringMistakeByKey('useIsStuck.topOffset', () => `useIsStuck: topOffset must be a finite number of px, received ${String(topOffset)}; using 0.`);
	}
	const sentinel = useRef<T | null>(null);
	const [stuck, setStuck] = useState(false);
	useEffect(() => {
		const el = sentinel.current;
		if (!el || typeof IntersectionObserver === 'undefined') {
			return;
		}
		// The sentinel's viewport starts under the fixed header.
		const observer = new IntersectionObserver(
			entries => {
				const last = entries[entries.length - 1];
				if (last) {
					setStuck(isStuck(last, offset));
				}
			},
			{ rootMargin: `-${offset}px 0px 0px 0px` }
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, [offset]);
	return { sentinel, stuck };
}
