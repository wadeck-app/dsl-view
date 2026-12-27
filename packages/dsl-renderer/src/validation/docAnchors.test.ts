import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The user-level skill `dsl-view-consumer` (owned by claude-owner) points to these sections by name. Renaming one breaks it silently,
// so the names are pinned: when this fails, update the skill with claude-owner in the same change.
const ROOT = resolve(__dirname, '../../../..');

const ANCHORS: ReadonlyArray<{ file: string; heading: string }> = [
	{ file: '.claude/docs/dsl-renderer-consumer-reference.md', heading: '### The three layers of an app' },
	{ file: '.claude/docs/inventory.md', heading: '' },
	{ file: 'README.md', heading: '### 1. Mark a candidate' },
	{ file: '.claude/guiding-principles.md', heading: '## Scope of dsl-ui' },
];

describe('sections the dsl-view-consumer skill points to', () => {
	for (const { file, heading } of ANCHORS) {
		it(`${file} ${heading === '' ? 'exists' : `has "${heading}"`}`, () => {
			const text = readFileSync(resolve(ROOT, file), 'utf8');
			if (heading !== '') {
				expect(text.split(/\r?\n/)).toContain(heading);
			}
		});
	}
});
