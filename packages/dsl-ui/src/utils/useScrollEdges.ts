import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';

// scrollWidth / scrollLeft round, so a box that fits exactly can report one pixel more: ignore that.
const TOLERANCE_PX = 1;

/** Where more content waits, and the box a cue has to cover. */
export interface ScrollEdges {
	/** Content is hidden on the left of the box (right in a right-to-left box: physical sides, not logical ones). */
	left: boolean;
	/** Content is hidden on the right of the box. */
	right: boolean;
	/** Height of the visible part of the box (without a horizontal scrollbar), and the thickness of that scrollbar. */
	height: number;
	scrollbarHeight: number;
	/** Thickness of a vertical scrollbar, which a right-hand cue must stay clear of. */
	scrollbarWidth: number;
	/** Width of the visible part of the box (without a vertical scrollbar), 0 while nothing scrolls sideways. */
	width: number;
}

const NONE: ScrollEdges = { left: false, right: false, height: 0, scrollbarHeight: 0, scrollbarWidth: 0, width: 0 };

function measureEdges(el: HTMLElement): ScrollEdges {
	const max = el.scrollWidth - el.clientWidth;
	if (max <= TOLERANCE_PX) {
		return NONE;
	}
	// Right-to-left boxes count scrollLeft from 0 (start, on the right) down to -max.
	const rtl = typeof getComputedStyle === 'function' && getComputedStyle(el).direction === 'rtl';
	const left = rtl ? el.scrollLeft + max > TOLERANCE_PX : el.scrollLeft > TOLERANCE_PX;
	const right = rtl ? -el.scrollLeft > TOLERANCE_PX : max - el.scrollLeft > TOLERANCE_PX;
	return {
		left,
		right,
		height: el.clientHeight,
		scrollbarHeight: Math.max(0, el.offsetHeight - el.clientHeight),
		scrollbarWidth: Math.max(0, el.offsetWidth - el.clientWidth),
		width: el.clientWidth,
	};
}

function sameEdges(a: ScrollEdges, b: ScrollEdges): boolean {
	return a.left === b.left && a.right === b.right && a.height === b.height && a.scrollbarHeight === b.scrollbarHeight && a.scrollbarWidth === b.scrollbarWidth && a.width === b.width;
}

/**
 * Which sides of a horizontally scrolling box still hide content, for a scroll cue (a shadow at that edge). Driven by the
 * box's `scroll` event (passive) and, where ResizeObserver exists, by a resize of the box or its first child; re-measured
 * when `deps` change (rows, columns). State only changes when a value does, so scrolling in the middle renders nothing.
 * The caller owns the ref (it may already be used for something else, like `useOverflowsY`).
 */
export function useScrollEdges<T extends HTMLElement>(ref: RefObject<T | null>, enabled: boolean, deps: ReadonlyArray<unknown>): ScrollEdges {
	const [edges, setEdges] = useState<ScrollEdges>(NONE);

	useLayoutEffect(() => {
		const el = ref.current;
		const next = enabled && el !== null ? measureEdges(el) : NONE;
		setEdges(prev => (sameEdges(prev, next) ? prev : next));
		// eslint-disable-next-line react-hooks/exhaustive-deps -- deps is the caller's list of what changes the content
	}, [enabled, ...deps]);

	useEffect(() => {
		const el = ref.current;
		if (!enabled || !el) {
			return;
		}
		const measure = () => {
			const next = measureEdges(el);
			setEdges(prev => (sameEdges(prev, next) ? prev : next));
		};
		el.addEventListener('scroll', measure, { passive: true });
		const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);
		observer?.observe(el);
		if (el.firstElementChild) {
			observer?.observe(el.firstElementChild);
		}
		return () => {
			el.removeEventListener('scroll', measure);
			observer?.disconnect();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- the ref object is stable
	}, [enabled]);

	return edges;
}
