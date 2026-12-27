import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildPageTypesFile, pageTypesGenerator } from './pageTypesGenerator.js';
import type { SourceTypeDescriptor } from '../hostTypes/sourceTypes.js';

let appRoot: string;
const pagesDir = () => path.join(appRoot, 'src', 'dsl', 'pages');
const defaultOut = () => path.join(appRoot, 'src', 'generated', 'page-types.ts');
const write = (file: string, text: string) => {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
	return file;
};

beforeEach(() => {
	appRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'page-types-result-'));
});
afterEach(() => {
	fs.rmSync(appRoot, { recursive: true, force: true });
});

const sourceType: SourceTypeDescriptor = {
	specKeys: ['of'],
	validate: () => [],
	typeOf: (_name, spec) => ({ typeExpr: `Data<'${String(spec.of)}'>`, imports: ["import type { Data } from 'host';"] }),
};
const types = { sourceTypes: { http: sourceType } };
const OK = '$sources:\n  list:\n    $type: http\n    of: books\n';
const BAD = '$sources:\n  s:\n    $type: nope\n';
const spyConsole = () => ({ error: vi.spyOn(console, 'error').mockImplementation(() => {}), warn: vi.spyOn(console, 'warn').mockImplementation(() => {}) });

describe('buildPageTypesFile result', () => {
	it('returns the written file and no problem for a healthy page, without printing', async () => {
		write(path.join(pagesDir(), 'a.yaml'), OK);
		const log = spyConsole();
		const result = await buildPageTypesFile(appRoot, types);
		expect(result).toStrictEqual({ file: defaultOut(), problems: [], unchecked: [] });
		expect(log.error).not.toHaveBeenCalled();
		expect(log.warn).not.toHaveBeenCalled();
	});

	it('returns every type problem, still writes the file with its @ts-expect-error, and does not print', async () => {
		write(path.join(pagesDir(), 'a.yaml'), BAD);
		const log = spyConsole();
		const result = await buildPageTypesFile(appRoot, types);
		expect(result.problems).toStrictEqual(['a.yaml $sources.s: unknown source type "nope". Types of this host: http.']);
		expect(result.file).toBe(defaultOut());
		expect(fs.readFileSync(defaultOut(), 'utf-8')).toContain('// @ts-expect-error Source type problem');
		expect(log.error).not.toHaveBeenCalled();
	});

	it('returns binding-unchecked notes in `unchecked`, not in `problems`', async () => {
		write(path.join(pagesDir(), 'a.yaml'), [OK, '$type: Page', 'children:', '  - $type: Text', '    text: $sources.list || x', ''].join('\n'));
		const log = spyConsole();
		const result = await buildPageTypesFile(appRoot, { ...types, componentTypes: () => ({ typeExpr: '{ text: string }' }) });
		expect(result.problems).toStrictEqual([]);
		expect(result.unchecked).toHaveLength(1);
		expect(result.unchecked[0]).toContain('binding-unchecked');
		expect(result.unchecked[0]).toContain('a.yaml $.children[0].text');
		expect(log.warn).not.toHaveBeenCalled();
	});
});

describe('buildPageTypesFile without views', () => {
	it('is a problem naming the missing directory and the `pages` option, and writes nothing', async () => {
		const log = spyConsole();
		const result = await buildPageTypesFile(appRoot, types);
		expect(result.file).toBeNull();
		expect(result.problems).toStrictEqual([`no views to check: ${pagesDir()} does not exist; pass \`pages: [...]\``]);
		expect(fs.existsSync(defaultOut())).toBe(false);
		expect(log.warn).not.toHaveBeenCalled();
	});

	it('an empty `pages` list is a problem too, not a silent empty file', async () => {
		const result = await buildPageTypesFile(appRoot, { ...types, pages: [] });
		expect(result.file).toBeNull();
		expect(result.problems).toHaveLength(1);
		expect(result.problems[0]).toContain('no views to check');
		expect(result.problems[0]).toContain('`pages` is empty');
	});
});

