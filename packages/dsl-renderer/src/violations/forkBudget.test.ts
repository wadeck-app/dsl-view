import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { componentHasStory, dslLibRules, forkBudget, noGlueInBusiness, noGlueViaHelper, noCssScope, experimentActive, experimentUndeclared, noStylingInBusiness, forkContract, noDuplicateOfDslUi } from './rules.js';

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-budget-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function write(rel: string, content: string, pkg = 'dsl-lib-x'): string {
	const file = path.join(dir, pkg, 'src', rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

const fork = (name: string, upstream: string) => `/**
 * @fork
 * @upstream ${upstream}
 * @lacks a sentence long enough to be checked by a reviewer
 * @considered Table
 */
export function ${name}() { return <dl />; }
`;
const business = (name: string) => `export function ${name}() { return null; }\n`;

describe('fork-budget', () => {
	it('is part of the rules app-core-cli runs, with the first three', () => {
		expect(dslLibRules.map((rule) => rule.id)).toEqual(expect.arrayContaining([noStylingInBusiness.id, forkContract.id, noDuplicateOfDslUi.id, 'dsl-renderer/fork-budget']));
	});

	it('says nothing about a package with few forks, whatever the share', async () => {
		const files = [write('forks/A.tsx', fork('A', 'none')), write('forks/B.tsx', fork('B', 'none')), write('forks/C.tsx', fork('C', 'none')), write('Only.tsx', business('Only'))];
		expect(await forkBudget.check(files)).toEqual([]);
	});

	it('reports a package where more than a quarter of the components are forks', async () => {
		const forks = ['A', 'B', 'C', 'D'].map((n) => write(`forks/${n}.tsx`, fork(n, `Generic${n}`)));
		const others = ['P', 'Q', 'R', 'S'].map((n) => write(`logic/${n}.tsx`, business(n)));
		const violations = await forkBudget.check([...forks, ...others]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('4 of 8 components are forks (50%, the limit is 25%)');
		expect(violations[0]!.file).toBe(forks[0]);
	});

	it('accepts a quarter of forks or less', async () => {
		const forks = ['A', 'B', 'C', 'D'].map((n) => write(`forks/${n}.tsx`, fork(n, `Generic${n}`)));
		const others = Array.from({ length: 12 }, (_, i) => write(`logic/N${i}.tsx`, business(`N${i}`)));
		expect(await forkBudget.check([...forks, ...others])).toEqual([]);
	});

	it('reports forks that mostly say "@upstream none"', async () => {
		const forks = [fork('A', 'none'), fork('B', 'none'), fork('C', 'none'), fork('D', 'GenericD')].map((source, i) => write(`forks/F${i}.tsx`, source));
		const others = Array.from({ length: 16 }, (_, i) => write(`logic/N${i}.tsx`, business(`N${i}`)));
		const violations = await forkBudget.check([...forks, ...others]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('3 of 4 forks say `@upstream none`');
	});

	it('judges each package on its own', async () => {
		const bad = ['A', 'B', 'C', 'D'].map((n) => write(`forks/${n}.tsx`, fork(n, `Generic${n}`), 'dsl-lib-bad'));
		const fine = Array.from({ length: 20 }, (_, i) => write(`logic/N${i}.tsx`, business(`N${i}`), 'dsl-lib-fine'));
		const violations = await forkBudget.check([...bad, ...fine]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('dsl-lib-bad');
	});

	it('does not count tests, stories, generated files or .ts helpers as components', async () => {
		const forks = ['A', 'B', 'C', 'D'].map((n) => write(`forks/${n}.tsx`, fork(n, `Generic${n}`)));
		const noise = [
			write('logic/X.test.tsx', business('X')),
			write('logic/X.stories.tsx', business('XS')),
			write('generated/entries.tsx', business('G')),
			write('logic/helper.ts', 'export const H = 1;\n'),
		];
		const real = Array.from({ length: 12 }, (_, i) => write(`logic/N${i}.tsx`, business(`N${i}`)));
		expect(await forkBudget.check([...forks, ...noise, ...real])).toEqual([]);
	});

	it('reads the app-module layout too (src/dsl-components)', async () => {
		const forks = ['A', 'B', 'C', 'D'].map((n) => {
			const file = path.join(dir, 'app-module-m', 'src', 'dsl-components', 'forks', `${n}.tsx`);
			fs.mkdirSync(path.dirname(file), { recursive: true });
			fs.writeFileSync(file, fork(n, `Generic${n}`));
			return file;
		});
		const violations = await forkBudget.check(forks);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('4 of 4 components are forks');
	});
});

describe('fork-budget is a warning, never a blocking rule', () => {
	// component-has-story is the only other warning, and only until the app-modules have their stories (todo #260: then it blocks and this exception goes).
	const warningOnly = [forkBudget, componentHasStory, noGlueInBusiness, noGlueViaHelper, noCssScope, experimentActive, experimentUndeclared];

	it('declares itself non blocking so a module is never stopped by its share of forks', () => {
		expect(forkBudget.blocking).toBe(false);
		expect(forkBudget.defaultSeverity).toBe('warning');
	});

	it('every other rule keeps blocking by default', () => {
		for (const rule of dslLibRules.filter((candidate) => !warningOnly.includes(candidate))) {
			expect(rule.blocking, rule.id).not.toBe(false);
		}
	});
});
