import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EXPERIMENT_KINDS, type ExperimentKind, findExperimentFindings } from './experimentExpiry.js';
import { dslLibRules, EXPERIMENT_UNDECLARED_GRACE_UNTIL, experimentActive, experimentExpiry, experimentUndeclared } from './rules.js';

const DAY = 24 * 60 * 60 * 1000;
const start = '2026-12-10';
const startMs = Date.parse(`${start}T00:00:00Z`);
const REASON = 'log the poll ticks to see why it flickers';
const kinds = Object.keys(EXPERIMENT_KINDS) as ExperimentKind[];
const find = (source: string, now: number, file = 'a.tsx') => findExperimentFindings(file, source, now);

describe('experiment kinds', () => {
	it('lives 1 day for a probe, 2 for a spike, 7 for a migration and an ab-variant', () => {
		expect(Object.fromEntries(kinds.map((kind) => [kind, EXPERIMENT_KINDS[kind].days]))).toEqual({ probe: 1, spike: 2, migration: 7, 'ab-variant': 7 });
	});

	for (const kind of ['probe', 'spike', 'migration', 'ab-variant'] as const) {
		it(`${kind}: active one millisecond before the end of the day start + ${EXPERIMENT_KINDS[kind].days}, expired from that instant`, () => {
			const end = startMs + (EXPERIMENT_KINDS[kind].days + 1) * DAY;
			const source = `// @experiment ${kind} ${start} ${REASON}\n`;
			expect(find(source, end - 1).map((f) => f.kind)).toEqual(['active']);
			const after = find(source, end);
			expect(after.map((f) => f.kind)).toEqual(['expired']);
			expect(after[0]!.expiresAt).toBe(new Date(end).toISOString().replace('.000Z', 'Z'));
			expect(after[0]!.experiment).toBe(kind);
		});
	}
});

describe('malformed markers are findings with no grace', () => {
	const now = startMs + 1000;
	const malformed = (line: string) => find(`// @experiment ${line}\n`, now);

	it('flags an unknown kind, a missing kind, a bad date, a missing date, a future start and a short reason', () => {
		const cases: Array<[string, string]> = [
			[`quick ${start} ${REASON}`, 'unknown kind "quick"'],
			['', 'unknown kind (none)'],
			[`probe 10-12-2026 ${REASON}`, 'not a real YYYY-MM-DD date'],
			[`probe 2026-02-31 ${REASON}`, 'not a real YYYY-MM-DD date'],
			['probe', 'the start date (none)'],
			[`probe 2026-12-11 ${REASON}`, 'in the future'],
			[`probe ${start} too short`, 'the reason is 9 characters'],
			[`probe ${start}`, 'the reason is 0 characters'],
		];
		for (const [line, problem] of cases) {
			const findings = malformed(line);
			expect(findings.map((f) => f.kind), line).toEqual(['malformed']);
			expect(findings[0]!.problem, line).toContain(problem);
		}
	});

	it('accepts a reason of exactly 20 characters', () => {
		expect(malformed(`probe ${start} ${'x'.repeat(20)}`).map((f) => f.kind)).toEqual(['active']);
		expect(malformed(`probe ${start} ${'x'.repeat(19)}`).map((f) => f.kind)).toEqual(['malformed']);
	});

	it('a start today is not in the future', () => {
		expect(find(`// @experiment probe ${start} ${REASON}\n`, startMs).map((f) => f.kind)).toEqual(['active']);
		expect(find(`// @experiment probe ${start} ${REASON}\n`, startMs - 1).map((f) => f.kind)).toEqual(['malformed']);
	});
});

describe('comments', () => {
	const now = startMs + 1000;

	it('reads a block comment and reports the line of the marker', () => {
		const source = `const a = 1;\n/**\n * Some doc.\n * @experiment spike ${start} ${REASON}\n */\nconst b = 2;\n`;
		const findings = find(source, now);
		expect(findings.map((f) => [f.kind, f.line])).toEqual([['active', 4]]);
	});

	it('reads a trailing comment', () => {
		expect(find(`const a = 1; // @experiment probe ${start} ${REASON}\n`, now).map((f) => f.kind)).toEqual(['active']);
	});

	it('flags a workaround comment with no marker, at its line', () => {
		const findings = find('const a = 1;\n// temporary workaround for the poll\nconst b = 2;\n', now);
		expect(findings.map((f) => [f.kind, f.line])).toEqual([['undeclared', 2]]);
	});

	it('flags each wording, whatever the case', () => {
		for (const text of ['Workaround', 'work around the bug', 'HACK', 'do it for now', 'temporary', 'temporarily', 'a quick fix']) {
			expect(find(`// ${text}\n`, now).map((f) => f.kind), text).toEqual(['undeclared']);
		}
		for (const text of ['hacker news', 'forever', 'temporal', 'workarounds are bad']) {
			expect(find(`// ${text}\n`, now), text).toEqual([]);
		}
	});

	it('does not read a string, a template or JSX text as a comment', () => {
		const source = [
			"const a = 'hack // temporary workaround';",
			'const b = `for now /* quick fix */ @experiment probe nope`;',
			'const c = "// @experiment bogus";',
			'export const d = <p>// a hack for now</p>;',
			'',
		].join('\n');
		expect(find(source, now)).toEqual([]);
	});

	it('is fine when the comment has a marker and a keyword', () => {
		expect(find(`// temporary workaround, @experiment probe ${start} ${REASON}\n`, now).map((f) => f.kind)).toEqual(['active']);
		expect(find(`/*\n * hack for now\n * @experiment spike ${start} ${REASON}\n */\n`, now).map((f) => f.kind)).toEqual(['active']);
	});

	it('reports a malformed marker once, not also as undeclared', () => {
		expect(find('// hack @experiment probe bad-date reason reason reason\n', now).map((f) => f.kind)).toEqual(['malformed']);
	});
});

