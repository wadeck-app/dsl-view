import { render } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ComponentRegistryEntry } from '../ComponentRegistry.js';
import { createRegistry } from '../ComponentRegistry.js';
import { DslRenderer } from './DslRenderer.js';
import { resetUnknownKeyWarnings } from './warnings/warnUnknownKeys.js';

// What a lib built with NODE_ENV=production leaves in a generated entry: `knownKeys = cond ? [...] : []`, i.e. an empty list.
// A dev shell that loads it must not call every real key unknown ("Known keys: (none)").
const StrippedEntry: ComponentRegistryEntry = {
	name: 'lib:Stripped',
	category: 'atomic',
	tags: [],
	knownKeys: [],
	render: ({ node }) => <span>{String(node['title'] ?? '')}</span>,
};
const registry = createRegistry([StrippedEntry]);

let warn: ReturnType<typeof vi.spyOn>;
const warnings = () => warn.mock.calls.map(call => String(call[0]));

beforeEach(() => {
	resetUnknownKeyWarnings();
	warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
	vi.restoreAllMocks();
});

describe('DslRenderer: an entry whose key list was stripped by a production build', () => {
	it('does not report real keys as unknown, and says once per type that the keys are not checked and why', () => {
		render(
			<>
				<DslRenderer node={{ $type: 'lib:Stripped', title: 'a', sourceErrors: [] }} registry={registry} />
				<DslRenderer node={{ $type: 'lib:Stripped', title: 'b' }} registry={registry} />
			</>
		);
		expect(warnings().filter(message => message.includes('unknown key'))).toEqual([]);
		const notes = warnings().filter(message => message.includes('[lib:Stripped]') && message.includes('keys not checked'));
		expect(notes).toHaveLength(1);
		expect(notes[0]).toContain('production');
	});

	it('is silent for a node with no authored key', () => {
		render(<DslRenderer node={{ $type: 'lib:Stripped' }} registry={registry} />);
		expect(warnings()).toEqual([]);
	});
});
