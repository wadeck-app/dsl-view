// Fails when src/dsl-components/known-keys.json is stale, and when a hand-written registry entry (src/dsl-components/index.ts) lists other
// YAML keys than the manifest read from the components' props.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { renderManifest } from './generate-known-keys.mjs';

const COMPONENTS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/dsl-components');

test('known-keys.json is up to date', () => {
	assert.equal(fs.readFileSync(path.join(COMPONENTS_DIR, 'known-keys.json'), 'utf8'), renderManifest(), 'stale: run `npm run generate-known-keys` in packages/app-module-showcase');
});

test('every entry of index.ts lists the knownKeys of the manifest', () => {
	const manifest = JSON.parse(renderManifest());
	const source = fs.readFileSync(path.join(COMPONENTS_DIR, 'index.ts'), 'utf8');
	for (const [name, meta] of Object.entries(manifest)) {
		const match = new RegExp(`name: '${name}',[\\s\\S]*?knownKeys: \\[([^\\]]*)\\]`).exec(source);
		assert.ok(match, `index.ts has no entry named ${name}`);
		const listed = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
		assert.deepEqual(listed, [...meta.knownKeys].sort(), `${name}: knownKeys of index.ts differ from its props`);
	}
});
