import React, { useEffect, useRef, useState } from 'react';

/**
 * How a button that waits for a request shows it. Every style keeps the button the exact size it has at rest: the label is never
 * swapped for a longer or shorter one and nothing is added to the flow.
 *
 * - `spinner`: a small rotating arc before the label (the original look; it widens the button by the arc and its gap).
 * - `sweep`: a soft band of light crosses the button, label untouched.
 * - `dots`: the label gives way to three dots that wave.
 * - `bar`: a thin line slides along the bottom edge, label slightly dimmed.
 * - `pulse`: the button breathes and a ring ripples out of it.
 * - `orbit`: a point of light travels around the border (best on a filled button).
 * - `fill`: a tint fills the button from the left, fast then ever slower (it never reaches the end by itself), like the progress line of a page load.
 * - `ring`: the label fades out and a ring spins at the centre (the button keeps its width), like a payment button.
 * - `sparkle`: tiny stars float up from the top edge and fade, outside the box (the button does not clip them).
 * - `shimmer`: a highlight moves through the letters of the label; the box stays still.
 * - `glow`: a soft halo of the accent breathes around the button, outside the box.
 * - `stripes`: low-contrast diagonal barber-pole stripes move across the button, clipped to its shape.
 * - `none`: no effect; the button is still busy and not clickable. For a wrapper that draws its own effect around the button (a module's fork).
 *
 * Every layer is absolutely placed, `aria-hidden` and `pointer-events-none`; each style has a calm static answer to `prefers-reduced-motion`.
 */
export const LOADING_STYLES = ['spinner', 'sweep', 'dots', 'bar', 'pulse', 'orbit', 'fill', 'ring', 'sparkle', 'shimmer', 'glow', 'stripes', 'none'] as const;
export type LoadingStyle = (typeof LOADING_STYLES)[number];
/** The styles that draw a layer over the button: every one but the arc of `spinner` and the nothing of `none`. */
export type LayeredLoadingStyle = Exclude<LoadingStyle, 'spinner' | 'none'>;

/**
 * The style of every button that does not name one: `sweep`, because it works on every variant and never changes the size of the button
 * (the `spinner` widens it, and a swapped label such as "Saving..." does too). One effect everywhere keeps the apps consistent.
 */
export const DEFAULT_LOADING_STYLE: LoadingStyle = 'sweep';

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

/** Classes added to the button itself while a style is on screen. */
export const LOADING_BUTTON_CLASSES: Record<LayeredLoadingStyle, string> = {
	sweep: 'relative overflow-hidden',
	dots: 'relative overflow-hidden',
	bar: 'relative overflow-hidden',
	pulse: 'relative animate-dsl-pulse motion-reduce:animate-none',
	orbit: 'relative overflow-hidden',
	fill: 'relative overflow-hidden',
	ring: 'relative overflow-hidden',
	// No overflow-hidden for the two that float outside the box.
	sparkle: 'relative',
	shimmer: 'relative',
	glow: 'relative',
	stripes: 'relative overflow-hidden',
};

/** Classes of the wrapper around the label while a style is on screen (the label stays in the flow, above the layer). */
export const LOADING_LABEL_CLASSES: Record<LayeredLoadingStyle, string> = {
	sweep: '',
	dots: 'opacity-0',
	bar: 'opacity-80',
	pulse: 'animate-dsl-breathe motion-reduce:animate-none',
	orbit: '',
	fill: '',
	// Fades out as the ring arrives; with reduced motion it is simply gone.
	ring: 'animate-dsl-fade-out motion-reduce:animate-none motion-reduce:opacity-0',
	// The letters carry a moving highlight: -webkit-text-fill-color (not `color`) keeps currentColor usable in the gradient. Reduced motion: plain, slightly dimmed text.
	shimmer:
		'animate-dsl-shimmer bg-clip-text bg-[length:200%_100%] bg-[linear-gradient(100deg,color-mix(in_srgb,currentColor_82%,transparent)_34%,currentColor_50%,color-mix(in_srgb,currentColor_82%,transparent)_66%)] [-webkit-text-fill-color:transparent] motion-reduce:animate-none motion-reduce:bg-none motion-reduce:opacity-75 motion-reduce:[-webkit-text-fill-color:currentColor]',
	sparkle: '',
	glow: '',
	stripes: '',
};

const DOT_DELAYS = ['0ms', '160ms', '320ms'] as const;

// The accent of the floating effects: they spill outside the button, over the page, so the ink of a filled button (white) would vanish there.
const ACCENT_INK = 'text-primary [[data-dsl-button=danger]_&]:text-danger [[data-dsl-button=danger-outline]_&]:text-danger [[data-dsl-button=success]_&]:text-success';

