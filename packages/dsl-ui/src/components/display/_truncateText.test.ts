import { describe, expect, it } from 'vitest';

import { truncateText } from './_truncateText.js';

describe('truncateText', () => {
	it('keeps a text that fits, at the exact limit too', () => {
		expect(truncateText('abc', 3, false)).toStrictEqual({ shown: 'abc', hidden: 0, overflows: false });
		expect(truncateText('abc', undefined, false)).toStrictEqual({ shown: 'abc', hidden: 0, overflows: false });
	});

	it('cuts one character over the limit and counts what is hidden', () => {
		expect(truncateText('abcd', 3, false)).toStrictEqual({ shown: 'abc', hidden: 1, overflows: true });
	});

	it('shows everything when expanded but still reports the overflow (the toggle stays)', () => {
		expect(truncateText('abcd', 3, true)).toStrictEqual({ shown: 'abcd', hidden: 0, overflows: true });
	});

	it('never cuts between the two halves of a surrogate pair', () => {
		expect(truncateText('ab\u{1F600}cd', 3, false).shown).toBe('ab');
	});
});
