import fs from 'fs';
import os from 'os';
import path from 'path';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildPageTypesFile, pageTypesGenerator } from './pageTypesGenerator.js';
import type { ComponentTypesFn } from './pageTypesGenerator.js';
import type { SourceTypeDescriptor } from '../hostTypes/sourceTypes.js';

let appRoot: string;
const pagesDir = () => path.join(appRoot, 'src', 'dsl', 'pages');
const writePage = (name: string, text: string) => fs.writeFileSync(path.join(pagesDir(), name), text);
const generated = () => fs.readFileSync(path.join(appRoot, 'src', 'generated', 'page-types.ts'), 'utf-8');

beforeEach(() => {
	asked.length = 0;
	appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'page-types-bindings-'));
	fs.mkdirSync(pagesDir(), { recursive: true });
});

afterEach(() => {
	vi.restoreAllMocks();
	fs.rmSync(appRoot, { recursive: true, force: true });
});

// A source type whose data type is the TypeScript expression written in the entry's `ts` key.
const sourceType: SourceTypeDescriptor = {
	specKeys: ['ts'],
	validate: () => [],
	typeOf: (_name, spec) => ({ typeExpr: String(spec.ts) }),
};
const COMPONENTS: Record<string, string> = {
	Table: '{ rows: Array<{ id: number; name: string }>; title?: string; count: number }',
	Text: '{ text: string }',
	Panel: "{ header: string }",
};
const asked: string[] = [];
const componentTypes: ComponentTypesFn = (name) => {
	asked.push(name);
	const typeExpr = COMPONENTS[name];
	return typeExpr === undefined ? { error: `no component named "${name}" (known: ${Object.keys(COMPONENTS).join(', ')})` } : { typeExpr };
};
const types = { sourceTypes: { http: sourceType }, componentTypes };
const SOURCES = [
	'$sources:',
	'  list:',
	'    $type: http',
	'    ts: "{ items: Array<{ id: number; name: string }>; total: number; owner: { name: string } | null }"',
	'  label:',
	'    $type: http',
	'    ts: "string"',
	'',
].join('\n');

function spyConsole() {
	return { error: vi.spyOn(console, 'error').mockImplementation(() => undefined), warn: vi.spyOn(console, 'warn').mockImplementation(() => undefined) };
}

// Compiles the generated text in memory (strict, no file written) and returns the errors with their line.
function tscErrors(text: string): Array<{ line: number; code: number; message: string }> {
	// The compiler normalizes names to forward slashes.
	const fileName = path.join(os.tmpdir(), 'virtual-page-types.ts').replace(/\\/g, '/');
	const options: ts.CompilerOptions = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, lib: ['lib.es2022.d.ts'], types: [], skipLibCheck: true };
	const host = ts.createCompilerHost(options);
	const getSourceFile = host.getSourceFile.bind(host);
	host.getSourceFile = (name, languageVersion, ...rest) => (name === fileName ? ts.createSourceFile(name, text, languageVersion) : getSourceFile(name, languageVersion, ...rest));
	const fileExists = host.fileExists.bind(host);
	host.fileExists = (name) => name === fileName || fileExists(name);
	const program = ts.createProgram([fileName], options, host);
	return ts.getPreEmitDiagnostics(program).map((d) => ({
		line: d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : -1,
		code: d.code,
		message: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
	}));
}
const lineOf = (text: string, needle: string) => text.split('\n').findIndex((l) => l.includes(needle)) + 1;

