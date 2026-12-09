import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { collectForks, formatForkReport } from './forkReport.js';

let dir: string;
beforeEach(() => {
	dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fork-report-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function write(rel: string, content: string): void {
	const file = path.join(dir, rel);
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, content);
}

const fork = (upstream: string, lacks: string, considered = 'Table') => `/**\n * @fork\n * @upstream ${upstream}\n * @lacks ${lacks}\n * @considered ${considered}\n */\nexport const X = 1;\n`;

describe('collectForks', () => {
	it('lists the forks of the given roots, skipping node_modules, tests and files without a @fork block', () => {
		write('a/dsl-lib-a/src/forks/KeyValueList.tsx', fork('KeyValueList', 'a two column list of label and value'));
		write('a/dsl-lib-a/src/components/Plain.tsx', 'export const P = 1;');
		write('a/dsl-lib-a/node_modules/x/forks/Y.tsx', fork('Y', 'should never be read at all'));
		write('a/dsl-lib-a/src/forks/KeyValueList.test.tsx', fork('Z', 'a test file is not a fork at all'));
		const forks = collectForks([dir]);
		expect(forks.map((f) => path.basename(f.file))).toEqual(['KeyValueList.tsx']);
		expect(forks[0]).toMatchObject({ upstream: 'KeyValueList', lacks: 'a two column list of label and value', considered: ['Table'] });
	});
});

describe('formatForkReport', () => {
	it('groups the forks by the upstream name asked for: the more repos ask for it, the higher it ranks', () => {
		write('r1/dsl-lib-a/src/forks/KeyValueList.tsx', fork('KeyValueList', 'a two column list of label and value'));
		write('r2/dsl-lib-b/src/forks/Props.tsx', fork('KeyValueList', 'same need, other repository file'));
		write('r2/dsl-lib-b/src/forks/Glyph.tsx', fork('none', 'domain glyph with its own look here'));
		const report = formatForkReport(collectForks([dir]), dir);
		const lines = report.split('\n');
		expect(lines[0]).toBe('KeyValueList: 2 forks');
		expect(report).toContain('none (domain-specific): 1 fork');
		expect(report).toContain('r1/dsl-lib-a/src/forks/KeyValueList.tsx');
	});
});
