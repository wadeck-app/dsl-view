import { describe, expect, it } from 'vitest';

import { findUnknownIcons } from './unknownIcons.js';
import type { DslKeysManifest } from './unknownKeys.js';

const manifest: DslKeysManifest = {
	ButtonAction: { knownKeys: ['label', 'icon'], iconProps: ['icon'] },
	Card: { knownKeys: ['header', 'items', 'ribbonIcon'], iconProps: ['ribbonIcon'] },
	Text: { knownKeys: ['text'] },
};
const iconNames = ['check', 'plus', 'wand'];
// The caller passes the suggestion helper of its dsl-ui (`closestIconNames`): the renderer does not know the vocabulary.
const closest = (name: string): string[] => iconNames.filter(candidate => name.toLowerCase().startsWith(candidate));

describe('findUnknownIcons', () => {
	it('is silent for a known name, an empty name and a node without icon props', () => {
		const doc = { $type: 'VerticalStack', items: [{ $type: 'ButtonAction', label: 'a', icon: 'check' }, { $type: 'ButtonAction', label: 'b', icon: '' }, { $type: 'Text', text: 'icon' }] };
		expect(findUnknownIcons(doc, manifest, { iconNames, closest })).toEqual([]);
	});

	it('reports an unknown name with the closest names, the type and the path', () => {
		const doc = { $type: 'VerticalStack', items: [{ $type: 'ButtonAction', label: 'a', icon: 'Plus' }] };
		const [diagnostic] = findUnknownIcons(doc, manifest, { iconNames, closest });
		expect(diagnostic).toMatchObject({ severity: 'error', code: 'unknown-icon', type: 'ButtonAction' });
		expect(diagnostic.nodePath).toContain('items[0]');
		expect(diagnostic.message).toContain('"Plus"');
		expect(diagnostic.message).toContain('Did you mean: plus');
		expect(diagnostic.message).toContain('lowercase');
	});

	it('walks every nested node, in slots and in maps', () => {
		const doc = { $type: 'Card', ribbonIcon: 'nope', header: { $type: 'ButtonAction', label: 'x', icon: 'Wand2' } };
		const found = findUnknownIcons(doc, manifest, { iconNames, closest });
		expect(found.map(d => d.type).sort()).toEqual(['ButtonAction', 'Card']);
	});

	it('leaves an expression ($sources, $vars...) alone: its value is only known at runtime', () => {
		const doc = { $type: 'ButtonAction', label: 'a', icon: '$sources.row.icon' };
		expect(findUnknownIcons(doc, manifest, { iconNames, closest })).toEqual([]);
	});

	it('ignores a type the manifest does not know (a module component: another check owns it)', () => {
		expect(findUnknownIcons({ $type: 'task:Thing', icon: 'whatever' }, manifest, { iconNames, closest })).toEqual([]);
	});

	it('fails loudly without an icon list instead of accepting everything', () => {
		expect(() => findUnknownIcons({ $type: 'ButtonAction', label: 'a', icon: 'x' }, manifest, { iconNames: [], closest })).toThrowError(/iconNames/);
	});
});
