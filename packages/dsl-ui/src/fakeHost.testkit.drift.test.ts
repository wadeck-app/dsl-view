import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// dsl-ui reaches the renderer through its workspace build, so it keeps its own copy of the test kit of dsl-renderer. Both must stay the same file apart from
// their import header (the lines that name where the types come from).
const here = dirname(fileURLToPath(import.meta.url));
const renderer = resolve(here, '../../dsl-renderer/src/fakeHost.testkit.ts');
const own = resolve(here, 'fakeHost.testkit.ts');

// Everything but the import header: the imports, the suppression comments around them and the "same file as" note.
function body(file: string): string {
	return readFileSync(file, 'utf8')
		.split('\n')
		.filter(line => !/^\s*import /.test(line) && !/^\/\/ violations-suppress/.test(line) && !/^\/\/ Same file as /.test(line))
		.join('\n');
}

describe('fakeHost.testkit.ts copies', () => {
	it('are the same apart from the import header', () => {
		expect(
			body(own),
			`packages/dsl-ui/src/fakeHost.testkit.ts drifted from packages/dsl-renderer/src/fakeHost.testkit.ts. Resync: copy the renderer file over this one, then restore this file's import header (the imports come from '../../dsl-renderer/dist/index.js' and the suppression comments above them) and its "Same file as" note.`
		).toBe(body(renderer));
	});
});