// Each sparkle: where it starts on the top band (left, top), how far it drifts sideways, its size, and a NEGATIVE delay so the first frame is already populated.
const SPARKLES = [
	{ left: '8%', top: '10%', dx: '-5px', size: 8, delay: '-0.1s', duration: '1.7s' },
	{ left: '24%', top: '-2%', dx: '3px', size: 11, delay: '-0.9s', duration: '1.9s' },
	{ left: '41%', top: '0%', dx: '-3px', size: 7, delay: '-0.5s', duration: '1.6s' },
	{ left: '58%', top: '-4%', dx: '4px', size: 10, delay: '-1.3s', duration: '2s' },
	{ left: '74%', top: '0%', dx: '-2px', size: 8, delay: '-0.3s', duration: '1.8s' },
	{ left: '92%', top: '12%', dx: '6px', size: 9, delay: '-1.1s', duration: '1.75s' },
] as const;
const STAR = 'polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%)';

/** The animated layer of a style, absolutely placed over the button: it never takes room in the layout. */
export function LoadingLayer({ style }: { style: LayeredLoadingStyle }): React.ReactElement | null {
	switch (style) {
		case 'sweep':
			return (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute inset-y-0 -left-full w-full animate-dsl-sweep motion-reduce:hidden"
					style={{ background: 'linear-gradient(100deg, transparent 20%, color-mix(in srgb, currentColor 38%, transparent) 50%, transparent 80%)' }}
				/>
			);
		case 'dots':
			return (
				<span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center gap-1">
					{DOT_DELAYS.map(delay => (
						<span key={delay} className="h-1.5 w-1.5 rounded-full bg-current animate-dsl-dot motion-reduce:animate-none" style={{ animationDelay: delay }} />
					))}
				</span>
			);
		case 'bar':
			return (
				<span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 overflow-hidden">
					<span className="block h-full w-2/5 animate-dsl-bar rounded-full bg-current motion-reduce:hidden" />
				</span>
			);
		case 'orbit':
			return (
				<span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden rounded-[inherit] bg-inherit">
					<span
						className="aspect-square w-[250%] shrink-0 animate-dsl-orbit motion-reduce:animate-none"
						style={{ background: 'conic-gradient(from 0deg, transparent 0 62%, currentColor 100%)' }}
					/>
					<span className="absolute inset-[2px] rounded-[inherit] bg-inherit" />
				</span>
			);
		case 'fill':
			return (
				<span
					aria-hidden="true"
					data-loading-fill=""
					className="pointer-events-none absolute inset-0 origin-left animate-dsl-fill motion-reduce:hidden"
					style={{ background: 'color-mix(in srgb, currentColor 24%, transparent)' }}
				/>
			);
		case 'ring':
			return (
				<span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
					<svg viewBox="0 0 24 24" fill="none" strokeWidth="3" strokeLinecap="round" className="h-4 w-4 animate-dsl-ring-in motion-reduce:animate-none">
						<circle cx="12" cy="12" r="9" stroke="currentColor" opacity="0.25" />
						<g className="origin-center animate-spin motion-reduce:animate-none">
							<path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" />
						</g>
					</svg>
				</span>
			);
		case 'sparkle':
			return (
				<span aria-hidden="true" className={`pointer-events-none absolute inset-0 ${ACCENT_INK}`}>
					{SPARKLES.map(p => (
						<span
							key={p.left}
							data-sparkle=""
							className="absolute block animate-dsl-sparkle bg-current opacity-90 motion-reduce:animate-none"
							style={
								{
									left: p.left,
									top: p.top,
									width: p.size,
									height: p.size,
									clipPath: STAR,
									animationDelay: p.delay,
									animationDuration: p.duration,
									'--dsl-dx': p.dx,
								} as React.CSSProperties
							}
						/>
					))}
				</span>
			);
		case 'glow':
			return (
				<span
					aria-hidden="true"
					className={`pointer-events-none absolute inset-0 rounded-[inherit] animate-dsl-glow motion-reduce:animate-none ${ACCENT_INK}`}
					// The resting halo is the reduced-motion look; the keyframes breathe around it.
					style={{ boxShadow: '0 0 7px 2px color-mix(in srgb, currentColor 35%, transparent)' }}
				/>
			);
		case 'stripes':
			return (
				<span
					aria-hidden="true"
					className="pointer-events-none absolute inset-0 animate-dsl-stripes motion-reduce:animate-none"
					style={{
						backgroundImage:
							'linear-gradient(45deg, color-mix(in srgb, currentColor 16%, transparent) 25%, transparent 25%, transparent 50%, color-mix(in srgb, currentColor 16%, transparent) 50%, color-mix(in srgb, currentColor 16%, transparent) 75%, transparent 75%)',
						backgroundSize: '16px 16px',
					}}
				/>
			);
		// No layer: pulse animates the button and its label, shimmer only the letters of the label.
		case 'pulse':
		case 'shimmer':
			return null;
	}
}

/** The disabled look (faded or muted fill) of a variant, which a button that is only waiting must not take. */
export function withoutDisabledLook(classes: string): string {
	return classes
		.split(' ')
		.filter(token => !token.startsWith('disabled:opacity') && !token.startsWith('disabled:bg-') && !token.startsWith('disabled:text-') && !token.startsWith('disabled:hover:bg-'))
		.join(' ');
}
