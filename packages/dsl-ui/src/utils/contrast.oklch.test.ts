import { describe, expect, it } from 'vitest';
import { parseCssColor } from './contrast.js';

// A browser returns the computed value of an oklch() colour as written (the accent text of a host colour is one).
describe('parseCssColor oklch()', () => {
	it('reads white and a mid grey', () => {
		expect(parseCssColor('oklch(1 0 0)')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
		const grey = parseCssColor('oklch(0.5 0 0)');
		expect(grey?.r).toBeGreaterThanOrEqual(98);
		expect(grey?.r).toBeLessThanOrEqual(100);
		expect(grey?.g).toBe(grey?.r);
		expect(grey?.b).toBe(grey?.r);
	});

	it('reads the red primary, within a rounding step', () => {
		const red = parseCssColor('oklch(0.62796 0.25768 29.234)');
		expect(red?.r).toBeGreaterThanOrEqual(253);
		expect(red?.g).toBeLessThanOrEqual(2);
		expect(red?.b).toBeLessThanOrEqual(2);
	});

	it('reads the orange of the machine report (dark enough for white ink)', () => {
		const orange = parseCssColor('oklch(0.5 0.194351 41.1136)');
		expect(orange).not.toBeNull();
		expect(orange!.r).toBeGreaterThan(orange!.g);
		expect(orange!.g).toBeGreaterThan(orange!.b);
	});

	it('reads percent lightness, the angle unit and an alpha', () => {
		const a = parseCssColor('oklch(50% 0 0 / 0.5)');
		expect(a?.a).toBe(0.5);
		expect(parseCssColor('oklch(0.5 0.1 90deg)')).toEqual(parseCssColor('oklch(0.5 0.1 90)'));
	});

	it('still says null for a notation it does not know', () => {
		expect(parseCssColor('oklab(0.5 0.1 -0.05)')).toBeNull();
		expect(parseCssColor('oklch(none none none)')).toBeNull();
	});
});
