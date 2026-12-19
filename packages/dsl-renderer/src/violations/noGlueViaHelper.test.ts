import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { dslLibRules, GLUE_VIA_HELPER_GRACE_UNTIL, noGlueViaHelper } from './rules.js';

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-glue-helper-'));
});
afterEach(() => {
	vi.useRealTimers();
	fs.rmSync(dir, { recursive: true, force: true });
});

function write(rel: string, content: string): string {
	const file = path.join(dir, 'app-module-x', 'src', rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
	return file;
}

const where = (violations: Array<{ file: string; line: number }>) => violations.map((v) => `${path.basename(v.file)}:${v.line}`).sort();

const HTTP = 'export async function requestJson(url: string) {\n\treturn (await fetch(url)).json();\n}\n';

describe('dsl-renderer/no-glue-via-helper', () => {
	it('is one of the rules app-core-cli runs', () => {
		expect(dslLibRules).toContain(noGlueViaHelper);
		expect(noGlueViaHelper.id).toBe('dsl-renderer/no-glue-via-helper');
	});

	it('flags, at the import line, a component importing a helper that calls fetch', async () => {
		const http = write('dsl-components/data/http.ts', HTTP);
		const rows = write('dsl-components/lists/Rows.tsx', 'import { useState } from "react";\nimport { requestJson } from "../data/http.js";\nexport function Rows() { return null; }\n');
		const violations = await noGlueViaHelper.check([http, rows]);
		expect(where(violations)).toEqual(['Rows.tsx:2']);
		const message = violations[0]!.message;
		expect(message).toContain('`requestJson`');
		expect(message).toContain('../data/http.ts:2');
		expect(message).toContain('$sources');
		expect(message).toContain('action');
	});

	it('flags the line of the specifier in a multi-line import and ignores the other names', async () => {
		const http = write('dsl-components/data/http.ts', `${HTTP}export const label = 'x';\n`);
		const rows = write('dsl-components/Rows.tsx', 'import {\n\tlabel,\n\trequestJson as load,\n} from "./data/http.js";\nexport const a = label;\n');
		const violations = await noGlueViaHelper.check([http, rows]);
		expect(where(violations)).toEqual(['Rows.tsx:3']);
		expect(violations[0]!.message).toContain('`requestJson`');
	});

	it('follows a barrel: named re-export, renamed re-export and `export *`', async () => {
		const http = write('dsl-components/data/http.ts', HTTP);
		const named = write('dsl-components/detail/deps.ts', 'export { requestJson } from "../data/http.js";\n');
		const renamed = write('dsl-components/detail/renamed.ts', 'export { requestJson as get } from "../data/http.js";\n');
		const star = write('dsl-components/detail/star.ts', 'export * from "./deps.js";\n');
		const a = write('dsl-components/detail/A.tsx', 'import { requestJson } from "./deps.js";\nexport const A = () => requestJson;\n');
		const b = write('dsl-components/detail/B.tsx', 'import { get } from "./renamed.js";\nexport const B = () => get;\n');
		const c = write('dsl-components/detail/C.tsx', 'import { requestJson } from "./star";\nexport const C = () => requestJson;\n');
		const violations = await noGlueViaHelper.check([http, named, renamed, star, a, b, c]);
		expect(where(violations)).toEqual(['A.tsx:1', 'B.tsx:1', 'C.tsx:1']);
		for (const v of violations) {
			expect(v.message).toContain('../data/http.ts:2');
		}
	});

	it('follows a wrapper: an exported function that calls the helper is glue itself, and so is its own wrapper', async () => {
		const http = write('dsl-components/data/http.ts', HTTP);
		const api = write('dsl-components/data/api.ts', 'import { requestJson } from "./http.js";\nexport const loadAgents = () => requestJson("/agents");\nexport const pure = (n: number) => n + 1;\n');
		const facade = write('dsl-components/data/facade.ts', 'import { loadAgents } from "./api.js";\nfunction local() { return loadAgents(); }\nexport { local as agents };\n');
		const view = write('dsl-components/View.tsx', 'import { agents } from "./data/facade.js";\nimport { pure } from "./data/api.js";\nexport const View = () => agents;\n');
		const violations = await noGlueViaHelper.check([http, api, facade, view]);
		// The wrapper files import glue (flagged) but a helper file is never flagged for its own primitive.
		expect(where(violations)).toEqual(['View.tsx:1', 'api.ts:1', 'facade.ts:1']);
		const viewMessage = violations.find((v) => path.basename(v.file) === 'View.tsx')!.message;
		expect(viewMessage).toContain('`agents`');
		expect(viewMessage).toContain('data/http.ts:2');
	});

	it('does not flag a type-only import of the same file', async () => {
		const http = write('dsl-components/data/http.ts', `${HTTP}export type Reply = { ok: boolean };\n`);
		const rows = write(
			'dsl-components/Rows.tsx',
			'import type { requestJson } from "./data/http.js";\nimport { type requestJson as again, type Reply } from "./data/http.js";\nexport const Rows = () => null;\n',
		);
		expect(await noGlueViaHelper.check([http, rows])).toEqual([]);
	});

	it('does not flag a helper that reaches nothing glue, nor a default or namespace import', async () => {
		const format = write('dsl-components/data/format.ts', 'export const fmt = (n: number) => String(n);\nexport default function other() { return fetch("/x"); }\n');
		const http = write('dsl-components/data/http.ts', HTTP);
		const rows = write('dsl-components/Rows.tsx', 'import { fmt } from "./data/format.js";\nimport other from "./data/format.js";\nimport * as http from "./data/http.js";\nexport const Rows = () => fmt(1);\n');
		expect(await noGlueViaHelper.check([format, http, rows])).toEqual([]);
	});

	it('skips an import it cannot resolve (alias, package, file outside the list) without failing', async () => {
		const outside = write('dsl-components/data/http.ts', HTTP);
		const rows = write(
			'dsl-components/Rows.tsx',
			'import { requestJson } from "@/data/http";\nimport { x } from "some-package";\nimport { y } from "./missing.js";\nimport { requestJson as r } from "./data/http.js";\nexport const Rows = () => null;\n',
		);
		// `outside` is on disk but not in the list of files: it cannot be resolved against the list.
		expect(outside).toBeTruthy();
		expect(await noGlueViaHelper.check([rows])).toEqual([]);
	});

	it('reports the helper file only through no-glue-in-business: nothing for the file that holds the primitive', async () => {
		const http = write('dsl-components/data/http.ts', `${HTTP}export const again = () => requestJson("/y");\n`);
		const index = write('dsl-components/data/index.ts', 'export * from "./http.js";\n');
		const rows = write('dsl-components/Rows.tsx', 'import { again } from "./data/index.js";\nexport const Rows = () => again;\n');
		const violations = await noGlueViaHelper.check([http, index, rows]);
		expect(where(violations)).toEqual(['Rows.tsx:1']);
	});

	it('resolves a directory import to its index file', async () => {
		const http = write('dsl-components/data/index.ts', HTTP);
		const rows = write('dsl-components/Rows.tsx', 'import { requestJson } from "./data";\nexport const Rows = () => requestJson;\n');
		expect(where(await noGlueViaHelper.check([http, rows]))).toEqual(['Rows.tsx:1']);
	});

	it('also sees the polling and URL primitives, and says which one', async () => {
		const poll = write('dsl-components/data/poll.ts', 'export const every = (f: () => void) => setInterval(f, 1000);\n');
		const url = write('dsl-components/data/url.ts', 'export const query = () => window.location.search;\n');
		const rows = write('dsl-components/Rows.tsx', 'import { every } from "./data/poll.js";\nimport { query } from "./data/url.js";\nexport const Rows = () => [every, query];\n');
		const violations = await noGlueViaHelper.check([poll, url, rows]);
		expect(where(violations)).toEqual(['Rows.tsx:1', 'Rows.tsx:2']);
		expect(violations[0]!.message).toContain('setInterval');
		expect(violations[1]!.message).toContain('URL');
	});

	it('leaves forks, tests, stories, generated files and build scripts alone, and ignores them as sources', async () => {
		const http = write('dsl-components/data/http.ts', HTTP);
		const fork = write('dsl-forks/Fork.tsx', 'import { requestJson } from "../dsl-components/data/http.js";\nexport const Fork = () => requestJson;\n');
		const test = write('dsl-components/Rows.test.tsx', 'import { requestJson } from "./data/http.js";\n');
		const story = write('dsl-components/Rows.stories.tsx', 'import { requestJson } from "./data/http.js";\n');
		const generated = write('dsl-components/generated/entries.tsx', 'import { requestJson } from "../data/http.js";\n');
		const build = write('dsl-components/build/gen.ts', 'import { requestJson } from "../data/http.js";\n');
		const setup = write('dsl-components/test-setup.ts', 'import { requestJson } from "./data/http.js";\n');
		expect(await noGlueViaHelper.check([http, fork, test, story, generated, build, setup])).toEqual([]);
		// A primitive in a test file does not make its exports glue for a component.
		const helperTest = write('dsl-components/data/fake.test.ts', 'export const fake = () => fetch("/x");\n');
		const rows = write('dsl-components/Rows.tsx', 'import { fake } from "./data/fake.test.js";\nexport const Rows = () => fake;\n');
		expect(await noGlueViaHelper.check([helperTest, rows])).toEqual([]);
	});

	it('is a warning before the end of its grace period and an error from that instant', () => {
		const end = Date.parse(GLUE_VIA_HELPER_GRACE_UNTIL);
		expect(GLUE_VIA_HELPER_GRACE_UNTIL).toBe('2027-01-09T00:00:00Z');
		vi.useFakeTimers();
		vi.setSystemTime(end - 1000);
		expect(noGlueViaHelper.blocking).toBe(false);
		vi.setSystemTime(end);
		expect(noGlueViaHelper.blocking).toBeUndefined();
	});

	it('says until when it is a warning, and nothing about it once it is an error', async () => {
		const http = write('dsl-components/http.ts', HTTP);
		const rows = write('dsl-components/Rows.tsx', 'import { requestJson } from "./http.js";\nexport const Rows = () => requestJson;\n');
		vi.useFakeTimers();
		vi.setSystemTime(Date.parse(GLUE_VIA_HELPER_GRACE_UNTIL) - 60_000);
		expect((await noGlueViaHelper.check([http, rows]))[0]!.message).toContain(`warning until ${GLUE_VIA_HELPER_GRACE_UNTIL}`);
		vi.setSystemTime(Date.parse(GLUE_VIA_HELPER_GRACE_UNTIL) + 60_000);
		expect((await noGlueViaHelper.check([http, rows]))[0]!.message).not.toContain('warning');
	});
});