describe('pageTypesGenerator: typed bindings (componentTypes)', () => {
	it('emits one assertion per bound prop, preceded by a comment with the YAML file and the node path, and tsc accepts a match', async () => {
		spyConsole();
		writePage(
			'books.yaml',
			[
				SOURCES,
				'$type: Page',
				'children:',
				'  - $type: Text',
				'    text: Hello',
				'  - $type: Table',
				'    rows: $sources.list.items',
				'    count: $sources.list.total',
				'',
			].join('\n'),
		);
		await buildPageTypesFile(appRoot, types);
		const out = generated();
		expect(out).toContain('type Assert<');
		expect(out).toContain('// src/dsl/pages/books.yaml $.children[1].rows <- $sources.list.items');
		expect(out).toContain(
			"type _Bind_Books_1 = Assert<NonNullable<NonNullable<BooksPageSources['list']>['items']>, NonNullable<({ rows: Array<{ id: number; name: string }>; title?: string; count: number })['rows']>>;",
		);
		expect(out).toContain('// src/dsl/pages/books.yaml $.children[1].count <- $sources.list.total');
		expect(out).toContain('type _Bind_Books_2 = Assert<');
		expect(tscErrors(out)).toEqual([]);
		// Only components with a checkable binding are asked; source entries are not nodes.
		expect(asked).toEqual(['Table']);
	});

	it('a mismatch is a tsc error on the assertion line', async () => {
		spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Table', '    count: $sources.label', ''].join('\n'));
		await buildPageTypesFile(appRoot, types);
		const out = generated();
		const errors = tscErrors(out);
		expect(errors).toHaveLength(1);
		expect(errors[0]!.code).toBe(2344);
		expect(errors[0]!.line).toBe(lineOf(out, 'type _Bind_Books_1 ='));
	});

	it('types a path through arrays (bracket and dot index alike) and drops null/undefined at each step', async () => {
		spyConsole();
		writePage(
			'books.yaml',
			[
				SOURCES,
				'$type: Page',
				'children:',
				'  - $type: Text',
				'    text: $sources.list.items[0].name',
				'  - $type: Text',
				'    text: $sources.list.items.0.name',
				'  - $type: Text',
				'    text: $sources.list.owner.name',
				'',
			].join('\n'),
		);
		await buildPageTypesFile(appRoot, types);
		const out = generated();
		expect(out).toContain("Assert<NonNullable<NonNullable<NonNullable<NonNullable<BooksPageSources['list']>['items']>[number]>['name']>, ");
		expect(out.match(/\[number\]/g)).toHaveLength(2);
		// `owner` is `{...} | null`: reading `.name` is fine once null is stripped.
		expect(out).toContain("Assert<NonNullable<NonNullable<NonNullable<BooksPageSources['list']>['owner']>['name']>, ");
		expect(tscErrors(out)).toEqual([]);
	});

	it('a wrong path (a key the source type does not have, an object read as an array) is a tsc error', async () => {
		spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Text', '    text: $sources.list.nope', '  - $type: Text', '    text: $sources.list.total[0]', ''].join('\n'));
		await buildPageTypesFile(appRoot, types);
		const errors = tscErrors(generated());
		expect(errors.map((e) => e.line).sort()).toEqual([lineOf(generated(), 'type _Bind_Books_1 ='), lineOf(generated(), 'type _Bind_Books_2 =')].sort());
	});

	it('finds nodes under any key, a single node or a list, with their path', async () => {
		spyConsole();
		writePage(
			'books.yaml',
			[
				SOURCES,
				'$type: Page',
				'children:',
				'  - $type: Page',
				'    items:',
				'      - $type: Text',
				'        text: $sources.label',
				'  - $type: Page',
				'    footer:',
				'      $type: Text',
				'      text: $sources.label',
				'',
			].join('\n'),
		);
		await buildPageTypesFile(appRoot, types);
		const out = generated();
		expect(out).toContain('// src/dsl/pages/books.yaml $.children[0].items[0].text <- $sources.label');
		expect(out).toContain('// src/dsl/pages/books.yaml $.children[1].footer.text <- $sources.label');
		expect(tscErrors(out)).toEqual([]);
	});

	it('a prop the component does not declare is a tsc error (indexed access on the props type)', async () => {
		spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Text', '    txet: $sources.label', ''].join('\n'));
		await buildPageTypesFile(appRoot, types);
		const out = generated();
		const errors = tscErrors(out);
		expect(errors).toHaveLength(1);
		expect(errors[0]!.line).toBe(lineOf(out, 'type _Bind_Books_1 ='));
		expect(errors[0]!.message).toContain('txet');
	});

	it('reports an expression as binding-unchecked (one note each, node path and prop), emits nothing for it, fails nothing', async () => {
		const log = spyConsole();
		writePage(
			'books.yaml',
			[
				SOURCES,
				'$type: Page',
				'children:',
				'  - $type: Text',
				'    text: $sources.label || fallback',
				'  - $type: Table',
				'    count: "!$sources.label"',
				'  - $type: Text',
				'    text: $vars.name',
				'  - $type: Text',
				"    text: $concat('a', $sources.label)",
				'  - $type: Text',
				'    text: plain text',
				'',
			].join('\n'),
		);
		const result = await buildPageTypesFile(appRoot, types);
		const lines = result.unchecked;
		expect(result.problems).toStrictEqual([]);
		expect(log.warn).not.toHaveBeenCalled();
		expect(lines).toHaveLength(4);
		expect(lines[0]).toContain('binding-unchecked');
		expect(lines[0]).toContain('books.yaml');
		expect(lines[0]).toContain('$.children[0].text');
		expect(lines[0]).toContain('$sources.label || fallback');
		expect(lines[1]).toContain('$.children[1].count');
		expect(lines[2]).toContain('$.children[2].text');
		expect(lines[3]).toContain('$.children[3].text');
		expect(generated()).not.toContain('_Bind_');
		expect(log.error).not.toHaveBeenCalled();
		// Nothing was checkable, so no host answer was needed.
		expect(asked).toEqual([]);
	});

	it('an unknown component (host answers { error }) fails the build, naming file, node path and type', async () => {
		const log = spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Mystery', '    text: $sources.label', ''].join('\n'));
		const result = await buildPageTypesFile(appRoot, types);
		const message = result.problems.join('\n');
		expect(log.error).not.toHaveBeenCalled();
		expect(message).toContain('books.yaml');
		expect(message).toContain('$.children[0]');
		expect(message).toContain('Mystery');
		expect(message).toContain('no component named');
		// The generated file fails the module's tsc too (unused @ts-expect-error), like a source type problem.
		expect(tscErrors(generated()).length).toBeGreaterThan(0);
	});

	it('a $sources.x that is not a source of the page fails the build, naming file, node path and prop', async () => {
		const log = spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Text', '    text: $sources.missing.name', ''].join('\n'));
		const result = await buildPageTypesFile(appRoot, types);
		const message = result.problems.join('\n');
		expect(log.error).not.toHaveBeenCalled();
		expect(message).toContain('books.yaml');
		expect(message).toContain('$.children[0].text');
		expect(message).toContain('$sources.missing');
		expect(message).toContain('list, label');
		expect(tscErrors(generated()).length).toBeGreaterThan(0);
	});

	it('a bound prop with no componentTypes option fails the build instead of being skipped', async () => {
		const log = spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Text', '    text: $sources.label', ''].join('\n'));
		const result = await buildPageTypesFile(appRoot, { sourceTypes: { http: sourceType } });
		const message = result.problems.join('\n');
		expect(log.error).not.toHaveBeenCalled();
		expect(message).toContain('componentTypes');
		expect(message).toContain('books.yaml $.children[0] (Text)');
		expect(tscErrors(generated()).length).toBeGreaterThan(0);
	});

	it('a page without any bound prop is unchanged: no helper, no console output', async () => {
		const log = spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Text', '    text: plain', ''].join('\n'));
		await buildPageTypesFile(appRoot, { sourceTypes: { http: sourceType } });
		expect(generated()).not.toContain('Assert');
		expect(log.error).not.toHaveBeenCalled();
		expect(log.warn).not.toHaveBeenCalled();
	});

	it('the host imports of a component type are written once with the others', async () => {
		spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Text', '    text: $sources.label', '  - $type: Text', '    text: $sources.label', ''].join('\n'));
		await buildPageTypesFile(appRoot, {
			...types,
			componentTypes: () => ({ typeExpr: 'TextProps', imports: ["import type { TextProps } from 'host-ui';"] }),
		});
		expect(generated().match(/import type \{ TextProps \}/g)).toHaveLength(1);
	});

	it('the Vite plugin passes componentTypes to the build', async () => {
		spyConsole();
		writePage('books.yaml', [SOURCES, '$type: Page', 'children:', '  - $type: Text', '    text: $sources.label', ''].join('\n'));
		const plugin = pageTypesGenerator({ ...types, appRoot });
		await (plugin.configResolved as (c: unknown) => Promise<void>)({ root: appRoot });
		await (plugin.buildStart as () => Promise<void>).call({});
		expect(generated()).toContain('_Bind_Books_1');
	});
});

