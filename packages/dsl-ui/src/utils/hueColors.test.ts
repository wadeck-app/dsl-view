import { afterEach, describe, expect, it, vi } from 'vitest';

import { contrastRatio, parseCssColor, type Rgba } from './contrast.js';
import { HUE_VARIABLES, hueOklch, hueVariables, usableHue } from './hueColors.js';

// The two page surfaces of theme.css at level 0.
const SURFACE: Record<'light' | 'dark', Rgba> = {
	light: { r: 255, g: 255, b: 255, a: 1 },
	dark: { r: 0x1e, g: 0x29, b: 0x3b, a: 1 },
};

const rgb = (theme: 'light' | 'dark', role: 'tint' | 'ink' | 'fill', hue: number): Rgba => {
	const parsed = parseCssColor(hueOklch(theme, role, hue));
	if (parsed === null) {
		throw new Error(`unparsable ${theme} ${role} for hue ${hue}`);
	}
	return parsed;
};

describe('hue colours: contrast over every hue, both themes', () => {
	for (const theme of ['light', 'dark'] as const) {
		it(`${theme}: ink on its tint >= 4.5:1, fill and border against the page >= 3:1 (hue 0 to 360, step 15)`, () => {
			for (let hue = 0; hue <= 360; hue += 15) {
				const ink = contrastRatio(rgb(theme, 'ink', hue), rgb(theme, 'tint', hue));
				const fill = contrastRatio(rgb(theme, 'fill', hue), SURFACE[theme]);
				expect(ink, `${theme} ink on tint, hue ${hue}`).toBeGreaterThanOrEqual(4.5);
				expect(fill, `${theme} fill on page, hue ${hue}`).toBeGreaterThanOrEqual(3);
			}
		});

		it(`${theme}: the tint is not drawn as an opaque page-coloured block (it differs from the page)`, () => {
			for (let hue = 0; hue < 360; hue += 15) {
				const tint = rgb(theme, 'tint', hue);
				expect(contrastRatio(tint, SURFACE[theme]), `${theme} tint vs page, hue ${hue}`).toBeGreaterThan(1.02);
			}
		});
	}

	it('the same hue gives the same colour on every call (a step keeps its colour between releases)', () => {
		expect(hueOklch('light', 'fill', 200)).toBe(hueOklch('light', 'fill', 200));
		expect(hueOklch('light', 'fill', 200)).toMatch(/^oklch\(0\.\d+ 0\.\d+ 200\)$/);
	});

	it('light and dark live in one declaration (light-dark), so the nearest theme scope decides', () => {
		const vars = hueVariables(120);
		for (const name of HUE_VARIABLES) {
			expect(vars[name]).toMatch(/^light-dark\(oklch\(.+\), oklch\(.+\)\)$/);
		}
		expect(vars['--hue-fill']).toBe(`light-dark(${hueOklch('light', 'fill', 120)}, ${hueOklch('dark', 'fill', 120)})`);
	});
});

describe('usableHue', () => {
	afterEach(() => vi.restoreAllMocks());
	const spy = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);

	it('keeps 0 to 360 as given, silently', () => {
		const error = spy();
		expect(usableHue('Badge', 0)).toBe(0);
		expect(usableHue('Badge', 217.5)).toBe(217.5);
		expect(usableHue('Badge', 360)).toBe(360);
		expect(error).not.toHaveBeenCalled();
	});

	it('undefined and null mean no hue, silently', () => {
		const error = spy();
		expect(usableHue('Badge', undefined)).toBeUndefined();
		expect(usableHue('Badge', null)).toBeUndefined();
		expect(error).not.toHaveBeenCalled();
	});

	it('wraps an out-of-range number modulo 360 and says so', () => {
		const error = spy();
		expect(usableHue('Badge', 400)).toBe(40);
		expect(usableHue('Badge', -30)).toBe(330);
		expect(usableHue('Progress', 720)).toBe(0);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Badge] hue is 400'));
		expect(error).toHaveBeenCalledWith(expect.stringContaining('wrapped'));
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] hue is 720'));
	});

	it.each([['red'], [true], [{}], [[]], [NaN], [Infinity], [-Infinity]])('%j is not a number: reported and ignored', (value) => {
		const error = spy();
		expect(usableHue('Progress', value)).toBeUndefined();
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] hue'));
	});
});