describe('the rules', () => {
	let dir: string;
	beforeEach(() => {
		dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsl-lib-experiment-'));
		vi.useFakeTimers();
		vi.setSystemTime(startMs + 2 * DAY + 1000);
	});
	afterEach(() => {
		vi.useRealTimers();
		fs.rmSync(dir, { recursive: true, force: true });
	});
	const write = (rel: string, content: string): string => {
		const file = path.join(dir, 'app-module-x', rel);
		fs.mkdirSync(path.dirname(file), { recursive: true });
		fs.writeFileSync(file, content);
		return file;
	};

	it('are run by app-core-cli and reach the sources of a module', () => {
		for (const rule of [experimentExpiry, experimentActive, experimentUndeclared]) {
			expect(dslLibRules).toContain(rule);
			expect(rule.defaultScope).toContain('**/app-module-*/src/dsl-components/**/*.ts');
		}
		expect([experimentExpiry.id, experimentActive.id, experimentUndeclared.id]).toEqual(['dsl-renderer/experiment-expiry', 'dsl-renderer/experiment-active', 'dsl-renderer/experiment-undeclared']);
	});

	it('experiment-expiry blocks on an expired and a malformed marker, names file:line, kind and expiry, and ignores an active one', async () => {
		const file = write('src/dsl-components/A.tsx', [`// @experiment probe ${start} ${REASON}`, `// @experiment migration ${start} ${REASON}`, `// @experiment nope ${start} ${REASON}`, ''].join('\n'));
		expect(experimentExpiry.blocking).toBeUndefined();
		const violations = await experimentExpiry.check([file]);
		expect(violations.map((v) => v.line)).toEqual([1, 3]);
		expect(violations[0]!.message).toContain(`${file}:1`);
		expect(violations[0]!.message).toContain('probe experiment');
		expect(violations[0]!.message).toContain('expired at 2026-12-12T00:00:00Z');
		expect(violations[0]!.message).toContain('implement the fix at the source');
		expect(violations[1]!.message).toContain('unknown kind "nope"');
	});

	it('experiment-active is a non blocking info naming the kind and the expiry', async () => {
		const file = write('src/dsl-forks/A.tsx', `// @experiment migration ${start} ${REASON}\n// @experiment probe ${start} ${REASON}\n`);
		expect(experimentActive.blocking).toBe(false);
		expect(experimentActive.defaultSeverity).toBe('info');
		const violations = await experimentActive.check([file]);
		expect(violations).toHaveLength(1);
		expect(violations[0]!.message).toContain('migration experiment');
		expect(violations[0]!.message).toContain('2026-12-18T00:00:00Z');
		expect(violations[0]!.message).toContain('remove the code');
	});

	it('skips tests, generated files, declarations and node_modules', async () => {
		const text = '// temporary hack\n// @experiment bogus\n';
		const files = [
			write('src/dsl-components/A.test.tsx', text),
			write('src/dsl-components/A.generated.ts', text),
			write('src/dsl-components/generated/A.ts', text),
			write('src/dsl-components/A.d.ts', text),
			write('node_modules/p/A.ts', text),
			write('src/dsl-components/readme.md', text),
		];
		for (const rule of [experimentExpiry, experimentActive, experimentUndeclared]) {
			expect(await rule.check(files)).toEqual([]);
		}
	});

	it('experiment-undeclared is a warning before its grace end (the message says so) and an error from it', async () => {
		const file = write('src/dsl-components/A.ts', '// quick fix\n');
		const end = Date.parse(EXPERIMENT_UNDECLARED_GRACE_UNTIL);
		expect(EXPERIMENT_UNDECLARED_GRACE_UNTIL).toBe('2027-01-09T00:00:00Z');
		vi.setSystemTime(end - 1000);
		expect(experimentUndeclared.blocking).toBe(false);
		const before = await experimentUndeclared.check([file]);
		expect(before[0]!.message).toContain('declare it with');
		expect(before[0]!.message).toContain('@experiment <kind> <YYYY-MM-DD');
		expect(before[0]!.message).toContain(`warning until ${EXPERIMENT_UNDECLARED_GRACE_UNTIL}`);
		vi.setSystemTime(end);
		expect(experimentUndeclared.blocking).toBeUndefined();
		expect((await experimentUndeclared.check([file]))[0]!.message).not.toContain('warning');
	});
});
