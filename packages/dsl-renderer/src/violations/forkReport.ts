import fs from 'node:fs';
import path from 'node:path';

import { parseForkBlock } from './forkBlock.js';

/**
 * The fork backlog of the dsl-ui owner: every `@fork` block found under some roots (the repositories of an organisation), grouped by the
 * generic name the fork asks dsl-ui for. A name asked for by several repositories ranks first: it is the next component to build.
 */

export interface ForkEntry {
	file: string;
	line: number;
	upstream: string | undefined;
	lacks: string | undefined;
	considered: string[];
}

const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', 'dist-module', '.git', 'storybook-static']);
const COMPONENT_FILE = /\.tsx$/;
const NOT_A_COMPONENT = /\.(test|stories)\.tsx$/;

function walk(directory: string, found: string[]): void {
	for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
		if (entry.isDirectory()) {
			if (!SKIPPED_DIRECTORIES.has(entry.name)) {
				walk(path.join(directory, entry.name), found);
			}
		} else if (COMPONENT_FILE.test(entry.name) && !NOT_A_COMPONENT.test(entry.name)) {
			found.push(path.join(directory, entry.name));
		}
	}
}

export function collectForks(roots: string[]): ForkEntry[] {
	const files: string[] = [];
	for (const root of roots) {
		walk(root, files);
	}
	const forks: ForkEntry[] = [];
	for (const file of files) {
		const block = parseForkBlock(fs.readFileSync(file, 'utf8'));
		if (block !== undefined) {
			forks.push({ file, line: block.line, upstream: block.upstream, lacks: block.lacks, considered: block.considered });
		}
	}
	return forks;
}

const plural = (count: number) => `${count} fork${count === 1 ? '' : 's'}`;

/** One group per `@upstream` name, biggest first, each fork with its file and what it says dsl-ui lacks. Paths are shown relative to `base`. */
export function formatForkReport(forks: ForkEntry[], base: string): string {
	const groups = new Map<string, ForkEntry[]>();
	for (const fork of forks) {
		const key = fork.upstream ?? '(no @upstream)';
		groups.set(key, [...(groups.get(key) ?? []), fork]);
	}
	const ordered = [...groups.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
	const lines: string[] = [];
	for (const [name, entries] of ordered) {
		lines.push(`${name === 'none' ? 'none (domain-specific)' : name}: ${plural(entries.length)}`);
		for (const entry of entries) {
			lines.push(`  ${path.relative(base, entry.file).replace(/\\/g, '/')}  ${entry.lacks ?? '(no @lacks)'}`);
		}
	}
	return lines.join('\n');
}
