import type { CSSProperties } from 'react';

import { reportAuthoringError } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

/** The custom properties a hue writes on an element. */
export const HUE_VARIABLES = ['--hue-tint', '--hue-ink', '--hue-fill'] as const;
export type HueVariable = (typeof HUE_VARIABLES)[number];
/** The inline style of a hue: custom properties, typed so it can be given to `style` (React's type has no custom-property keys). */
export type HueStyle = CSSProperties & Record<HueVariable, string>;
export type HueRole = 'tint' | 'ink' | 'fill';

/*
 * One number (the hue angle of OKLCH) gives a whole colour set, with FIXED lightness and chroma per theme, so a colour that comes from
 * data (a step's colour computed from its order) stays readable in both themes whatever the hue:
 * - ink on its tint: 4.5:1 or more;
 * - fill (a bar, a rule, a border) against the page surface: 3:1 or more.
 * `hueColors.test.ts` sweeps hue 0 to 360 in steps of 15 in both themes and pins both ratios. One lightness/chroma pair holds for the
 * whole circle, so there is no per-band adjustment. Chroma is kept low enough that most hues stay inside sRGB at these lightnesses
 * (the browser maps the rest into the gamut; lightness, which carries the contrast, is what the browser keeps).
 */
// @formatter:off
const PALETTE: Record<'light' | 'dark', Record<HueRole, { l: number; c: number }>> = {
	light: { tint: { l: 0.95, c: 0.04 }, ink: { l: 0.4, c: 0.1 }, fill: { l: 0.58, c: 0.14 } },
	dark:  { tint: { l: 0.3,  c: 0.05 }, ink: { l: 0.86, c: 0.09 }, fill: { l: 0.68, c: 0.14 } },
};
// @formatter:on

/** `oklch(L C H)` of a role in a theme, for a hue already made usable. */
export function hueOklch(theme: 'light' | 'dark', role: HueRole, hue: number): string {
	const { l, c } = PALETTE[theme][role];
	return `oklch(${l} ${c} ${hue})`;
}

/**
 * The inline custom properties of a hue. Light and dark sit in one `light-dark()` declaration, which follows the `color-scheme` that
 * theme.css sets per theme (so the nearest ThemeScope decides, with no `dark:` variant), as `accentVariables` does.
 * Needs `light-dark()` and `oklch()` (Chrome 123+, Safari 17.5+, Firefox 120+).
 */
export function hueVariables(hue: number): HueStyle {
	const both = (role: HueRole): string => `light-dark(${hueOklch('light', role, hue)}, ${hueOklch('dark', role, hue)})`;
	return { '--hue-tint': both('tint'), '--hue-ink': both('ink'), '--hue-fill': both('fill') };
}

/**
 * A hue the colours can be built from, or `undefined` for no hue. `undefined` and `null` mean "no value", silently. A number from 0 to 360
 * is kept (360 is the same colour as 0). A number outside that range is WRAPPED modulo 360 (-30 gives 330, 400 gives 40) and reported.
 * Anything that is not a finite number (text, NaN, Infinity, a boolean, an object) is reported and ignored.
 */
export function usableHue(component: string, hue: unknown): number | undefined {
	if (hue === undefined || hue === null) {
		return undefined;
	}
	if (typeof hue !== 'number' || !Number.isFinite(hue)) {
		reportAuthoringError(`[${component}] hue is ${JSON.stringify(hue) ?? String(hue)} (${typeof hue}): it takes a number from 0 to 360, it is ignored.`);
		return undefined;
	}
	if (hue >= 0 && hue <= 360) {
		return hue;
	}
	// Keep the result stable to 3 decimals: -0.1 % 360 style float noise would otherwise leak into the CSS.
	const wrapped = Math.round((((hue % 360) + 360) % 360) * 1000) / 1000;
	reportAuthoringError(`[${component}] hue is ${hue}: it takes a number from 0 to 360, it is wrapped modulo 360 to ${wrapped}.`);
	return wrapped;
}
