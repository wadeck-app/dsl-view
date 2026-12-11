// A prop that takes an icon NAME carries `@iconProp` in its JSDoc; the manifest then lists it under `iconProps`, so a check can compare the
// name a view writes with the icon vocabulary of the installed dsl-ui (a production build prints nothing for an unknown name).
import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { generateKnownKeysManifest } from './entriesGenerator.js';

let dir: string;
beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'registry-icon-props-'));
});
afterEach(() => {
	fs.rmSync(dir, { recursive: true, force: true });
});

const write = (props: string) =>
	fs.writeFileSync(
		path.join(dir, 'Thing.tsx'),
		`export interface ThingProps {\n${props}\n}\n/**\n * @registryCategory atomic\n */\nexport function Thing(props: ThingProps) { return null }\n`,
	);

describe('@iconProp', () => {
	it('lists the tagged props, sorted, under iconProps', () => {
		write(`/** Leading icon. @iconProp */\nicon?: string;\n/** @iconProp */\nribbonIcon?: string;\nlabel?: string;`);
		expect(generateKnownKeysManifest([dir]).Thing.iconProps).toEqual(['icon', 'ribbonIcon']);
	});

	it('is absent when no prop is tagged', () => {
		write(`label?: string;`);
		expect(generateKnownKeysManifest([dir]).Thing).not.toHaveProperty('iconProps');
	});

	it('works on a prop typed React.ReactNode (a React caller may pass an element, a YAML page a name)', () => {
		write(`/** @iconProp */\nicon?: React.ReactNode;`);
		expect(generateKnownKeysManifest([dir]).Thing.iconProps).toEqual(['icon']);
	});

	it('fails when the tag is on a prop the YAML cannot write (a callback)', () => {
		write(`/** @iconProp */\nonSelect?: (name: string) => void;`);
		expect(() => generateKnownKeysManifest([dir])).toThrowError(/@iconProp.*onSelect/s);
	});
});
