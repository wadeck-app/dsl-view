import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import plugin from 'tailwindcss/plugin.js';

/**
 * Tailwind preset for apps consuming dsl-ui.
 *
 *   // tailwind.config.ts
 *   import dslUiPreset, { dslUiContent } from '@wadeck-app/dsl-ui/tailwind-preset';
 *   export default {
 *     presets: [dslUiPreset],
 *     content: ['./index.html', './src/**\/*.{ts,tsx}', ...dslUiContent],
 *   };
 *
 * Spreading dslUiContent is required, not optional. Tailwind's resolveConfig does
 * not merge `content` from presets - it only reads the top-level config - so a
 * preset cannot contribute scan paths. Leave it out and Tailwind emits none of
 * dsl-ui's own classes: the build still succeeds and every dsl-ui component
 * renders unstyled.
 *
 * Pair it with the token values:
 *
 *   import '@wadeck-app/dsl-ui/theme.css';
 *
 * The preset owns the class-name-to-variable mapping and the dark-mode selector so
 * that consumers stop copying it. Copies drift: one app had mapped `content` onto
 * a --color-text variable this package never defines, and none of them mapped
 * `warning` or `bg` at all even though theme.css declares both.
 */

// Derived from this file's own location, so an app picks up dsl-ui's class names
// without knowing where npm placed the package (hoisted next to the app, or nested
// under it - both happen). This file sits at the package root, so its directory is
// the package root; resolving the package by name would need ./package.json to be
// exported, which it is not.
// Separators are normalised to forward slashes, never path.join: Tailwind scans
// content with fast-glob, which treats a backslash as an escape character rather
// than a separator, so a Windows path would match nothing.
const dslUiRoot = dirname(fileURLToPath(import.meta.url)).replace(/\\/g, '/');

/**
 * Scan paths for dsl-ui's own components, to spread into the consumer's `content`.
 *
 * Derived from this file's location, so an app does not need to know where npm put
 * the package (hoisted next to the app, or nested under it - both happen).
 *
 * This cannot live on the preset: Tailwind reads `content` from the top-level
 * config only, so anything a preset declares there is discarded without a warning.
 */
export const dslUiContent = [
	`${dslUiRoot}/src/**/*.{ts,tsx}`,
	// The package ships its sources: a class named only by a test or a story must not reach a consumer's stylesheet.
	`!${dslUiRoot}/src/**/*.{test,stories,testkit}.{ts,tsx}`,
];

