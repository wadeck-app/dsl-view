import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, it, expect } from 'vitest';

// Contract test on the stylesheet text. jsdom loads no stylesheet and never
// processes Tailwind, so a getComputedStyle assertion would resolve against an
// empty cascade and pass no matter what this file contains.
const THEME_PATH = path.resolve(__dirname, 'theme.css');
const css = fs.readFileSync(THEME_PATH, 'utf8');

/** The stylesheet with comments removed, so prose about CSS is never read as CSS. */
const cssOnly = css.replace(/\/\*[\s\S]*?\*\//g, '');

/**
 * Declarations inside the first rule whose selector list matches.
 *
 * Matches against the comment-stripped stylesheet. It used to search the raw text, so a comment
 * that merely MENTIONED a selector was found before the rule itself - a sentence explaining that an
 * inner light scope beats an outer dark one made this return the light block when asked for the dark
 * one, and the colour-scheme assertion failed on a file that was perfectly correct.
 */
function ruleBody(selector: string): string {
	const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = new RegExp(`${escaped}[^{]*\\{([^}]*)\\}`).exec(cssOnly);
	if (!match) {
		throw new Error(`No rule matching "${selector}" in ${THEME_PATH}`);
	}
	return match[1]!;
}

function tokensIn(body: string): Set<string> {
	return new Set([...body.matchAll(/(--color-[\w-]+)\s*:/g)].map(m => m[1]!));
}

/** Comments stripped, so prose about CSS is never mistaken for CSS. */
const declarations = css.replace(/\/\*[\s\S]*?\*\//g, '');

const lightBody = ruleBody(':root');
const darkBody = ruleBody('.dark');

describe('theme.css', () => {
	it('declares color-scheme per theme so the UA paints matching scrollbars', () => {
		expect(lightBody).toMatch(/color-scheme:\s*light\s*;/);
		expect(darkBody).toMatch(/color-scheme:\s*dark\s*;/);
	});

	// Consumers switch dark mode either way; dropping one silently un-themes an app.
	it('matches both dark-mode selectors', () => {
		expect(cssOnly).toMatch(/\.dark\s*,\s*\[data-theme='dark'\]/);
	});

	/*
	 * The asymmetry this pins. Light lived on :root alone, so dark-inside-light worked and
	 * light-inside-dark did not: there was no selector that could re-assert the light palette on a
	 * subtree. A document preview or print pane inside a dark app had no way to be light.
	 *
	 * Both scope selectors share the :root rule rather than repeating 44 tokens, so the palette is
	 * defined once and a scope cannot drift from the root.
	 */
	it('lets the light palette be re-asserted on a subtree, not only at the root', () => {
		expect(cssOnly).toMatch(/:root\s*,\s*\.light\s*,\s*\[data-theme='light'\]/);
	});

	it('gives the light scope the same tokens as the root, being the same rule', () => {
		expect(ruleBody('.light')).toBe(lightBody);
		expect(ruleBody("[data-theme='light']")).toBe(lightBody);
	});

	// Symmetry: both directions declare a colour-scheme, or the UA chrome of one of them is wrong.
	it('declares color-scheme on the light scope too', () => {
		expect(ruleBody('.light')).toMatch(/color-scheme:\s*light\s*;/);
	});

	// The bug this pins: --color-warning existed in :root but not in dark, so it
	// silently fell back to the light value on a dark background.
	it('defines every light token in dark mode too', () => {
		const missing = [...tokensIn(lightBody)].filter(t => !tokensIn(darkBody).has(t));
		expect(missing).toEqual([]);
	});

	it('defines no dark token that light is missing', () => {
		const extra = [...tokensIn(darkBody)].filter(t => !tokensIn(lightBody).has(t));
		expect(extra).toEqual([]);
	});

	// A design system has to own the page background, not just the raised surface,
	// or each app invents its own and they drift.
	it('defines a page background token', () => {
		expect(tokensIn(lightBody)).toContain('--color-bg');
	});

	// Importing this file must not inject Tailwind's layers a second time.
	it('carries tokens only, no @tailwind directives', () => {
		expect(declarations).not.toMatch(/@tailwind/);
	});

	it('gives every token a resolved value, never a var() indirection', () => {
		for (const body of [lightBody, darkBody]) {
			expect(body).not.toMatch(/--color-[\w-]+\s*:\s*var\(/);
		}
	});
});

// The ink of a solid accent fill (Badge, Button, Avatar, selected options). Hard-coded `text-white` was
// 1.74:1 on the dark success green, 2.77:1 on the dark danger red and 2.54:1 on the dark primary blue,
// because the dark accents are the LIGHT 300/400 shades. The token lets each theme pick the readable ink.
function luminance(hex: string): number {
	const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi! + 0.05) / (lo! + 0.05);
}

function tokenValue(body: string, token: string): string {
	const match = new RegExp(`${token}\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;`).exec(body);
	if (!match) {
		throw new Error(`${token} is not a 6-digit hex in the rule body`);
	}
	return match[1]!;
}

describe('theme.css solid-fill ink', () => {
	it('declares --color-on-solid in both themes', () => {
		expect(tokensIn(lightBody)).toContain('--color-on-solid');
		expect(tokensIn(darkBody)).toContain('--color-on-solid');
	});

	it.each(['--color-primary', '--color-success', '--color-danger'])('keeps dark --color-on-solid readable (4.5:1) on %s', accent => {
		const ratio = contrast(tokenValue(darkBody, '--color-on-solid'), tokenValue(darkBody, accent));
		expect(ratio).toBeGreaterThanOrEqual(4.5);
	});

	// Light: white ink on the 500/600 accents was 3.68:1 (primary) and 3.30:1 (success), under WCAG AA for
	// normal text. The light accents are the 600/700 shades so the ink stays white.
	it.each(['--color-primary', '--color-primary-solid', '--color-success', '--color-danger'])('keeps light --color-on-solid readable (4.5:1) on %s', accent => {
		const ratio = contrast(tokenValue(lightBody, '--color-on-solid'), tokenValue(lightBody, accent));
		expect(ratio).toBeGreaterThanOrEqual(4.5);
	});

	// _Button's primary variant is white text on --color-primary-solid in BOTH themes (it does not use on-solid).
	it('keeps white text on the primary button fill readable (4.5:1) in both themes, hover included', () => {
		for (const body of [lightBody, darkBody]) {
			for (const token of ['--color-primary-solid', '--color-primary-solid-hover']) {
				expect(contrast('#ffffff', tokenValue(body, token))).toBeGreaterThanOrEqual(4.5);
			}
		}
	});

	// Text-coloured uses of the same accents sit on the page surface.
	it.each(['--color-primary', '--color-success-text', '--color-danger-text', '--color-warning-text', '--color-info-text'])('keeps light %s readable (4.5:1) as text on the surface', token => {
		expect(contrast(tokenValue(lightBody, token), tokenValue(lightBody, '--color-surface'))).toBeGreaterThanOrEqual(4.5);
	});

	// The neutral tone pill (tones.ts: 'bg-muted-bg text-muted') draws --color-muted text on --color-muted-bg: both themes, and on the surface too.
	it.each([['light', lightBody], ['dark', darkBody]] as const)('keeps %s --color-muted readable (4.5:1) on --color-muted-bg and on the surface', (_name, body) => {
		expect(contrast(tokenValue(body, '--color-muted'), tokenValue(body, '--color-muted-bg'))).toBeGreaterThanOrEqual(4.5);
		expect(contrast(tokenValue(body, '--color-muted'), tokenValue(body, '--color-surface'))).toBeGreaterThanOrEqual(4.5);
	});

	// The resting ChipButton tones draw their ink on their own fill (ChipButton.tsx TONE_CLASSES), in both themes.
	// The danger row also covers the Dialog `alert` strip (text-danger on bg-danger-bg, Dialog.tsx).
	it.each([
		['info', '--color-info-text', '--color-info-bg'],
		['success', '--color-success-text', '--color-success-bg'],
		['warning', '--color-warning-text', '--color-warning-bg'],
		['danger', '--color-danger', '--color-danger-bg'],
		['primary', '--color-primary', '--color-primary-light'],
	] as const)('keeps the %s chip tone readable (4.5:1): %s on %s, light and dark', (_tone, ink, fill) => {
		for (const body of [lightBody, darkBody]) {
			expect(contrast(tokenValue(body, ink), tokenValue(body, fill))).toBeGreaterThanOrEqual(4.5);
		}
	});

	// Text tone `info` draws --color-info-text on the page surface: dark theme too.
	it('keeps dark --color-info-text readable (4.5:1) as text on the surface', () => {
		expect(contrast(tokenValue(darkBody, '--color-info-text'), tokenValue(darkBody, '--color-surface'))).toBeGreaterThanOrEqual(4.5);
	});

	// Text tone `warning` draws --color-warning-text on the page surface: dark theme too.
	it('keeps dark --color-warning-text readable (4.5:1) as text on the surface', () => {
		expect(contrast(tokenValue(darkBody, '--color-warning-text'), tokenValue(darkBody, '--color-surface'))).toBeGreaterThanOrEqual(4.5);
	});
});

// ToastProvider writes its message in --color-content on the variant fill, so it does not depend on the accent text
// tokens (light danger-text on danger-bg was 4.41:1, under AA). Measured here on the stylesheet, in both themes.
describe('theme.css toast ink', () => {
	for (const [theme, body] of [
		['light', lightBody],
		['dark', darkBody],
	] as const) {
		for (const fill of ['--color-danger-bg', '--color-success-bg', '--color-primary-light']) {
			it(`keeps --color-content readable (7:1) on ${fill} in the ${theme} theme`, () => {
				expect(contrast(tokenValue(body, '--color-content'), tokenValue(body, fill))).toBeGreaterThanOrEqual(7);
			});
		}
	}
});

describe('theme.css ink of the primary solid fill', () => {
	it('declares --color-primary-ink in both themes', () => {
		expect(tokensIn(lightBody)).toContain('--color-primary-ink');
		expect(tokensIn(darkBody)).toContain('--color-primary-ink');
	});

	it.each([['light', () => lightBody], ['dark', () => darkBody]])('keeps the %s primary ink readable (4.5:1) on --color-primary-solid', (_name, body) => {
		expect(contrast(tokenValue(body(), '--color-primary-ink'), tokenValue(body(), '--color-primary-solid'))).toBeGreaterThanOrEqual(4.5);
	});
});

describe('theme.css ink of the --color-primary fill', () => {
	it('declares --color-on-primary in both themes', () => {
		expect(tokensIn(lightBody)).toContain('--color-on-primary');
		expect(tokensIn(darkBody)).toContain('--color-on-primary');
	});

	it.each([['light', () => lightBody], ['dark', () => darkBody]])('keeps the %s on-primary ink readable (4.5:1) on --color-primary', (_name, body) => {
		expect(contrast(tokenValue(body(), '--color-on-primary'), tokenValue(body(), '--color-primary'))).toBeGreaterThanOrEqual(4.5);
	});
});

describe('theme.css scrollbars', () => {
	it('draws a thumb that is always visible (never transparent while idle)', () => {
		const thumb = /\*::-webkit-scrollbar-thumb\s*\{([^}]*)\}/.exec(cssOnly);
		expect(thumb, 'no *::-webkit-scrollbar-thumb rule in theme.css').not.toBeNull();
		expect(thumb![1]).toMatch(/background-color:\s*var\(--scrollbar-thumb\)/);
		expect(cssOnly).not.toMatch(/scrollbar-thumb[^{]*\{[^}]*background-color:\s*transparent/);
	});

	it('insets the track from the ends so it never covers a rounded corner', () => {
		expect(cssOnly).toMatch(/-webkit-scrollbar-track:vertical\s*\{[^}]*margin-block:\s*var\(--scrollbar-inset\)/);
		expect(cssOnly).toMatch(/-webkit-scrollbar-track:horizontal\s*\{[^}]*margin-inline:\s*var\(--scrollbar-inset\)/);
	});

	it('takes its colour from --color-content, no hard-coded colour', () => {
		expect(cssOnly).toMatch(/--scrollbar-thumb:\s*color-mix\(in srgb, var\(--color-content\)/);
	});
});

describe('theme.css scrollbar inset', () => {
	// At scroll position 0 the thumb sits one inset below the content edge; a large inset reads as a bug (DSL-91, 0.75rem did).
	it('keeps the track inset small enough that the thumb stays near the content edge (at most 0.5rem)', () => {
		const match = /--scrollbar-inset:\s*([\d.]+)rem/.exec(cssOnly);
		expect(match, 'no --scrollbar-inset in rem in theme.css').not.toBeNull();
		expect(Number(match![1])).toBeLessThanOrEqual(0.5);
	});
});