describe('buildPageTypesFile `pages` and `outFile`', () => {
	it('checks the given files instead of the src/dsl/pages convention, whatever their folder', async () => {
		write(path.join(pagesDir(), 'ignored.yaml'), BAD);
		const home = write(path.join(appRoot, 'src', 'dsl-views', 'home.yaml'), OK);
		const result = await buildPageTypesFile(appRoot, { ...types, pages: [home] });
		expect(result.problems).toStrictEqual([]);
		const out = fs.readFileSync(defaultOut(), 'utf-8');
		expect(out).toContain('export type HomePageSources = {');
		expect(out).not.toContain('ignored');
	});

	it('names the file by its path relative to the app root in problems and comments', async () => {
		const home = write(path.join(appRoot, 'src', 'dsl-views', 'home.yaml'), BAD);
		const result = await buildPageTypesFile(appRoot, { ...types, pages: [home] });
		expect(result.problems).toStrictEqual(['src/dsl-views/home.yaml $sources.s: unknown source type "nope". Types of this host: http.']);
	});

	it('fails loudly, naming it, for a path that does not exist, and still checks the others', async () => {
		const missing = path.join(appRoot, 'src', 'dsl-views', 'gone.yaml');
		const bad = write(path.join(appRoot, 'src', 'dsl-views', 'bad.yaml'), BAD);
		const result = await buildPageTypesFile(appRoot, { ...types, pages: [missing, bad] });
		expect(result.problems).toHaveLength(2);
		expect(result.problems[0]).toContain(missing);
		expect(result.problems[0]).toContain('cannot read');
		expect(result.problems[1]).toContain('unknown source type "nope"');
	});

	it('fails loudly, naming it, for a file that is not valid YAML or not a mapping', async () => {
		const broken = write(path.join(appRoot, 'v', 'broken.yaml'), 'a: [unclosed\n');
		const list = write(path.join(appRoot, 'v', 'list.yaml'), '- a\n- b\n');
		const result = await buildPageTypesFile(appRoot, { pages: [broken, list] });
		expect(result.problems).toHaveLength(2);
		expect(result.problems[0]).toContain(broken);
		expect(result.problems[0]).toContain('not valid YAML');
		expect(result.problems[1]).toContain(list);
		expect(result.problems[1]).toContain('not a YAML mapping');
	});

	it('reports two views with the same file name instead of emitting colliding types', async () => {
		const a = write(path.join(appRoot, 'm1', 'home.yaml'), OK);
		const b = write(path.join(appRoot, 'm2', 'home.yaml'), OK);
		const result = await buildPageTypesFile(appRoot, { ...types, pages: [a, b] });
		expect(result.problems).toHaveLength(1);
		expect(result.problems[0]).toContain('home');
		expect(result.problems[0]).toContain(b);
	});

	it('writes to `outFile`, creating its directory, and leaves the default location alone', async () => {
		const home = write(path.join(appRoot, 'views', 'home.yaml'), OK);
		const outFile = path.join(appRoot, 'deep', 'er', 'types.ts');
		const result = await buildPageTypesFile(appRoot, { ...types, pages: [home], outFile });
		expect(result.file).toBe(outFile);
		expect(fs.readFileSync(outFile, 'utf-8')).toContain('HomePageSources');
		expect(fs.existsSync(defaultOut())).toBe(false);
	});
});

type Hooks = {
	configResolved: (c: { root: string }) => Promise<void>;
	buildStart: () => Promise<void>;
	handleHotUpdate: (c: { file: string }) => Promise<void>;
};
const hooks = (plugin: unknown) => plugin as Hooks;

