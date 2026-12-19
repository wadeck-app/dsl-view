import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { dslLibRules, GLUE_GRACE_UNTIL, noGlueInBusiness } from './rules.js';

let dir: string;

beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-glue-'));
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

describe('dsl-renderer/no-glue-in-business', () => {
	it('is one of the rules app-core-cli runs', () => {
		expect(dslLibRules).toContain(noGlueInBusiness);
		expect(noGlueInBusiness.id).toBe('dsl-renderer/no-glue-in-business');
	});

	it('flags the network, polling and URL reads of a business component, .tsx and .ts', async () => {
		const component = write('dsl-components/lists/Rows.tsx', 'export function Rows() { const q = location.search; return null; }\n');
		const helper = write('dsl-components/data/http.ts', 'export const get = () => fetch("/x");\nexport const poll = () => setInterval(() => undefined, 1);\n');
		const violations = await noGlueInBusiness.check([component, helper]);
		expect(violations.map((v) => `${path.basename(v.file)}:${v.line}`).sort()).toEqual(['Rows.tsx:1', 'http.ts:1', 'http.ts:2']);
		expect(violations.every((v) => v.message.includes('YAML'))).toBe(true);
	});

	it('leaves forks, tests, stories and generated files alone', async () => {
		const fork = write('dsl-forks/Fork.tsx', 'export function Fork() { fetch("/x"); return null; }\n');
		const test = write('dsl-components/lists/Rows.test.tsx', 'it("x", () => { fetch("/x"); });\n');
		const story = write('dsl-components/lists/Rows.stories.tsx', 'const q = location.search;\n');
		const generated = write('dsl-components/generated/entries.tsx', 'fetch("/x");\n');
		const setup = write('dsl-components/test-setup.ts', 'export const fakeShell = { fetcher: async (path: string) => fetch(path) };\n');
		expect(await noGlueInBusiness.check([fork, test, story, generated, setup])).toEqual([]);
	});

	it('is a warning before the end of its grace period and an error from that instant', () => {
		const end = Date.parse(GLUE_GRACE_UNTIL);
		vi.useFakeTimers();
		vi.setSystemTime(end - 1000);
		expect(noGlueInBusiness.blocking).toBe(false);
		vi.setSystemTime(end);
		expect(noGlueInBusiness.blocking).toBeUndefined();
	});

	it('says until when it is a warning, and nothing about it once it is an error', async () => {
		const component = write('dsl-components/Rows.tsx', 'export const a = () => fetch("/x");\n');
		vi.useFakeTimers();
		vi.setSystemTime(Date.parse(GLUE_GRACE_UNTIL) - 60_000);
		expect((await noGlueInBusiness.check([component]))[0]!.message).toContain(`warning until ${GLUE_GRACE_UNTIL}`);
		vi.setSystemTime(Date.parse(GLUE_GRACE_UNTIL) + 60_000);
		expect((await noGlueInBusiness.check([component]))[0]!.message).not.toContain('warning');
	});
});
