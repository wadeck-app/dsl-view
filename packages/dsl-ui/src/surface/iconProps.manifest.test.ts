import { describe, expect, it } from 'vitest';

import manifest from '../known-keys.json' with { type: 'json' };

// The static icon check (findUnknownIcons) only looks at the props the manifest lists under `iconProps`. A component that takes an icon NAME from a
// YAML page and loses its `@iconProp` tag would stop being checked in silence: this list pins the ones that exist.
const ICON_NAME_PROPS: Record<string, string[]> = {
	ActionButton: ['icon'],
	Badge: ['icon'],
	ButtonAction: ['icon', 'trailingIcon'],
	ButtonLink: ['icon'],
	Card: ['ribbonIcon'],
	ChipButton: ['icon', 'trailingIcon'],
	Icon: ['name'],
	IconButton: ['icon'],
	PageHeader: ['icon'],
	Section: ['icon'],
	TextButton: ['hoverIcon'],
};

describe('known-keys.json iconProps', () => {
	it.each(Object.entries(ICON_NAME_PROPS))('%s lists %j', (component, props) => {
		const entry = (manifest as Record<string, { iconProps?: string[]; knownKeys?: string[] }>)[component];
		expect(entry, `${component} is not in the manifest`).toBeDefined();
		expect(entry.iconProps).toEqual(props);
		for (const prop of props) {
			expect(entry.knownKeys, `${component}.${prop} must be a known key`).toContain(prop);
		}
	});

	it('lists no other component: a new icon-name prop is added here on purpose', () => {
		const tagged = Object.entries(manifest as Record<string, { iconProps?: string[] }>)
			.filter(([, entry]) => entry.iconProps !== undefined)
			.map(([name]) => name)
			.sort();
		expect(tagged).toEqual(Object.keys(ICON_NAME_PROPS).sort());
	});
});
