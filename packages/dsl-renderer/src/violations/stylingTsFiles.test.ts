import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { forkContract, noDuplicateOfDslUi, noStylingInBusiness } from './rules.js';

let dir: string;
let config: { dslUiKeysFile: string };

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-ts-'));
	const keys = path.join(dir, 'known-keys.json');
	fs.writeFileSync(keys, JSON.stringify({ Badge: {}, Text: {} }));
	config = { dslUiKeysFile: keys };
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function write(rel: string, content: string): string {
	const file = path.join(dir, 'app-module-m', 'src', 'dsl-components', rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

// A table of classes in a .ts file is a look as much as markup is: it used to escape because only .tsx files were read.
describe('no-styling-in-business reads .ts files', () => {
	it('is in the scope of the rule', () => {
		expect(noStylingInBusiness.defaultScope).toContain('**/app-module-*/src/dsl-components/**/*.ts');
		expect(noStylingInBusiness.defaultScope).toContain('**/dsl-lib-*/src/**/*.ts');
	});

	it('reports a table of utility classes and a styling import in a .ts file', async () => {
		const file = write('ui/look.ts', `import { Check } from 'lucide-react';\nexport const MONO = 'font-mono text-xs px-2 rounded';\nexport const icon = Check;\n`);
		const violations = await noStylingInBusiness.check([file]);
		expect(violations.map((v) => v.line).sort()).toEqual([1, 2]);
	});

	it('does not take a generic or a comparison of a .ts file for an element', async () => {
		const file = write('logic/model.ts', `export function pick<T>(a: T[], n: number): T[] {\n\tconst rows = new Map<string, number>();\n\treturn n < 3 && rows.size > 0 ? a : [];\n}\n`);
		expect(await noStylingInBusiness.check([file])).toEqual([]);
	});

	it('leaves a .ts file of a fork, a test and the build scripts alone', async () => {
		const files = [write('forks/look.ts', `export const X = 'flex gap-2 px-3';`), write('logic/a.test.ts', `export const X = 'flex gap-2 px-3';`), write('build/build-css.ts', `export const X = 'flex gap-2 px-3';`)];
		expect(await noStylingInBusiness.check(files)).toEqual([]);
	});

	it('fork-contract and no-duplicate-of-dsl-ui still read only .tsx: a helper .ts of a fork needs no @fork block', async () => {
		const helper = write('forks/chatLayouts.ts', `export const Text = 1;\nexport const table = {};\n`);
		expect(await forkContract.check([helper], config)).toEqual([]);
		expect(await noDuplicateOfDslUi.check([helper], config)).toEqual([]);
	});
});
