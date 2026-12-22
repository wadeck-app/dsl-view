import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { writeIfChanged } from './writeIfChanged.js';

describe('writeIfChanged', () => {
	let dir = '';
	beforeEach(() => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'write-if-changed-')); });
	afterEach(() => { fs.rmSync(dir, { recursive: true, force: true }); });

	it('creates a missing file', () => {
		const file = path.join(dir, 'a.txt');
		expect(writeIfChanged(file, 'one')).toBe(true);
		expect(fs.readFileSync(file, 'utf-8')).toBe('one');
	});

	it('does not touch a file that already holds the content (mtime unchanged)', () => {
		const file = path.join(dir, 'a.txt');
		fs.writeFileSync(file, 'one');
		const old = new Date('2020-01-01T00:00:00Z');
		fs.utimesSync(file, old, old);
		expect(writeIfChanged(file, 'one')).toBe(false);
		expect(fs.statSync(file).mtime.getTime()).toBe(old.getTime());
	});

	it('rewrites a file whose content differs', () => {
		const file = path.join(dir, 'a.txt');
		fs.writeFileSync(file, 'one');
		expect(writeIfChanged(file, 'two')).toBe(true);
		expect(fs.readFileSync(file, 'utf-8')).toBe('two');
	});
});