describe('pageTypesGenerator plugin and problems', () => {
	it('buildStart throws an Error listing every problem, after writing the file', async () => {
		write(path.join(pagesDir(), 'a.yaml'), BAD);
		write(path.join(pagesDir(), 'b.yaml'), '$sources:\n  t:\n    $type: also-nope\n');
		spyConsole();
		const plugin = hooks(pageTypesGenerator({ appRoot, ...types }));
		await plugin.configResolved({ root: appRoot });
		const failure = await plugin.buildStart().then(
			() => null,
			(e: unknown) => e,
		);
		expect(failure).toBeInstanceOf(Error);
		const message = (failure as Error).message;
		expect(message).toContain('a.yaml $sources.s: unknown source type "nope"');
		expect(message).toContain('b.yaml $sources.t: unknown source type "also-nope"');
		expect(fs.existsSync(defaultOut())).toBe(true);
	});

	it('buildStart prints the binding-unchecked notes with console.warn and does not fail', async () => {
		write(path.join(pagesDir(), 'a.yaml'), [OK, '$type: Page', 'children:', '  - $type: Text', '    text: $sources.list || x', ''].join('\n'));
		const log = spyConsole();
		const plugin = hooks(pageTypesGenerator({ appRoot, ...types, componentTypes: () => ({ typeExpr: '{ text: string }' }) }));
		await plugin.configResolved({ root: appRoot });
		await plugin.buildStart();
		expect(log.warn).toHaveBeenCalledTimes(1);
		expect(String(log.warn.mock.calls[0]![0])).toContain('[pageTypesGenerator] binding-unchecked');
	});

	it('a hot update only prints the problems (console.error) so the dev server survives', async () => {
		const file = write(path.join(pagesDir(), 'a.yaml'), OK);
		const log = spyConsole();
		const plugin = hooks(pageTypesGenerator({ appRoot, ...types }));
		await plugin.configResolved({ root: appRoot });
		await plugin.buildStart();
		write(file, BAD);
		await expect(plugin.handleHotUpdate({ file })).resolves.toBeUndefined();
		expect(log.error).toHaveBeenCalledTimes(1);
		expect(String(log.error.mock.calls[0]![0])).toContain('a.yaml $sources.s: unknown source type "nope"');
	});

	it('uses `pages` and `outFile`: a hot update of a listed view regenerates, another yaml does not', async () => {
		const home = write(path.join(appRoot, 'views', 'home.yaml'), OK);
		const other = write(path.join(appRoot, 'views', 'other.yaml'), OK);
		const outFile = path.join(appRoot, 'gen', 'types.ts');
		spyConsole();
		const plugin = hooks(pageTypesGenerator({ appRoot, ...types, pages: [home], outFile }));
		await plugin.configResolved({ root: appRoot });
		await plugin.buildStart();
		expect(fs.existsSync(outFile)).toBe(true);
		fs.rmSync(outFile);
		await plugin.handleHotUpdate({ file: other });
		expect(fs.existsSync(outFile)).toBe(false);
		await plugin.handleHotUpdate({ file: home.replace(/\\/g, '/') });
		expect(fs.existsSync(outFile)).toBe(true);
	});

	it('an app without src/dsl/pages fails the build, naming `pages` and `allowNoPages`', async () => {
		spyConsole();
		const plugin = hooks(pageTypesGenerator({ appRoot, ...types }));
		await plugin.configResolved({ root: appRoot });
		await expect(plugin.buildStart()).rejects.toThrow(/no views to check.*pages: \[\.\.\.\].*allowNoPages/s);
	});

	it('`allowNoPages: true` tolerates it with one explicit warning and writes nothing', async () => {
		const log = spyConsole();
		const plugin = hooks(pageTypesGenerator({ appRoot, ...types, allowNoPages: true }));
		await plugin.configResolved({ root: appRoot });
		await plugin.buildStart();
		expect(log.warn).toHaveBeenCalledTimes(1);
		expect(String(log.warn.mock.calls[0]![0])).toContain('no views to check');
		expect(fs.existsSync(defaultOut())).toBe(false);
	});
});
