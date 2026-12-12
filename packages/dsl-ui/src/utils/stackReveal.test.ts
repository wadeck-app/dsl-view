import { describe, expect, it, vi } from 'vitest';

import { stackRevealClasses } from './stackReveal.js';

describe('stackRevealClasses', () => {
	it('group marks the area', () => {
		expect(stackRevealClasses('VerticalStack', { group: true, reveal: undefined })).toEqual(['group']);
	});

	it('reveal hides until hover or focus of the group, or focus inside itself', () => {
		const [revealed] = stackRevealClasses('VerticalStack', { group: undefined, reveal: true });
		expect(revealed).toContain('opacity-0');
		expect(revealed).toContain('group-hover:opacity-100');
		expect(revealed).toContain('group-focus-within:opacity-100');
		expect(revealed).toContain('focus-within:opacity-100');
	});

	it('nothing set gives no class', () => {
		expect(stackRevealClasses('VerticalStack', { group: undefined, reveal: false })).toEqual([]);
	});

	it('a value that is not a boolean is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		expect(stackRevealClasses('VerticalStack', { group: 'yes', reveal: 1 })).toEqual([]);
		expect(warn.mock.calls.flat().join(' ')).toContain('[VerticalStack] group must be true or false');
		expect(warn.mock.calls.flat().join(' ')).toContain('[VerticalStack] reveal must be true or false');
		warn.mockRestore();
	});
});
