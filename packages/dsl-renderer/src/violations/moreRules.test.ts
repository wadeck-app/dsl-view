import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { componentSize, dslLibRules, forkDrawsSomething, forkNativeControls, noHandwrittenCss, noLookPinningTests } from './rules.js';

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-more-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function write(rel: string, content: string): string {
	const file = path.join(dir, 'dsl-lib-x', 'src', rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

describe('the rules app-core-cli runs', () => {
	it('lists every rule of the renderer, each once, with a unique id', () => {
		const ids = dslLibRules.map((rule) => rule.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(ids).toEqual(
			expect.arrayContaining(['dsl-renderer/fork-native-controls', 'dsl-renderer/fork-draws-something', 'dsl-renderer/no-handwritten-css', 'dsl-renderer/no-look-pinning-tests', 'dsl-renderer/component-size']),
		);
	});
});

describe('fork-native-controls and fork-draws-something', () => {
	const NATIVE = `export function A() { return <input className="rounded border bg-surface" title="x" />; }`;
	const LAYOUT = `export function B() { return <div className="flex gap-2"><Text text="y" /></div>; }`;

	it('look only at forks', async () => {
		const business = write('logic/A.tsx', NATIVE);
		const fork = write('forks/A.tsx', NATIVE);
		const violations = await forkNativeControls.check([business, fork]);
		expect(violations.every((v) => v.file === fork)).toBe(true);
		expect(violations.map((v) => v.message).join(' ')).toContain('<input>');
		expect(violations.map((v) => v.message).join(' ')).toContain('native browser tooltip');
	});

	it('report a fork that only lays out components, and say what to use', async () => {
		const business = write('logic/B.tsx', LAYOUT);
		const fork = write('forks/B.tsx', LAYOUT);
		const violations = await forkDrawsSomething.check([business, fork]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.file).toBe(fork);
		expect(violations[0]!.message).toContain('VerticalStack and HorizontalStack');
	});

	it('leave a .ts helper, a test and a story of a fork alone', async () => {
		const files = [write('forks/helper.ts', NATIVE), write('forks/A.test.tsx', NATIVE), write('forks/A.stories.tsx', NATIVE)];
		expect(await forkNativeControls.check(files)).toEqual([]);
		expect(await forkDrawsSomething.check(files)).toEqual([]);
	});
});

describe('no-handwritten-css', () => {
	const sheet = (lines: number) => Array.from({ length: lines }, (_, i) => `.row-${i} { padding: ${i}px; }`).join('\n');

	it('accepts a small sheet (the Tailwind entry, a few tokens) and reports a big one', async () => {
		const small = write('styles/small.css', sheet(40));
		const big = write('styles/big.css', sheet(80));
		const violations = await noHandwrittenCss.check([small, big]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.file).toBe(big);
		expect(violations[0]!.message).toContain('80 lines of hand-written CSS (the limit is 60');
	});

	it('does not count a compiled sheet, a generated one or a fork asset', async () => {
		const compiled = write('compiled.css', `*, ::before { --tw-ring-offset: 0; }\n${sheet(100)}`);
		const generated = write('generated/out.css', sheet(100));
		const fork = write('forks/fork.css', sheet(100));
		expect(await noHandwrittenCss.check([compiled, generated, fork])).toEqual([]);
	});

	it('ignores files that are not stylesheets', async () => {
		expect(await noHandwrittenCss.check([write('a.ts', sheet(100))])).toEqual([]);
	});
});

describe('no-look-pinning-tests', () => {
	it('reports the lines that pin a class or a style in a business test, not in a fork test', async () => {
		const business = write('logic/A.test.tsx', `it('x', () => {\n\texpect(el).toHaveClass('px-2');\n\texpect(el).toBeVisible();\n});`);
		const fork = write('forks/A.test.tsx', `expect(el).toHaveClass('px-2');`);
		const violations = await noLookPinningTests.check([business, fork]);
		expect(violations).toHaveLength(1);
		expect(violations[0]).toMatchObject({ file: business, line: 2 });
	});

	it('reads .test.ts files too and not other files', async () => {
		const unit = write('logic/model.test.ts', `expect(a.className).toBe('x');`);
		const source = write('logic/model.ts', `export const a = { className: 'x' };`);
		const violations = await noLookPinningTests.check([unit, source]);
		expect(violations.map((v) => v.file)).toEqual([unit]);
	});
});

describe('component-size', () => {
	const component = (lines: number) => `export function A() {\n${Array.from({ length: lines }, (_, i) => `\tconst v${i} = ${i};`).join('\n')}\n\treturn null;\n}\n`;

	it('reports a business component over 200 lines of code and a fork over 350', async () => {
		const smallBusiness = write('logic/Small.tsx', component(150));
		const bigBusiness = write('logic/Big.tsx', component(230));
		const okFork = write('forks/Ok.tsx', component(300));
		const bigFork = write('forks/Big.tsx', component(380));
		const violations = await componentSize.check([smallBusiness, bigBusiness, okFork, bigFork]);
		expect(violations.map((v) => v.file).sort()).toEqual([bigBusiness, bigFork].sort());
		expect(violations.find((v) => v.file === bigBusiness)!.message).toContain('the limit is 200, a business component');
		expect(violations.find((v) => v.file === bigFork)!.message).toContain('the limit is 350, a fork');
	});

	it('does not count comments and blank lines, tests or generated files', async () => {
		const commented = write('logic/Doc.tsx', `${Array.from({ length: 300 }, () => '// note').join('\n')}\nexport function A() { return null; }\n`);
		const test = write('logic/Big.test.tsx', component(400));
		const generated = write('generated/entries.tsx', component(400));
		expect(await componentSize.check([commented, test, generated])).toEqual([]);
	});
});
