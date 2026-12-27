import { isDev } from '@dsl-ui/components/dev/isDev.js';

/** The accent family of the theme (theme.css defines them per theme: `:root` / `.light` for light, `.dark` for dark). */
export const ACCENT_VARIABLES = ['--color-primary', '--color-primary-solid', '--color-primary-solid-hover', '--color-primary-light', '--color-primary-ink', '--color-on-primary'] as const;
export type AccentVariable = (typeof ACCENT_VARIABLES)[number];
export type AccentVariables = Record<AccentVariable, string>;

/**
 * The accent variables derived from ONE color (`solid`, the fill of a primary button). Pure: no DOM, no state.
 *
 * It overrides only the accent family, never backgrounds or text colors. Light and dark values live in the same
 * declaration through `light-dark()`, which picks by the `color-scheme` that theme.css sets per theme (`light` on
 * `:root`/`.light`, `dark` on `.dark`) - so it follows the nearest `ThemeScope` too, with no theme-specific rule, no
 * stylesheet-order or specificity concern, and no `dark:` variant.
 *
 * Needs `light-dark()`, `color-mix()` and relative colours (Chrome 123+, Safari 17.5+, Firefox 120+). See `warnIfAccentUnsupported`.
 */
export function accentVariables(solid: string): AccentVariables {
	const mix = (pct: number, other: string): string => `color-mix(in srgb, ${solid} ${pct}%, ${other})`;
	// 1 (white) below the luminance where black and white ink read equally well, 0 (black) above it.
	const ink = 'clamp(0, calc((0.179 - (0.2126 * r + 0.7152 * g + 0.0722 * b)) * 1000), 1)';
	const inkOf = (fill: string): string => `color(from ${fill} srgb-linear ${ink} ${ink} ${ink})`;
	// The accent as text or fill on the light surface: its OKLCH lightness is capped at 0.5 so a bright host accent (orange, lime, cyan) still reads at 4.5:1 on the page and muted backgrounds; darker accents are unchanged.
	const lightText = `oklch(from ${solid} min(l, 0.5) c h)`;
	const lightDark = (light: string, dark: string): string => `light-dark(${light}, ${dark})`;
	return {
		// Text and icons in the accent: the color with its lightness capped on light, a lighter tint on dark for contrast.
		'--color-primary': lightDark(lightText, mix(60, 'white')),
		'--color-primary-solid': solid,
		'--color-primary-solid-hover': mix(85, 'black'),
		// Tinted background: almost white on light, a deep tint on dark.
		'--color-primary-light': lightDark(mix(10, 'white'), mix(28, '#0b1120')),
		// Ink on the solid fill: white on a dark fill, black on a light one (relative colour syntax; it switches at the relative luminance 0.179 where black and white ink read equally well: an amber fill takes black, a blue one white).
		'--color-primary-ink': `color(from ${solid} srgb-linear ${ink} ${ink} ${ink})`,
		// Ink on a --color-primary fill (Badge, Avatar, selected options): that fill is the solid on light and the lighter tint on dark, so the ink is derived from each.
		'--color-on-primary': lightDark(inkOf(lightText), inkOf(mix(60, 'white'))),
	};
}

let warnedUnsupported = false;

/**
 * Development only, once per page load: warns when the browser cannot evaluate the accent declarations, in which case
 * the browser drops them and the theme's own accent stays, with no other sign of it. Does nothing where support cannot
 * be detected (no `CSS.supports`, e.g. jsdom): absence of the API is not evidence of a missing feature.
 */
export function warnIfAccentUnsupported(): void {
	if (warnedUnsupported || !isDev()) {
		return;
	}
	if (typeof CSS === 'undefined' || typeof CSS.supports !== 'function') {
		return;
	}
	const supported = CSS.supports('color', 'light-dark(red, blue)') && CSS.supports('color', 'color-mix(in srgb, red 50%, white)') && CSS.supports('color', 'color(from red srgb-linear r g b)');
	if (supported) {
		return;
	}
	warnedUnsupported = true;
	console.warn('[accent] this browser does not support light-dark(), color-mix() and relative colours such as color(from red srgb-linear r g b) (Chrome 123+, Safari 17.5+, Firefox 120+): the accent color is ignored and the theme accent is kept.');
}
