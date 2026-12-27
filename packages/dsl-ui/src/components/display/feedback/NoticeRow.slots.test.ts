// What the compiler can enforce about NoticeList comes from the generated manifest. Red until `npm run generate-known-keys` has been
// run after the components were added.
import { describe, expect, it } from 'vitest';

import manifest from '@dsl-ui/known-keys.json' with { type: 'json' };

type Entry = { category?: string; tags?: string[]; allowedChildren?: Record<string, string[]> };
const entries = manifest as unknown as Record<string, Entry>;

describe('NoticeRow and NoticeList in the manifest', () => {
	it('lists both components (run `npm run generate-known-keys` when this fails)', () => {
		expect(entries['NoticeRow'], 'NoticeRow is not in known-keys.json: regenerate it').toBeDefined();
		expect(entries['NoticeList'], 'NoticeList is not in known-keys.json: regenerate it').toBeDefined();
	});

	it('the list accepts only the notice-row tag in its children', () => {
		expect(entries['NoticeList']!.allowedChildren).toStrictEqual({ items: ['notice-row'] });
	});

	it('no generic component carries the notice-row tag (the list would accept it)', () => {
		const carriers = Object.entries(entries)
			.filter(([, entry]) => (entry.tags ?? []).includes('notice-row'))
			.map(([name]) => name);
		expect(carriers).toStrictEqual(['NoticeRow']);
	});

	it('the row carries no generic constraint tag that would let it into another container', () => {
		const tags = entries['NoticeRow']!.tags ?? [];
		for (const generic of ['button', 'action-bar-item', 'field', 'filter', 'form-specific', 'list-row']) {
			expect(tags, `NoticeRow must not carry "${generic}"`).not.toContain(generic);
		}
	});
});
