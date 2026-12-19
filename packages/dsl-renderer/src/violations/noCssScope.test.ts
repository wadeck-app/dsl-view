import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CSS_SCOPE_GRACE_UNTIL, dslLibRules, noCssScope } from './rules.js';

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-css-scope-'));
});
afterEach(() => {
	vi.useRealTimers();
	fs.rmSync(dir, { recursive: true, force: true });
});

// `rel` is relative to the module root (`app-module-x`).
function write(rel: string, content: string): string {
	const file = path.join(dir, 'app-module-x', rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

const where = (violations: Array<{ file: string; line: number }>) => violations.map((v) => `${path.relative(dir, v.file).split(path.sep).join('/')}:${v.line}`).sort();

describe('dsl-renderer/no-css-scope: build files', () => {
	it('is one of the rules app-core-cli runs, and its scope reaches the root config files of a module', () => {
		expect(dslLibRules).toContain(noCssScope);
		expect(noCssScope.id).toBe('dsl-renderer/no-css-scope');
		expect(noCssScope.defaultScope).toContain('**/app-module-*/tailwind.config.*');
		expect(noCssScope.defaultScope).toContain('**/app-module-*/**/build-css.*');
		expect(noCssScope.defaultScope).toContain('**/app-module-*/postcss.config.*');
	});

	it('flags `important` set to a selector, at its line, with an actionable message', async () => {
		const file = write('tailwind.config.ts', "export default {\n\tcontent: [],\n\timportant: '.x',\n};\n");
		const violations = await noCssScope.check([file]);
		expect(where(violations)).toEqual(['app-module-x/tailwind.config.ts:3']);
		expect(violations[0]!.message).toContain('must not scope or force-important');
		expect(violations[0]!.message).toContain('dsl-ui theme');
		expect(violations[0]!.message).toContain('dsl-owner');
	});

	it('flags `true`, an identifier, a template, a quoted key and a shorthand property', async () => {
		const t = write('tailwind.config.js', 'export default { important: true };\n');
		const i = write('postcss.config.cjs', 'const scope = ".a";\nmodule.exports = { important: scope };\n');
		const q = write('sub/build-css.ts', 'const c = {\n\t"important": `.${x}`,\n};\n');
		const s = write('sub/tailwind.config.mjs', 'const important = ".a";\nexport default { important };\n');
		const spread = write('sub/postcss.config.ts', 'const c = { ...base, important: cond ? ".a" : false };\n');
		expect(where(await noCssScope.check([t, i, q, s, spread]))).toEqual([
			'app-module-x/postcss.config.cjs:2',
			'app-module-x/sub/build-css.ts:2',
			'app-module-x/sub/postcss.config.ts:1',
			'app-module-x/sub/tailwind.config.mjs:2',
			'app-module-x/tailwind.config.js:1',
		]);
	});

	it('flags the build-css.ts of src/dsl-components/build, which components rules skip', async () => {
		const file = write('src/dsl-components/build/build-css.ts', "const config = { ...base, important: '.agents-scope' };\n");
		expect(where(await noCssScope.check([file]))).toEqual(['app-module-x/src/dsl-components/build/build-css.ts:1']);
	});

	it('does not flag `important: false`, a config without `important`, nor a string or comment that says so', async () => {
		const off = write('tailwind.config.ts', 'export default { important: false };\n');
		const none = write('postcss.config.js', 'module.exports = { plugins: {} };\n');
		const text = write('build-css.ts', "// important: '.x'\n/* important: true */\nconst a = \"important: '.x'\";\nconst b = { note: 'important', other: { 'not-important': true } };\nexport const c = a + b;\n");
		expect(await noCssScope.check([off, none, text])).toEqual([]);
	});

	it('does not read a file whose name is not a build file, nor node_modules, dist or generated', async () => {
		const other = write('src/dsl-components/Foo.ts', "export const c = { important: '.x' };\n");
		const modules = write('node_modules/pkg/tailwind.config.js', "module.exports = { important: '.x' };\n");
		const dist = write('dist/tailwind.config.js', "module.exports = { important: '.x' };\n");
		const generated = write('src/dsl-components/generated/build-css.ts', "export const c = { important: '.x' };\n");
		expect(await noCssScope.check([other, modules, dist, generated])).toEqual([]);
	});
});

describe('dsl-renderer/no-css-scope: scope wrappers', () => {
	it('flags exported declarations named Scope or ending with Scope or ScopeFork', async () => {
		const a = write('src/dsl-components/ui/Scope.tsx', 'export function Scope({ children }: { children: unknown }) {\n\treturn <div>{children as never}</div>;\n}\n');
		const b = write('src/dsl-components/ui/Foo.tsx', 'export const FooScope = () => null;\nexport class BarScope {}\n');
		const c = write('src/dsl-forks/ScopeFork.tsx', 'export function ScopeFork() {\n\treturn null;\n}\n');
		const d = write('src/dsl-components/ui/consts.ts', "export const SCOPE_CLASS = 'agents-scope';\n");
		const e = write('src/dsl-forks/PageScopeFork.tsx', 'export default function PageScopeFork() {\n\treturn null;\n}\n');
		const violations = await noCssScope.check([a, b, c, d, e]);
		expect(where(violations)).toEqual([
			'app-module-x/src/dsl-components/ui/Foo.tsx:1',
			'app-module-x/src/dsl-components/ui/Foo.tsx:2',
			'app-module-x/src/dsl-components/ui/Scope.tsx:1',
			'app-module-x/src/dsl-components/ui/consts.ts:1',
			'app-module-x/src/dsl-forks/PageScopeFork.tsx:1',
			'app-module-x/src/dsl-forks/ScopeFork.tsx:1',
		]);
		expect(violations[0]!.message).toContain('no scope wrapper');
		expect(violations[0]!.message).toContain('dsl-ui');
	});

	it('flags a local declaration exported by a list, at the specifier, and not a re-export', async () => {
		const local = write('src/dsl-components/ui/List.tsx', 'const Scope = () => null;\nfunction other() {}\nexport { other, Scope };\n');
		const alias = write('src/dsl-components/ui/Alias.tsx', 'const Wrap = () => null;\nexport { Wrap as PageScope };\n');
		const reexport = write('src/dsl-components/ui/index.ts', "export { Scope } from './List.js';\n");
		expect(where(await noCssScope.check([local, alias, reexport]))).toEqual(['app-module-x/src/dsl-components/ui/Alias.tsx:2', 'app-module-x/src/dsl-components/ui/List.tsx:3']);
	});

	it('flags only declarations: an import of ThemeScope, a non exported helper, other names and lower-case hooks are fine', async () => {
		const file = write(
			'src/dsl-components/ui/Page.tsx',
			[
				"import { ThemeScope } from '@wadeck-app/dsl-ui';",
				"import { Scope as Imported } from './elsewhere.js';",
				'const Scope = () => null;',
				"const SCOPE_CLASS = 'x';",
				'export const Scopes = 1;',
				'export const Scoped = 2;',
				'export const useScope = () => 1;',
				'export const scope = 2;',
				'export const SCOPE_CLASSES = [];',
				'export function Page() {',
				'\treturn <ThemeScope><Scope /><Imported /></ThemeScope>;',
				'}',
				'',
			].join('\n'),
		);
		expect(await noCssScope.check([file])).toEqual([]);
	});

	it('skips tests, stories, declarations and generated files', async () => {
		const decl = 'export function Scope() { return null; }\n';
		const files = [
			write('src/dsl-components/Scope.test.tsx', decl),
			write('src/dsl-components/Scope.stories.tsx', decl),
			write('src/dsl-components/generated/Scope.tsx', decl),
			write('src/dsl-components/__tests__/Scope.tsx', decl),
			write('src/dsl-components/Scope.d.ts', 'export declare const SCOPE_CLASS: string;\n'),
		];
		expect(await noCssScope.check(files)).toEqual([]);
	});
});

describe('dsl-renderer/no-css-scope: grace period', () => {
	it('is a warning before the end of its grace period and an error from that instant', () => {
		const end = Date.parse(CSS_SCOPE_GRACE_UNTIL);
		expect(CSS_SCOPE_GRACE_UNTIL).toBe('2027-01-09T00:00:00Z');
		vi.useFakeTimers();
		vi.setSystemTime(end - 1000);
		expect(noCssScope.blocking).toBe(false);
		vi.setSystemTime(end);
		expect(noCssScope.blocking).toBeUndefined();
	});

	it('says until when it is a warning, and nothing about it once it is an error, for both checks', async () => {
		const build = write('tailwind.config.ts', "export default { important: '.x' };\n");
		const wrapper = write('src/dsl-components/Scope.tsx', 'export const Scope = () => null;\n');
		vi.useFakeTimers();
		vi.setSystemTime(Date.parse(CSS_SCOPE_GRACE_UNTIL) - 60_000);
		for (const violation of await noCssScope.check([build, wrapper])) {
			expect(violation.message).toContain(`warning until ${CSS_SCOPE_GRACE_UNTIL}`);
		}
		vi.setSystemTime(Date.parse(CSS_SCOPE_GRACE_UNTIL) + 60_000);
		const after = await noCssScope.check([build, wrapper]);
		expect(after).toHaveLength(2);
		for (const violation of after) {
			expect(violation.message).not.toContain('warning');
		}
	});
});
