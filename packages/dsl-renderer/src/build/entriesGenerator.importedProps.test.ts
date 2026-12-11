// A component whose props interface lives in another file (`import type { LogStreamProps } from './LogStreamProps.js'`) was read as having NO props
// interface: its manifest and its generated render knew only `items`. flow-owner found it by annotating its hand-registered components.
// The interface is now followed through a relative import (one hop: the named import of `<Name>Props`).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { generateKnownKeysManifest } from './entriesGenerator.js';

let dir: string;
beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'registry-imported-props-'));
});
afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

const COMPONENT = (importLine: string) => `
${importLine}
/**
 * @registryCategory atomic
 */
export function Thing(props: ThingProps) { return null }
`;

describe('props interface in another file', () => {
	it('is followed through a relative .js import of a .ts file', () => {
		fs.writeFileSync(path.join(dir, 'ThingProps.ts'), `export interface ThingProps { label?: string; size?: 'sm' | 'md' }\n`);
		fs.writeFileSync(path.join(dir, 'Thing.tsx'), COMPONENT(`import type { ThingProps } from './ThingProps.js';`));
		expect(generateKnownKeysManifest([dir]).Thing.knownKeys).toEqual(['label', 'size']);
	});

	it('is followed into a .tsx file and a sub folder', () => {
		fs.mkdirSync(path.join(dir, 'types'));
		fs.writeFileSync(path.join(dir, 'types', 'ThingProps.tsx'), `export interface ThingProps { count?: number }\n`);
		fs.writeFileSync(path.join(dir, 'Thing.tsx'), COMPONENT(`import { type ThingProps } from './types/ThingProps.js';`));
		expect(generateKnownKeysManifest([dir]).Thing.knownKeys).toEqual(['count']);
	});

	it('still prefers an interface declared in the component file', () => {
		fs.writeFileSync(path.join(dir, 'ThingProps.ts'), `export interface ThingProps { other?: string }\n`);
		fs.writeFileSync(
			path.join(dir, 'Thing.tsx'),
			`import type { ThingProps as Unused } from './ThingProps.js';\nexport interface ThingProps { label?: string }\n/**\n * @registryCategory atomic\n */\nexport function Thing(props: ThingProps) { return null }\n`,
		);
		expect(generateKnownKeysManifest([dir]).Thing.knownKeys).toEqual(['label']);
	});

	it('an import from a package is not followed (no props interface found: items only, as before)', () => {
		fs.writeFileSync(path.join(dir, 'Thing.tsx'), COMPONENT(`import type { ThingProps } from 'some-package';`));
		expect(generateKnownKeysManifest([dir]).Thing.knownKeys).toEqual(['items']);
	});
});
