// A `@registryCategory` component written as `export const X = React.forwardRef(...)` was silently left out of the registry and the
// known-keys manifest: the generator reads exported function declarations only, so a page `$type: X` could not resolve and a slot
// check had nothing to compare. The generator now stops with the way out instead of skipping it.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { generateKnownKeysManifest } from './entriesGenerator.js';

let dir: string;
beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'registry-not-function-'));
});
afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

function manifestOf(source: string) {
	fs.writeFileSync(path.join(dir, 'Thing.tsx'), source);
	return generateKnownKeysManifest([dir]);
}

describe('@registryCategory on something that is not an exported function declaration', () => {
	it('fails with the component name, the file and the way out for an exported const', () => {
		expect(() =>
			manifestOf(`
import React from 'react';
export interface ThingProps { label?: string }
/**
 * @registryCategory atomic
 */
export const Thing = React.forwardRef<HTMLInputElement, ThingProps>(function Thing(props, ref) { return null });
`),
		).toThrowError(/Thing.*Thing\.tsx.*export function/s);
	});

	it('still reads an exported function declaration', () => {
		const manifest = manifestOf(`
export interface ThingProps { label?: string }
/**
 * @registryCategory atomic
 */
export function Thing(props: ThingProps) { return null }
`);
		expect(Object.keys(manifest)).toEqual(['Thing']);
	});

	it('ignores an exported const that carries no @registryCategory', () => {
		const manifest = manifestOf(`
/** A helper, not a component. */
export const THING_LABEL = 'x';
`);
		expect(Object.keys(manifest)).toEqual([]);
	});
});
