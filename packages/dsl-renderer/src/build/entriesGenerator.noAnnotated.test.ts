// A module that registers its components by hand (an index.ts of entries, no `@registryCategory`) got an EMPTY manifest `{}` from the generator,
// without a word. A `{}` file is worse than none: `app-core-cli check` then reports `unknown-component-type` for every hand-registered
// component of the views. The generator now stops with the way out instead of returning nothing.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { generateKnownKeysManifest } from './entriesGenerator.js';

let dir: string;
beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'registry-no-annotated-'));
});
afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

describe('a components folder with no @registryCategory component', () => {
	it('fails with the folder, the component files and the ways out', () => {
		fs.writeFileSync(path.join(dir, 'RunList.tsx'), `export function RunList(props: { items?: string[] }) { return null }\n`);
		expect(() => generateKnownKeysManifest([dir])).toThrowError(/@registryCategory.*RunList\.tsx/s);
		expect(() => generateKnownKeysManifest([dir])).toThrowError(new RegExp(dir.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')));
	});

	it('ignores tests and stories when it decides there are components', () => {
		fs.writeFileSync(path.join(dir, 'RunList.test.tsx'), `export function helper() { return null }\n`);
		fs.writeFileSync(path.join(dir, 'RunList.stories.tsx'), `export function Story() { return null }\n`);
		expect(generateKnownKeysManifest([dir])).toEqual({});
	});

	it('an empty folder is an empty manifest', () => {
		expect(generateKnownKeysManifest([dir])).toEqual({});
	});

	it('does not fail when at least one component is annotated', () => {
		fs.writeFileSync(path.join(dir, 'Plain.tsx'), `export function Plain() { return null }\n`);
		fs.writeFileSync(
			path.join(dir, 'Thing.tsx'),
			`export interface ThingProps { label?: string }\n/**\n * @registryCategory atomic\n */\nexport function Thing(props: ThingProps) { return null }\n`,
		);
		expect(Object.keys(generateKnownKeysManifest([dir]))).toEqual(['Thing']);
	});
});