describe('pageTypesGenerator: bindings in places the walk used to skip', () => {
	it('judges the bindings of every AbTest variant view, with the path through the variant', async () => {
		spyConsole();
		writePage(
			'books.yaml',
			[
				SOURCES,
				'$type: AbTest',
				'id: t',
				'label: T',
				'initial: a',
				'variants:',
				'  a:',
				'    label: A',
				'    hint: h',
				'    view:',
				'      $type: Text',
				'      text: $sources.label',
				'  b:',
				'    label: B',
				'    hint: h',
				'    view:',
				'      $type: Text',
				'      text: $sources.list.total',
				'',
			].join('\n'),
		);
		await buildPageTypesFile(appRoot, { ...types, componentTypes: (name) => (name === 'AbTest' ? { typeExpr: '{ id: string }' } : componentTypes(name)) });
		const out = generated();
		expect(out).toContain('// src/dsl/pages/books.yaml $.variants.a.view.text <- $sources.label');
		expect(out).toContain('// src/dsl/pages/books.yaml $.variants.b.view.text <- $sources.list.total');
		// `total` is a number, `text` a string: the mismatch is now caught instead of passing silently.
		const errors = tscErrors(out);
		expect(errors).toHaveLength(1);
		expect(errors[0]!.line).toBe(lineOf(out, 'books.yaml $.variants.b.view.text') + 1);
	});

	it('reports a node inside a plain map or list it does not walk, instead of skipping it silently', async () => {
		spyConsole();
		writePage(
			'books.yaml',
			[
				SOURCES,
				'$type: Page',
				'columns:',
				'  - key: a',
				'    render:',
				'      $type: Text',
				'      text: $sources.label',
				'slots:',
				'  extra:',
				'    $type: Text',
				'    text: $sources.label',
				'',
			].join('\n'),
		);
		const result = await buildPageTypesFile(appRoot, types);
		expect(result.problems).toStrictEqual([]);
		expect(result.unchecked).toHaveLength(2);
		expect(result.unchecked[0]).toContain('binding-unchecked');
		expect(result.unchecked[0]).toContain('$.columns[0].render (Text)');
		expect(result.unchecked[0]).toContain('plain map');
		expect(result.unchecked[1]).toContain('$.slots.extra (Text)');
		expect(generated()).not.toContain('_Bind_');
	});
});
