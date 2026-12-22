import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { describe, expect, it } from 'vitest';

// @ts-expect-error - plain JS preset, no type declarations
import preset from '../tailwind-preset.js';

// DSL-98: the scrollbar track is inset by the radius of the scroll container, not by a fixed amount (0.375rem was judged badly made).
// The radius reaches the pseudo-element through a custom property that every `rounded-*` utility sets next to `border-radius`.
const css = readFileSync(resolve(__dirname, 'theme.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

async function utilities(classes: string): Promise<string> {
	const result = await postcss([tailwindcss({ presets: [preset], content: [{ raw: `<div class="${classes}"></div>` }] })]).process('@tailwind utilities;', { from: undefined });
	return result.css;
}

describe('scroll radius', () => {
	it('the track inset is the radius of the container, flush (0) when there is none; no fixed length', () => {
		expect(css).toMatch(/-webkit-scrollbar-track:vertical\s*\{[^}]*margin-block:\s*var\(--scroll-inset-start,\s*max\(0px,\s*calc\(var\(--scroll-radius,\s*0px\)\s*-\s*2px\)\)\)\s*var\(--scroll-inset-end,\s*max\(0px,\s*calc\(var\(--scroll-radius,\s*0px\)\s*-\s*2px\)\)\)/);
		expect(css).toMatch(/-webkit-scrollbar-track:horizontal\s*\{[^}]*margin-inline:\s*max\(0px,\s*calc\(var\(--scroll-radius,\s*0px\)\s*-\s*2px\)\)/);
		expect(css).not.toMatch(/--scrollbar-inset/);
	});

	// Radii of the preset: rounded 4px, rounded-md 6px, rounded-lg 8px, rounded-xl 12px, rounded-2xl 16px (Tailwind defaults).
	it.each([
		['rounded', '0.25rem'],
		['rounded-md', '0.375rem'],
		['rounded-lg', '0.5rem'],
		['rounded-xl', '0.75rem'],
		['rounded-2xl', '1rem'],
	])('%s sets --scroll-radius to its own radius (%s)', async (cls, radius) => {
		const out = await utilities(cls);
		expect(out).toContain(`--scroll-radius: ${radius}`);
		expect(out).toContain(`border-radius: ${radius}`);
	});

	it('works under a variant too (a responsive radius changes the inset with it)', async () => {
		expect(await utilities('sm:rounded-lg')).toContain('--scroll-radius: 0.5rem');
	});
});
