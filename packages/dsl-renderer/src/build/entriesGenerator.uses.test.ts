// The component dependency tree: for each registered component, the components its render calls (its JSX tags that are components).
// An agent reads it to know what a component is made of and what breaks when one changes; the rules of an app read it to see
// which layer calls which.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { generateKnownKeysManifest } from './entriesGenerator.js';

let dir: string;
beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'registry-uses-'));
});
afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

function manifestOf(source: string) {
	fs.writeFileSync(path.join(dir, 'Thing.tsx'), source);
	return generateKnownKeysManifest([dir])['Thing'];
}

const HEAD = `
import React from 'react';
import { Card, Text } from '@wadeck-app/dsl-ui';
import { Row } from './Row.js';
export interface ThingProps { label?: string }
`;

describe('uses', () => {
	it('lists the components the render calls, sorted and without duplicates', () => {
		const entry = manifestOf(`${HEAD}
/**
 * @registryCategory atomic
 */
export function Thing({ label }: ThingProps) {
	return <Card><Text>{label}</Text><Row /><Text>again</Text></Card>;
}
`);
		expect(entry?.uses).toEqual(['Card', 'Row', 'Text']);
	});

	it('ignores intrinsic elements and the fragment', () => {
		const entry = manifestOf(`${HEAD}
/**
 * @registryCategory atomic
 */
export function Thing() {
	return <><div><span /></div><Card /></>;
}
`);
		expect(entry?.uses).toEqual(['Card']);
	});

	it('ignores context providers and React.Fragment', () => {
		const entry = manifestOf(`${HEAD}
import { SomeContext } from './ctx.js';
/**
 * @registryCategory atomic
 */
export function Thing() {
	return <SomeContext.Provider value={1}><React.Fragment><Card /></React.Fragment></SomeContext.Provider>;
}
`);
		expect(entry?.uses).toEqual(['Card']);
	});

	it('keeps a namespaced tag whole', () => {
		const entry = manifestOf(`${HEAD}
import * as Ns from './ns.js';
/**
 * @registryCategory atomic
 */
export function Thing() {
	return <Ns.Item />;
}
`);
		expect(entry?.uses).toEqual(['Ns.Item']);
	});

	it('is absent for a component that renders no component', () => {
		const entry = manifestOf(`
export interface ThingProps { label?: string }
/**
 * @registryCategory atomic
 */
export function Thing() { return null; }
`);
		expect(entry?.uses).toBeUndefined();
	});

	it('does not list the component itself (a recursive render)', () => {
		const entry = manifestOf(`${HEAD}
/**
 * @registryCategory atomic
 */
export function Thing() {
	return <Card><Thing /></Card>;
}
`);
		expect(entry?.uses).toEqual(['Card']);
	});
});
