import { describe, expect, it } from 'vitest';
import { parseCssColor } from './contrast.js';

// A browser returns the computed value of a color-mix() or relative colour as oklab() (the Send button of a host with a mixed accent).
describe('parseCssColor oklab()', () => {
	it('reads white and a mid grey', () => {
		expect(parseCssColor('oklab(1 0 0)')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
		const grey = parseCssColor('oklab(0.5 0 0)');
		expect(grey?.r).toBeGreaterThanOrEqual(98);
		expect(grey?.r).toBeLessThanOrEqual(100);
		expect(grey?.g).toBe(grey?.r);
		expect(grey?.b).toBe(grey?.r);
	});

	it('is the same colour as the oklch() written with the same coordinates', () => {
		// oklch(0.62796 0.25768 29.234) is oklab(0.62796 0.22486 0.12585).
		const viaLch = parseCssColor('oklch(0.62796 0.25768 29.234)');
		const viaLab = parseCssColor('oklab(0.62796 0.22486 0.12585)');
		expect(viaLab).not.toBeNull();
		expect(Math.abs(viaLab!.r - viaLch!.r)).toBeLessThanOrEqual(1);
		expect(Math.abs(viaLab!.g - viaLch!.g)).toBeLessThanOrEqual(1);
		expect(Math.abs(viaLab!.b - viaLch!.b)).toBeLessThanOrEqual(1);
	});

	it('reads a negative axis, a percent lightness and an alpha', () => {
		const blue = parseCssColor('oklab(45% -0.03 -0.2 / 0.5)');
		expect(blue).not.toBeNull();
		expect(blue!.a).toBe(0.5);
		expect(blue!.b).toBeGreaterThan(blue!.r);
	});

	it('rejects what is not an oklab() colour', () => {
		expect(parseCssColor('oklab(0.5 0)')).toBeNull();
		expect(parseCssColor('oklab(red 0 0)')).toBeNull();
	});
});
