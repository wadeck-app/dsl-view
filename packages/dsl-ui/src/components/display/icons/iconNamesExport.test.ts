import { describe, expect, it } from 'vitest';

import { ICON_NAMES, closestIconNames } from '@dsl-ui/index.js';

// The check of a module (app-core-cli) reads the icon vocabulary of the INSTALLED dsl-ui to report an unknown icon name in a view: it must be
// reachable from the package entry, not only from a dist subpath.
describe('icon vocabulary from the package entry', () => {
	it('exports the names and the suggestion helper', () => {
		expect(ICON_NAMES).toContain('check');
		expect(ICON_NAMES.every(name => name === name.toLowerCase())).toBe(true);
		expect(closestIconNames('Plus')).toEqual(['plus']);
	});
});
