import React, { useEffect, useRef, useState } from 'react';

/**
 * How a button that waits for a request shows it. The button keeps the exact size it has at rest and its label is untouched.
 *
 * - `orbit` (default): a 2px lit ring turns just OUTSIDE the button border, touching it: two comets (the page ink at their heads, the accent
 *   in their tails) with a soft glow of the accent. It reads on a filled and on an outline button alike. With `prefers-reduced-motion`
 *   nothing turns: a calm, still ring of the accent mixed with white answers.
 * - `none`: no effect; the button is still busy and not clickable. For a wrapper that draws its own effect around the button (a module's fork).
 *
 * The ring layer is absolutely placed over the border (inset -2px): it takes no room, is never clipped (the button does not hide its overflow),
 * is `aria-hidden` and `pointer-events-none`. Its corners follow the button's radius (`inherit`) plus the 2px of the ring: they are approximate,
 * not an exact offset curve, which is invisible at 2px. A `stack` shaped button draws no ring.
 */
export const LOADING_STYLES = ['orbit', 'none'] as const;
export type LoadingStyle = (typeof LOADING_STYLES)[number];

/** The style of every button that does not name one: one effect everywhere keeps the apps consistent. */
export const DEFAULT_LOADING_STYLE: LoadingStyle = 'orbit';

/** Once shown, the animation stays at least this long, so it reads as "something happened" and not as a flicker (an instant action still answers the click). */
export const LOADING_MIN_VISIBLE_MS = 500;

/**
 * Whether the wait animation is on screen. It starts on the very render that is `loading` (the click frame: a wait that shows nothing for a
 * moment reads as a dead button) and, once `loading` ends, stays until LOADING_MIN_VISIBLE_MS has passed since it started.
 * The button is disabled the whole time `loading` is on: only the end of the animation is smoothed.
 */
export function useVisualLoading(loading: boolean): boolean {
	const [holding, setHolding] = useState(loading);
	const shownAt = useRef(loading ? Date.now() : 0);
	const holdingRef = useRef(holding);
	holdingRef.current = holding;

	useEffect(() => {
		if (loading) {
			shownAt.current = Date.now();
			setHolding(true);
			return undefined;
		}
		if (!holdingRef.current) {
			return undefined;
		}
		const remaining = Math.max(0, LOADING_MIN_VISIBLE_MS - (Date.now() - shownAt.current));
		const timer = setTimeout(() => setHolding(false), remaining);
		return () => clearTimeout(timer);
	}, [loading]);

	return loading || holding;
}

/** Class added to the button itself while the ring is on screen: the ring is positioned against it. No overflow-hidden: the ring lives outside the box. */
export const LOADING_BUTTON_CLASS = 'relative';

// The accent of the lights: the theme's solid primary, readable on the page behind an outline button.
const ACCENT = 'var(--color-primary-solid)';
// The head of a comet rides over the page (outside the button): the page ink, readable on a light and a dark page.
const INK_HEAD = 'var(--color-content)';

/**
 * A conic gradient of `count` comets evenly spaced around the turn: each tail fades in over `tail` percent of the turn and ends on its head.
 * `tail` must stay under the share of one comet (100 / count).
 */
export function comets(count: number, tail: number, head: string): string {
	const at = (n: number) => Math.round(n * 100) / 100;
	const stops = ['transparent 0%'];
	for (let i = 1; i <= count; i += 1) {
		const end = at((100 / count) * i);
		stops.push(`transparent ${at(end - tail)}%`, `${ACCENT} ${at(end - tail / 5)}%`, `${head} ${end}%`);
		if (end < 100) {
			stops.push(`transparent ${at(end + 0.1)}%`);
		}
	}
	return `conic-gradient(from 0deg, ${stops.join(', ')})`;
}

const TURNING_CLASSES = 'absolute left-1/2 top-1/2 aspect-square w-[260%] animate-dsl-ring-turn motion-reduce:hidden';

// Keeps only the outer 2px of the layer (its padding box minus its content box): the light is seen through that ring and nowhere else.
const RING_ONLY: React.CSSProperties = {
	padding: 2,
	WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
	WebkitMaskComposite: 'xor',
	mask: 'linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)',
};

/**
 * The lit ring of a waiting button, absolutely placed just outside its border: it never takes room in the layout nor catches a click.
 * The glow is a filter on the parent of the masked ring: a mask would cut a glow drawn by the ring itself.
 */
export function LoadingRing(): React.ReactElement {
	return (
		<span aria-hidden="true" data-loading-ring="" className="pointer-events-none absolute -inset-[2px] rounded-[inherit]" style={{ filter: `drop-shadow(0 0 3px ${ACCENT})` }}>
			<span className="absolute inset-0 overflow-hidden rounded-[inherit]" style={RING_ONLY}>
				<span className={TURNING_CLASSES} style={{ background: comets(2, 14, INK_HEAD) }} />
				<span className="absolute inset-0 hidden motion-reduce:block" style={{ background: `color-mix(in srgb, ${ACCENT} 55%, white)` }} />
			</span>
		</span>
	);
}

/** The disabled look (faded or muted fill) of a variant, which a button that is only waiting must not take. */
export function withoutDisabledLook(classes: string): string {
	return classes
		.split(' ')
		.filter(token => !token.startsWith('disabled:opacity') && !token.startsWith('disabled:bg-') && !token.startsWith('disabled:text-') && !token.startsWith('disabled:hover:bg-'))
		.join(' ');
}