/** @type {Partial<import('tailwindcss').Config>} */
const preset = {
	// Both selectors: dsl-ui's useTheme toggles a `dark` class, while consumers that
	// predate it switch on [data-theme="dark"]. theme.css matches the same pair.
	darkMode: ['variant', ['&:is(.dark *)', '&:is([data-theme="dark"] *)']],
	// Deliberately no `content` here: Tailwind would ignore it. Consumers spread
	// the exported dslUiContent into their own content array instead.
	theme: {
		extend: {
			// The host picks the fonts through two custom properties, `--font-sans` and `--font-mono` (a shell registers its font faces and sets them once on :root);
			// unset, Inter then the system stack (theme.css ships Inter). The fallbacks keep text visible if a build drops the @font-face.
			fontFamily: {
				sans: ['var(--font-sans, Inter)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
				mono: ['var(--font-mono, ui-monospace)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', '"Liberation Mono"', '"Courier New"', 'monospace'],
			},
			// Density: the host app shell sets --text-xs/-sm/-base and --leading-xs/-sm/-base once on :root; unset, Tailwind's own values.
			fontSize: {
				// `2xs`: one pixel under `xs` (a compact chip), so it follows the density the shell sets on --text-xs; same line height as xs.
				'2xs': ['calc(var(--text-xs, 0.75rem) - 0.0625rem)', { lineHeight: 'var(--leading-xs, 1rem)' }],
				xs: ['var(--text-xs, 0.75rem)', { lineHeight: 'var(--leading-xs, 1rem)' }],
				sm: ['var(--text-sm, 0.875rem)', { lineHeight: 'var(--leading-sm, 1.25rem)' }],
				base: ['var(--text-base, 1rem)', { lineHeight: 'var(--leading-base, 1.5rem)' }],
			},
			// `top-shell-bar` (also h-, pt-, scroll-mt-, ...): where to stick under AppShell's top bar. The 0px is for
			// a page with no shell, where the variable is not published. Follows the bar while it animates.
			spacing: {
				'shell-bar': 'var(--app-shell-bar-height, 0px)',
				// `top-shell-stack` (also scroll-mt-): under the shell bar AND the sticky sub-bar a page may add under it (the sub-bar publishes its own height in
				// `--app-shell-subbar-height`; 0px when there is none). The sub-bar itself sticks with `top-shell-bar`: it must not count its own height.
				'shell-stack': 'calc(var(--app-shell-bar-height, 0px) + var(--app-shell-subbar-height, 0px))',
			},
			// Named dsl-ring-turn, not dsl-orbit: a module stylesheet built with an older dsl-ui still defines a `dsl-orbit` without the translate, and the sheet loaded last wins.
			// The wait animation of a loading Button (`loadingStyle: orbit`): `animate-dsl-ring-turn`, a square centred on its parent turning around the
			// parent's centre (the translate is part of every frame, so it stays centred while it turns).
			keyframes: {
				'dsl-ring-turn': {
					'0%': { transform: 'translate(-50%, -50%) rotate(0deg)' },
					'100%': { transform: 'translate(-50%, -50%) rotate(360deg)' },
				},
			},
			animation: {
				'dsl-ring-turn': 'dsl-ring-turn 1.4s linear infinite',
			},
			colors: {
				primary: 'var(--color-primary)',
				'primary-solid': 'var(--color-primary-solid)',
				'primary-solid-hover': 'var(--color-primary-solid-hover)',
				'primary-light': 'var(--color-primary-light)',
				// Fallback = the white that was hard-coded before the token, for an app whose own palette copy lacks it.
				'on-solid': 'var(--color-on-solid, #ffffff)',
				// Ink of the primary solid fill; derived from the fill by accentVariables, white without an accent override.
				'primary-ink': 'var(--color-primary-ink, #ffffff)',
				// Ink of a --color-primary fill (Badge primary, Avatar, selected options); derived per theme by accentVariables.
				'on-primary': 'var(--color-on-primary, #ffffff)',
				border: 'var(--color-border)',
				bg: 'var(--color-bg)',
				surface: 'var(--color-surface)',
				// Surface depth: level N is the surface darkened by N user-set steps (theme.css, --surface-step). <div data-surface-level="N"> paints it and makes bg-surface inside follow;
				// surface-deeper is the level after the one of the nearest container (a code block inside it).
				'surface-0': 'var(--color-surface-0)',
				'on-surface-muted-0': 'var(--color-on-surface-muted-0)',
				'surface-1': 'var(--color-surface-1)',
				'on-surface-muted-1': 'var(--color-on-surface-muted-1)',
				'surface-2': 'var(--color-surface-2)',
				'on-surface-muted-2': 'var(--color-on-surface-muted-2)',
				'surface-3': 'var(--color-surface-3)',
				'on-surface-muted-3': 'var(--color-on-surface-muted-3)',
				'surface-4': 'var(--color-surface-4)',
				'on-surface-muted-4': 'var(--color-on-surface-muted-4)',
				'surface-deeper': 'var(--color-surface-deeper, var(--color-surface))',
				content: 'var(--color-content)',
				muted: 'var(--color-muted)',
				'muted-bg': 'var(--color-muted-bg)',
				// A veil of the text colour over whatever is behind (a row's own hover tint included), so it shows on any surface and theme.
				'hover-overlay': 'var(--color-hover-overlay)',
				'progress-track': 'var(--color-progress-track)',
				'bg-secondary': 'var(--color-bg-secondary)',
				danger: 'var(--color-danger)',
				'danger-bg': 'var(--color-danger-bg)',
				'danger-text': 'var(--color-danger-text)',
				success: 'var(--color-success)',
				'success-bg': 'var(--color-success-bg)',
				'success-text': 'var(--color-success-text)',
				warning: 'var(--color-warning)',
				'warning-bg': 'var(--color-warning-bg)',
				'warning-text': 'var(--color-warning-text)',
				'info-bg': 'var(--color-info-bg)',
				'info-text': 'var(--color-info-text)',
				// Named hues, for things whose colour carries the meaning: a tag's identity, an HTTP
				// method, a status class. These replace `text-blue-600 dark:text-blue-400` pairs, which
				// could not be nested inside a ThemeScope - a dark: variant applies under ANY .dark
				// ancestor, so it ignored a scope that re-asserted light.
				'hue-blue': 'var(--color-hue-blue-text)',
				'hue-blue-bg': 'var(--color-hue-blue-bg)',
				'hue-green': 'var(--color-hue-green-text)',
				'hue-green-bg': 'var(--color-hue-green-bg)',
				'hue-yellow': 'var(--color-hue-yellow-text)',
				'hue-yellow-bg': 'var(--color-hue-yellow-bg)',
				'hue-orange': 'var(--color-hue-orange-text)',
				'hue-orange-bg': 'var(--color-hue-orange-bg)',
				'hue-red': 'var(--color-hue-red-text)',
				'hue-red-bg': 'var(--color-hue-red-bg)',
				'hue-purple': 'var(--color-hue-purple-text)',
				'hue-purple-bg': 'var(--color-hue-purple-bg)',
				'hue-cyan': 'var(--color-hue-cyan-text)',
				'hue-cyan-bg': 'var(--color-hue-cyan-bg)',
			},
			// Tailwind's default ring offset is a literal #fff: a focused control on a dark surface got a white
			// halo. Surface is white in light (unchanged) and the card colour in dark.
			ringOffsetColor: { DEFAULT: 'var(--color-surface)' },
		},
	},
	plugins: [
		// Every `rounded-*` also publishes its radius as `--scroll-radius` (inherited): the scrollbar track is inset by it (theme.css), so the
		// thumb never touches the rounded corner of the panel it scrolls, and is flush where there is no radius. Nothing to set per component.
		plugin(({ matchUtilities, theme }) => {
			matchUtilities({ rounded: value => ({ '--scroll-radius': value }) }, { values: theme('borderRadius') });
		}),
	],
	safelist: [
		// ColorPicker swatches
		'bg-blue-500', 'bg-violet-500', 'bg-orange-500',
		'bg-green-500', 'bg-rose-500', 'bg-teal-500',
	],
};

// Tailwind 3 cannot give a plain `var(--color-x)` an opacity modifier: `bg-primary/10`, `ring-info-text/30` and
// `hover:bg-danger/80` generated NO css, so the element silently lost its tint, ring or hover. Each colour becomes a
// function: with a modifier it mixes the token with transparent (a token holds any CSS colour, so no rgb channels
// are needed); without one it is the plain `var(...)`, exactly as before. Call it with `{}` to read the plain value.
const withOpacityModifier = value => ({ opacityValue } = {}) => {
	if (opacityValue === undefined || String(opacityValue).startsWith('var(')) {
		return value;
	}
	return `color-mix(in srgb, ${value} calc(${opacityValue} * 100%), transparent)`;
};
for (const [name, value] of Object.entries(preset.theme.extend.colors)) {
	preset.theme.extend.colors[name] = withOpacityModifier(value);
}

export default preset;

