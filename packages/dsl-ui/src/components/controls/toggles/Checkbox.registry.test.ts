import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Checkbox and Radio were `export const X = React.forwardRef(...)`: annotated, yet missing from the registry and from known-keys.json
// (the generator reads exported function declarations only), so a `$type: Checkbox` page and a consumer's `@considered Checkbox` found nothing.
// This pins them in the manifest; regenerate it with `npm run generate-known-keys` when it fails.
const manifest = JSON.parse(readFileSync(resolve(__dirname, '..', '..', '..', 'known-keys.json'), 'utf8')) as Record<string, { knownKeys: string[]; tags: string[] }>;

describe('controls written as function components are in known-keys.json', () => {
	it('lists Checkbox with its own keys and tags', () => {
		expect(manifest.Checkbox).toBeDefined();
		expect(manifest.Checkbox.knownKeys).toEqual(expect.arrayContaining(['label', 'indeterminate']));
		expect(manifest.Checkbox.tags).toEqual(expect.arrayContaining(['checkbox', 'field']));
	});

	it('lists Radio with its tags', () => {
		expect(manifest.Radio).toBeDefined();
		expect(manifest.Radio.tags).toEqual(expect.arrayContaining(['radio', 'field']));
	});
});
