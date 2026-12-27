// A slot that allows a tag no component carries can never take anything: the constraint is dead and a page built against it
// is blocked for nothing (or, the other way, the author typed the wrong word). Every tag a `@slot` names must be a tag or a
// category of at least one component of the library.
import { describe, expect, it } from 'vitest';

import manifest from '../known-keys.json' with { type: 'json' };

type Entry = { category?: string; tags?: string[]; allowedChildren?: Record<string, string[]> };
const entries = manifest as unknown as Record<string, Entry>;

describe('slot vocabulary', () => {
	it('the manifest carries the category and tags the check compares against', () => {
		expect(entries['ButtonAction']!.category).toBe('atomic');
		expect(entries['ButtonAction']!.tags).toEqual(expect.arrayContaining(['button']));
	});

	it('every tag a slot allows is carried by at least one component', () => {
		const carried = new Set(Object.values(entries).flatMap(entry => [...(entry.tags ?? []), ...(entry.category ? [entry.category] : [])]));
		const dead: string[] = [];
		for (const [name, entry] of Object.entries(entries)) {
			for (const [slot, allowed] of Object.entries(entry.allowedChildren ?? {})) {
				for (const tag of allowed) {
					if (!carried.has(tag)) {
						dead.push(`${name}.${slot} allows "${tag}", which no component carries`);
					}
				}
			}
		}
		expect(dead, 'Fix the @slot tag in the component, or add the tag to the @registryTags of the components it should take').toEqual([]);
	});
});

// An action bar and a dialog footer hold buttons that DO something bound to the page (an action, a link, a refresh, the
// dialog's own close). A plain ButtonAction there has no link to an action and no place in the scope model.
describe('action bars and dialog footers take action-bound buttons only', () => {
	const bound = ['ActionButton', 'DialogButton', 'DialogCancel', 'ButtonLink', 'ButtonCancel', 'RefreshButton', 'IconButton'];

	it.each([
		['ActionBar', 'items'],
		['Dialog', 'actions'],
	])('%s.%s allows the action-bar-item tag and not the whole button family', (component, slot) => {
		expect(entries[component]!.allowedChildren![slot]).toEqual(['action-bar-item']);
	});

	it.each(bound)('%s carries action-bar-item', name => {
		expect(entries[name]!.tags).toContain('action-bar-item');
	});

	it.each(['ButtonAction', 'ButtonSave', 'ButtonSubmit'])('%s does not carry action-bar-item', name => {
		expect(entries[name]!.tags ?? []).not.toContain('action-bar-item');
	});
});
