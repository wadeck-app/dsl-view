// What the compiler can enforce about Text's inline children comes from the generated manifest. Red until
// `npm run generate-known-keys` has been run after the slot and the tag were added.
import { describe, expect, it } from 'vitest';

import manifest from '@dsl-ui/known-keys.json' with { type: 'json' };

type Entry = { category?: string; tags?: string[]; allowedChildren?: Record<string, string[]> };
const entries = manifest as unknown as Record<string, Entry>;

describe('Text inline children in the manifest', () => {
	it('lists Text (run `npm run generate-known-keys` when this fails)', () => {
		expect(entries['Text'], 'Text is not in known-keys.json: regenerate it').toBeDefined();
	});

	it('Text accepts only the inline-text tag in its children', () => {
		expect(entries['Text']!.allowedChildren).toStrictEqual({ items: ['inline-text'] });
	});

	it('only Text carries the inline-text tag (the slot would accept any other carrier)', () => {
		const carriers = Object.entries(entries)
			.filter(([, entry]) => (entry.tags ?? []).includes('inline-text'))
			.map(([name]) => name);
		expect(carriers).toStrictEqual(['Text']);
	});

	it('Text carries no other constraint tag that would let it into a container slot by accident', () => {
		const tags = entries['Text']!.tags ?? [];
		for (const generic of ['button', 'action-bar-item', 'field', 'filter', 'form-specific', 'list-row', 'notice-row']) {
			expect(tags, `Text must not carry "${generic}"`).not.toContain(generic);
		}
	});

	it('Text stays atomic, so the slots that take atomic content still accept it', () => {
		expect(entries['Text']!.category).toBe('atomic');
	});
});
