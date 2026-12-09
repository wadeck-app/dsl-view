import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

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
export const dslUiContent = [`${dslUiRoot}/src/**/*.{ts,tsx}`];

/** @type {Partial<import('tailwindcss').Config>} */
const preset = {
	// Both selectors: dsl-ui's useTheme toggles a `dark` class, while consumers that
	// predate it switch on [data-theme="dark"]. theme.css matches the same pair.
	darkMode: ['variant', ['&:is(.dark *)', '&:is([data-theme="dark"] *)']],
	// Deliberately no `content` here: Tailwind would ignore it. Consumers spread
	// the exported dslUiContent into their own content array instead.
	theme: {
		extend: {
			// Inter first, falling back to the system stack if a consumer's build somehow
			// drops theme.css's @font-face (so text never goes fully unstyled/invisible).
			fontFamily: {
				sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
			},
			// `top-shell-bar` (also h-, pt-, scroll-mt-, ...): where to stick under AppShell's top bar. The 0px is for
			// a page with no shell, where the variable is not published. Follows the bar while it animates.
			spacing: {
				'shell-bar': 'var(--app-shell-bar-height, 0px)',
			},
			// The wait animations of a loading Button (`loadingStyle`): `animate-dsl-sweep`, `-dot`, `-bar`, `-pulse`, `-breathe`, `-orbit`, `-fill`, `-ring-in`, `-fade-out`, `-sparkle`, `-shimmer`, `-glow`, `-stripes`.
			keyframes: {
				'dsl-sweep': { '0%': { transform: 'translateX(0)' }, '100%': { transform: 'translateX(200%)' } },
				'dsl-dot': {
					'0%, 80%, 100%': { transform: 'translateY(0)', opacity: '0.45' },
					'40%': { transform: 'translateY(-3px)', opacity: '1' },
				},
				'dsl-bar': { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'translateX(250%)' } },
				'dsl-pulse': {
					'0%': { boxShadow: '0 0 0 0 color-mix(in srgb, var(--color-primary-solid) 55%, transparent)' },
					'70%, 100%': { boxShadow: '0 0 0 7px transparent' },
				},
				'dsl-breathe': { '0%, 100%': { opacity: '1' }, '50%': { opacity: '0.6' } },
				'dsl-orbit': { to: { transform: 'rotate(360deg)' } },
				'dsl-fill': { '0%': { transform: 'scaleX(0.04)' }, '100%': { transform: 'scaleX(0.92)' } },
				'dsl-ring-in': { '0%': { transform: 'scale(0.5)', opacity: '0' }, '100%': { transform: 'scale(1)', opacity: '1' } },
				'dsl-fade-out': { '0%': { opacity: '1' }, '100%': { opacity: '0' } },
				// One star: appears small, grows, drifts up by --dsl-dx sideways and fades while turning.
				'dsl-sparkle': {
					'0%': { transform: 'translate(0, 4px) scale(0.2) rotate(0deg)', opacity: '0' },
					'25%': { transform: 'translate(calc(var(--dsl-dx, 0px) * 0.4), -8px) scale(1) rotate(30deg)', opacity: '1' },
					'100%': { transform: 'translate(var(--dsl-dx, 0px), -26px) scale(0.3) rotate(110deg)', opacity: '0' },
				},
				// A bright band moving through text clipped background (the label of the shimmer style).
				'dsl-shimmer': { '0%': { backgroundPosition: '100% 0' }, '100%': { backgroundPosition: '-100% 0' } },
				'dsl-glow': {
					'0%, 100%': { boxShadow: '0 0 3px 0 color-mix(in srgb, currentColor 18%, transparent)' },
					'50%': { boxShadow: '0 0 11px 3px color-mix(in srgb, currentColor 48%, transparent)' },
				},
				// The stripe tile is 16px wide: moving it by exactly one tile loops without a jump.
				'dsl-stripes': { '0%': { backgroundPosition: '0 0' }, '100%': { backgroundPosition: '16px 0' } },
			},
			animation: {
				'dsl-sweep': 'dsl-sweep 1.3s ease-in-out infinite',
				'dsl-dot': 'dsl-dot 1s ease-in-out infinite',
				'dsl-bar': 'dsl-bar 1.1s ease-in-out infinite',
				'dsl-pulse': 'dsl-pulse 1.4s ease-out infinite',
				'dsl-breathe': 'dsl-breathe 1.4s ease-in-out infinite',
				'dsl-orbit': 'dsl-orbit 1.2s linear infinite',
				// Fast then ever slower and never complete: the wait has no known length. forwards keeps the last frame instead of snapping back.
				'dsl-fill': 'dsl-fill 9s cubic-bezier(0.1, 0.7, 0.2, 1) forwards',
				'dsl-ring-in': 'dsl-ring-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both',
				'dsl-fade-out': 'dsl-fade-out 140ms ease-out forwards',
				// Duration and delay of each star are inline (staggered); the value here is the fallback.
				'dsl-sparkle': 'dsl-sparkle 1.8s ease-out infinite',
				'dsl-shimmer': 'dsl-shimmer 1.8s linear infinite',
				'dsl-glow': 'dsl-glow 1.8s ease-in-out infinite',
				'dsl-stripes': 'dsl-stripes 1.2s linear infinite',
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

