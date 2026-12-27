import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { collectForks } from './forkReport.js';
import { forkBudget, forkContract, isForkFile, noStylingInBusiness } from './rules.js';
import * as rules from './rules.js';

// A fork lives in `src/dsl-forks/` (preferred) or in a `forks/` folder (older, still accepted).
let dir: string;
let config: { dslUiKeysFile: string };

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-fork-locations-'));
	const keys = path.join(dir, 'known-keys.json');
	fs.writeFileSync(keys, JSON.stringify({ Badge: {}, Table: {}, Text: {} }));
	config = { dslUiKeysFile: keys };
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

// `rel` is relative to the module root (`app-module-m/` by default), so a test chooses `src/dsl-forks/...` or `src/dsl-components/forks/...`.
function write(rel: string, content: string, pkg = 'app-module-m'): string {
	const file = path.join(dir, pkg, rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

const fork = (name: string, upstream = `Generic${name}`) => `/**
 * @fork
 * @upstream ${upstream}
 * @lacks a sentence long enough to be checked by a reviewer
 * @considered Table
 */
export function ${name}() { return <dl />; }
`;
const business = (name: string) => `export function ${name}() { return null; }\n`;

describe('isForkFile', () => {
	it.each([
		['/r/app-module-m/src/dsl-forks/A.tsx'],
		[['C:', 'r', 'app-module-m', 'src', 'dsl-forks', 'A.tsx'].join('\\')],
		['/r/app-module-m/src/dsl-components/forks/A.tsx'],
		[['C:', 'r', 'app-module-m', 'src', 'dsl-components', 'forks', 'A.tsx'].join('\\')],
		['/r/dsl-lib-x/src/forks/A.tsx'],
		['/r/app-module-m/src/dsl-forks/deep/er/A.ts'],
	])('is true for %s', (file) => {
		expect(isForkFile(file)).toBe(true);
	});

	it.each([
		['/r/app-module-m/src/dsl-components/A.tsx'],
		// A segment must match whole: a folder merely containing the word is not a fork folder.
		['/r/app-module-m/src/dsl-components/my-forks/A.tsx'],
		['/r/app-module-m/src/dsl-forks-old/A.tsx'],
		['/r/app-module-m/src/forked/A.tsx'],
	])('is false for %s', (file) => {
		expect(isForkFile(file)).toBe(false);
	});
});

describe('scopes include src/dsl-forks', () => {
	it('lists tsx in the default scope of every rule that reads components', () => {
		for (const rule of [forkContract, forkBudget, noStylingInBusiness]) {
			expect(rule.defaultScope, rule.id).toContain('**/app-module-*/src/dsl-forks/**/*.tsx');
		}
		// The old locations stay.
		expect(forkContract.defaultScope).toContain('**/app-module-*/src/dsl-components/**/*.tsx');
		expect(forkContract.defaultScope).toContain('**/dsl-lib-*/src/**/*.tsx');
	});

	it('lists .ts for no-styling-in-business', () => {
		expect(noStylingInBusiness.defaultScope).toContain('**/app-module-*/src/dsl-forks/**/*.ts');
		expect(noStylingInBusiness.defaultScope).toContain('**/app-module-*/src/dsl-components/**/*.ts');
	});

	it('lists css, and tests, in the scope of the stylesheet and test rules', () => {
		const withScope = Object.values(rules).filter((value): value is { id: string; defaultScope: string[] } => typeof value === 'object' && value !== null && 'defaultScope' in value);
		const css = withScope.filter((rule) => rule.defaultScope.some((glob) => glob.endsWith('/**/*.css')));
		const tests = withScope.filter((rule) => rule.defaultScope.some((glob) => glob.endsWith('/**/*.test.tsx')));
		expect(css.length).toBeGreaterThan(0);
		expect(tests.length).toBeGreaterThan(0);
		for (const rule of css) {
			expect(rule.defaultScope, rule.id).toContain('**/app-module-*/src/dsl-forks/**/*.css');
			expect(rule.defaultScope, rule.id).toContain('**/app-module-*/src/dsl-components/**/*.css');
		}
		for (const rule of tests) {
			expect(rule.defaultScope, rule.id).toContain('**/app-module-*/src/dsl-forks/**/*.test.tsx');
			expect(rule.defaultScope, rule.id).toContain('**/app-module-*/src/dsl-forks/**/*.test.ts');
		}
	});
});

describe('fork-contract with src/dsl-forks', () => {
	const VALID = fork('KeyValueList', 'KeyValueList');

	it('accepts a complete fork in src/dsl-forks/', async () => {
		expect(await forkContract.check([write('src/dsl-forks/KeyValueList.tsx', VALID)], config)).toEqual([]);
	});

	it('asks for the block on a bare file of src/dsl-forks/, naming src/dsl-forks/', async () => {
		const violations = await forkContract.check([write('src/dsl-forks/Bare.tsx', `export const A = () => <div />;`)], config);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('src/dsl-forks/');
		expect(violations[0]!.message).toContain('@fork');
	});

	it('still accepts a fork under dsl-components/forks/', async () => {
		expect(await forkContract.check([write('src/dsl-components/forks/KeyValueList.tsx', VALID)], config)).toEqual([]);
	});

	it('refuses a @fork block outside a fork location and names both places', async () => {
		const violations = await forkContract.check([write('src/dsl-components/Loose.tsx', VALID)], config);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('src/dsl-forks/');
		expect(violations[0]!.message).toContain('forks/');
		// Preferred place first.
		expect(violations[0]!.message.indexOf('src/dsl-forks/')).toBeLessThan(violations[0]!.message.indexOf('or in a forks/'));
	});
});

describe('no-styling-in-business with src/dsl-forks', () => {
	it('lets a fork of either location draw, and still reports a business file', async () => {
		const raw = `export const Raw = () => <div className="x" />;`;
		const newFork = write('src/dsl-forks/Raw.tsx', raw);
		const oldFork = write('src/dsl-components/forks/Raw.tsx', raw);
		const biz = write('src/dsl-components/Panel.tsx', raw);
		const violations = await noStylingInBusiness.check([newFork, oldFork, biz]);
		expect(violations.length).toBeGreaterThan(0);
		expect(violations.every((v) => v.file === biz)).toBe(true);
	});

	it('names src/dsl-forks/ as the place to move a file to', async () => {
		const violations = await noStylingInBusiness.check([write('src/dsl-components/Panel.tsx', `export const Panel = () => <div className="x" />;`)]);
		expect(violations.length).toBeGreaterThan(0);
		expect(violations.map((v) => v.message).join('\n')).toContain('src/dsl-forks/');
	});
});

describe('fork-budget with src/dsl-forks', () => {
	const names = ['A', 'B', 'C', 'D'];

	it('counts src/dsl-forks and src/dsl-components of one module in the same package', async () => {
		const forks = names.map((n) => write(`src/dsl-forks/${n}.tsx`, fork(n)));
		const others = names.map((n) => write(`src/dsl-components/${n}Biz.tsx`, business(`${n}Biz`)));
		const violations = await forkBudget.check([...forks, ...others]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('4 of 8 components are forks (50%, the limit is 25%)');
		expect(violations[0]!.file).toBe(forks[0]);
	});

	it('a module with a lot of business components and few forks in src/dsl-forks is fine', async () => {
		const forks = names.map((n) => write(`src/dsl-forks/${n}.tsx`, fork(n)));
		const others = Array.from({ length: 12 }, (_, i) => write(`src/dsl-components/N${i}.tsx`, business(`N${i}`)));
		expect(await forkBudget.check([...forks, ...others])).toEqual([]);
	});

	it('mixes the old and the new fork location of one module', async () => {
		const forks = [write('src/dsl-forks/A.tsx', fork('A')), write('src/dsl-forks/B.tsx', fork('B')), write('src/dsl-components/forks/C.tsx', fork('C')), write('src/dsl-components/forks/D.tsx', fork('D'))];
		const violations = await forkBudget.check(forks);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('4 of 4 components are forks');
	});

	it('does not merge two modules', async () => {
		const bad = names.map((n) => write(`src/dsl-forks/${n}.tsx`, fork(n), 'app-module-bad'));
		const fine = Array.from({ length: 20 }, (_, i) => write(`src/dsl-components/N${i}.tsx`, business(`N${i}`), 'app-module-fine'));
		const violations = await forkBudget.check([...bad, ...fine]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('app-module-bad');
	});

	it('keeps the dsl-lib-x/src root: a fork in src/dsl-forks of a dsl-lib shares the package with the rest of src', async () => {
		const forks = names.map((n) => write(`src/dsl-forks/${n}.tsx`, fork(n), 'dsl-lib-x'));
		const others = names.map((n) => write(`src/logic/${n}Biz.tsx`, business(`${n}Biz`), 'dsl-lib-x'));
		const violations = await forkBudget.check([...forks, ...others]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('4 of 8 components are forks');
		expect(violations[0]!.message).toContain('dsl-lib-x');
	});
});

describe('fork report with src/dsl-forks', () => {
	it('lists the forks of both locations', () => {
		write('src/dsl-forks/New.tsx', fork('New', 'NewThing'));
		write('src/dsl-components/forks/Old.tsx', fork('Old', 'OldThing'));
		write('src/dsl-components/Plain.tsx', business('Plain'));
		const forks = collectForks([dir]);
		expect(forks.map((f) => path.basename(f.file)).sort()).toEqual(['New.tsx', 'Old.tsx']);
	});
});
