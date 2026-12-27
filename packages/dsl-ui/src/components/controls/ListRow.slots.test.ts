// What the compiler can enforce about ListRow comes from the generated manifest: the container's slot and the row's tag. Red until
// `npm run generate-known-keys` has been run after the components were added.
import { describe, expect, it } from 'vitest';

import manifest from '@dsl-ui/known-keys.json' with { type: 'json' };

type Entry = { category?: string; tags?: string[]; allowedChildren?: Record<string, string[]> };
const entries = manifest as unknown as Record<string, Entry>;

describe('ListRow and ListRowGroup in the manifest', () => {
	it('lists both components (run `npm run generate-known-keys` when this fails)', () => {
		expect(entries['ListRow'], 'ListRow is not in known-keys.json: regenerate it').toBeDefined();
		expect(entries['ListRowGroup'], 'ListRowGroup is not in known-keys.json: regenerate it').toBeDefined();
	});

	it('the group accepts only the list-row tag in its children', () => {
		expect(entries['ListRowGroup']!.allowedChildren).toStrictEqual({ items: ['list-row'] });
	});

	it('the row carries the list-row tag, and no generic constraint tag that would let it into another container', () => {
		const tags = entries['ListRow']!.tags ?? [];
		expect(tags).toContain('list-row');
		for (const generic of ['button', 'action-bar-item', 'field', 'filter', 'form-specific']) {
			expect(tags, `ListRow must not carry "${generic}"`).not.toContain(generic);
		}
	});

	it('no generic component carries the list-row tag (the group would accept it)', () => {
		const carriers = Object.entries(entries)
			.filter(([, entry]) => (entry.tags ?? []).includes('list-row'))
			.map(([name]) => name);
		expect(carriers).toStrictEqual(['ListRow']);
	});

	it('the row is a disposition, so the slots that take only atomic or composite content refuse it', () => {
		expect(entries['ListRow']!.category).toBe('disposition');
	});
});
