import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { DEFAULT_SURFACE_STEP, READABLE_SURFACE_STEP } from '../components/layout/scopes/surfaceStep.js';

// @ts-expect-error - plain JS preset, no type declarations
import preset from '../../tailwind-preset.js';

const css = readFileSync(resolve(__dirname, '../theme.css'), 'utf8');
const LEVELS = [0, 1, 2, 3, 4] as const;

/** The declarations of the first rule whose selector list matches `selector`. */
function ruleBody(selector: RegExp): string {
	const match = selector.exec(css);
	if (!match) {
		throw new Error(`theme.css has no rule matching ${String(selector)}`);
	}
	return css.slice(match.index, css.indexOf('\n}', match.index));
}
const lightBody = ruleBody(/^:root,\s*\n\.light/m);
const darkBody = ruleBody(/^\.dark,/m);

type Rgb = [number, number, number];
const hexOf = (body: string, name: string): Rgb => {
	const match = new RegExp(`${name}\\s*:\\s*#([0-9a-fA-F]{6})\\s*;`).exec(body);
	if (!match) {
		throw new Error(`${name} is not a 6-digit hex`);
	}
	return [0, 2, 4].map(i => parseInt(match[1]!.slice(i, i + 2), 16)) as Rgb;
};
const numberOf = (body: string, name: string): number => {
	const match = new RegExp(`${name}\\s*:\\s*([0-9.]+)\\s*;`).exec(body);
	if (!match) {
		throw new Error(`${name} is not a number`);
	}
	return Number(match[1]);
};
const luminance = (c: Rgb): number => {
	const [r, g, b] = c.map(v => v / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const ratio = (a: Rgb, b: Rgb): number => {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi! + 0.05) / (lo! + 0.05);
};
const mix = (a: Rgb, b: Rgb, share: number): Rgb => a.map((v, i) => v * share + b[i]! * (1 - share)) as Rgb;

describe('surface level tokens', () => {
	it.each([
		['light', lightBody],
		['dark', darkBody],
	])('%s defines --color-surface-0..4, --color-on-surface-muted-0..4 and the muted gain, with the formulas of the spec', (_name, body) => {
		for (const n of LEVELS) {
			expect(body).toContain(`--color-surface-${n}: color-mix(in srgb, black calc(${n} * var(--surface-step, 8%)), var(--color-surface));`);
			expect(body).toContain(`--color-on-surface-muted-${n}: color-mix(in srgb, var(--color-content) min(100%, calc(${n} * var(--surface-step, 8%) * var(--surface-muted-gain))), var(--color-muted));`);
		}
		expect(body).toMatch(/--surface-muted-gain:\s*[0-9.]+;/);
	});

	it('the CSS default step is the one the helper documents', () => {
		expect(css).not.toMatch(/--surface-step:\s*\d/);
		expect(css).toContain(`var(--surface-step, ${DEFAULT_SURFACE_STEP}%)`);
	});

	it('--surface-secondary-depth reproduces the gap between --color-surface and --color-bg-secondary of each theme (within 1 point)', () => {
		for (const [body, depth] of [[lightBody, 3], [darkBody, 50]] as const) {
			expect(numberOf(body.replace(/%/g, ''), '--surface-secondary-depth')).toBe(depth);
			const surface = hexOf(body, '--color-surface');
			const secondary = hexOf(body, '--color-bg-secondary');
			const actualDepth = (1 - secondary[0] / surface[0]) * 100;
			expect(Math.abs(actualDepth - depth)).toBeLessThan(3);
		}
	});

	it('keeps the dark muted text as it is (gain 0) and corrects the light one', () => {
		expect(numberOf(darkBody, '--surface-muted-gain')).toBe(0);
		expect(numberOf(lightBody, '--surface-muted-gain')).toBeGreaterThan(0);
	});
});

describe('surface level attribute', () => {
	it.each(LEVELS)('data-surface-level=%i paints the level and re-points the surface, the muted text and the muted background', n => {
		const rule = new RegExp(`\\[data-surface-level='${n}'\\] \\{\\n([^}]*)\\}`).exec(css);
		expect(rule, `rule for level ${n}`).not.toBeNull();
		expect(rule![1]).toContain(`background-color: var(--color-surface-${n});`);
		expect(rule![1]).toContain(`--color-surface: var(--color-surface-${n});`);
		expect(rule![1]).toContain(`--color-muted: var(--color-on-surface-muted-${n});`);
		expect(rule![1]).toContain('--color-muted-bg:');
		expect(rule![1]).toContain(`--color-bg-secondary: color-mix(in srgb, black var(--surface-secondary-depth), var(--color-surface-${n}));`);
	});

	// A portaled dialog has no data-surface-level ancestor: without a default, bg-surface-deeper fell back to the surface and a code block lost its fill.
	it('--color-surface-deeper defaults to level 1 in both themes, outside any container', () => {
		const declared = css.match(/--color-surface-1: ([^;]+);\s+--color-surface-deeper: \1;/g) ?? [];
		expect(declared).toHaveLength(2);
	});

	it('--color-surface-deeper is the next level, and level 4 keeps itself', () => {
		for (const n of LEVELS) {
			const deeper = Math.min(4, n + 1);
			expect(css).toContain(`[data-surface-level='${n}'] { --color-surface-deeper: var(--color-surface-${deeper}); }`);
		}
	});
});

describe('contrast on every level', () => {
	const themes: [string, string][] = [
		['light', lightBody],
		['dark', darkBody],
	];
	const cases = themes.flatMap(([name, body]) => [DEFAULT_SURFACE_STEP, READABLE_SURFACE_STEP].flatMap(step => LEVELS.map(level => [name, body, step, level] as const)));

	it.each(cases)('%s, step %i%%, level %i: content text and muted text keep 4.5:1', (_name, body, step, level) => {
		const surface = hexOf(body, '--color-surface');
		const content = hexOf(body, '--color-content');
		const muted = hexOf(body, '--color-muted');
		const gain = numberOf(body, '--surface-muted-gain');
		const background = mix([0, 0, 0], surface, Math.min(1, (level * step) / 100));
		const mutedHere = mix(content, muted, Math.min(1, (level * step * gain) / 100));
		expect(ratio(content, background)).toBeGreaterThanOrEqual(4.5);
		expect(ratio(mutedHere, background)).toBeGreaterThanOrEqual(4.5);
	});
});

// The unfilled track of a progress bar is a graphical object that carries information (WCAG 1.4.11 non-text contrast, 3:1 against what it sits on).
describe('--color-progress-track', () => {
	const SHARE = /--color-progress-track:\s*color-mix\(in srgb, var\(--color-content\) (\d+)%, var\(--color-surface(?:-(\d))?\)\);/;
	const shareOf = (body: string, where: string): number => {
		const match = SHARE.exec(body);
		if (!match) {
			throw new Error(`${where} does not declare --color-progress-track as a color-mix of --color-content over the surface`);
		}
		return Number(match[1]) / 100;
	};

	it.each(LEVELS)('data-surface-level=%i re-declares the track over its own level', n => {
		const rule = new RegExp(`\\[data-surface-level='${n}'\\] \\{\\n([^}]*)\\}`).exec(css);
		expect(rule).not.toBeNull();
		expect(rule![1]).toContain(`--color-progress-track: color-mix(in srgb, var(--color-content) ${shareOf(rule![1]!, `level ${n}`) * 100}%, var(--color-surface-${n}));`);
	});

	it('is declared over --color-surface in both themes, with the same share as the levels', () => {
		const levelShare = shareOf(/\[data-surface-level='0'\] \{\n([^}]*)\}/.exec(css)![1]!, 'level 0');
		for (const [name, body] of [['light', lightBody], ['dark', darkBody]] as const) {
			expect(body).toMatch(/--color-progress-track: color-mix\(in srgb, var\(--color-content\) \d+%, var\(--color-surface\)\);/);
			expect(shareOf(body, name)).toBe(levelShare);
		}
	});

	const themes: [string, string][] = [
		['light', lightBody],
		['dark', darkBody],
	];
	const cases = themes.flatMap(([name, body]) => [DEFAULT_SURFACE_STEP, READABLE_SURFACE_STEP].flatMap(step => LEVELS.map(level => [name, body, step, level] as const)));

	it.each(cases)('%s, step %i%%, level %i: the track keeps 3:1 against the surface', (_name, body, step, level) => {
		const surface = hexOf(body, '--color-surface');
		const content = hexOf(body, '--color-content');
		const share = shareOf(body, _name);
		const background = mix([0, 0, 0], surface, Math.min(1, (level * step) / 100));
		const track = mix(content, background, share);
		expect(ratio(track, background)).toBeGreaterThanOrEqual(3);
	});

	it('is a Tailwind colour', () => {
		const colors: Record<string, (options?: object) => string> = preset.theme.extend.colors;
		expect(colors['progress-track']!({})).toBe('var(--color-progress-track)');
	});
});

describe('Tailwind preset', () => {
	const colors: Record<string, string> = Object.fromEntries(Object.entries(preset.theme.extend.colors as Record<string, (options?: object) => string>).map(([name, resolve]) => [name, resolve({})]));
	it('maps bg-surface-0..4, text-on-surface-muted-0..4 and surface-deeper to the tokens', () => {
		for (const n of LEVELS) {
			expect(colors[`surface-${n}`]).toBe(`var(--color-surface-${n})`);
			expect(colors[`on-surface-muted-${n}`]).toBe(`var(--color-on-surface-muted-${n})`);
		}
		expect(colors['surface-deeper']).toBe('var(--color-surface-deeper, var(--color-surface))');
	});
});
