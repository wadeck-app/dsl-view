import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// In the real shell every module ships its own stylesheet with its own copy of the dsl-ui utilities, and the sheet loaded last wins at equal
// specificity. A base utility plus a breakpoint override on one element (`hidden lg:flex`, `grid-cols-[a] sm:grid-cols-[b]`) can then lose:
// another module's later base `.hidden` beats our earlier `lg:flex`. Responsive classes of one element must not overlap: write
// `max-lg:hidden lg:flex`, never `hidden lg:flex`.
const SRC = join(__dirname, '..');
const DISPLAY = ['hidden', 'flex', 'block', 'grid', 'inline', 'inline-flex', 'inline-block', 'inline-grid', 'contents'];
const BREAKPOINT_DISPLAY = new RegExp(`^(?:sm|md|lg|xl|2xl):(?:${DISPLAY.join('|')})$`);

function sourceFiles(dir: string): string[] {
	return readdirSync(dir).flatMap(name => {
		const full = join(dir, name);
		if (statSync(full).isDirectory()) {
			return sourceFiles(full);
		}
		return /\.tsx?$/.test(name) && !/\.(test|stories)\.tsx?$/.test(name) ? [full] : [];
	});
}

/** The pairs of one class list that can lose across stylesheets, as readable strings. */
export function overlappingPairs(classList: string): string[] {
	const tokens = classList.split(/\s+/).filter(Boolean);
	const found: string[] = [];
	if (tokens.some(token => DISPLAY.includes(token)) && tokens.some(token => BREAKPOINT_DISPLAY.test(token))) {
		found.push('base display + breakpoint display');
	}
	if (tokens.some(token => token.startsWith('grid-cols-')) && tokens.some(token => /^(?:sm|md|lg|xl|2xl):grid-cols-/.test(token))) {
		found.push('base grid-cols + breakpoint grid-cols');
	}
	return found;
}

describe('responsive classes of one element do not overlap (stylesheet order of the real shell)', () => {
	it('detects the pairs it is meant to forbid', () => {
		expect(overlappingPairs('hidden lg:flex')).toHaveLength(1);
		expect(overlappingPairs('grid-cols-[a_b] sm:grid-cols-[c_d]')).toHaveLength(1);
		expect(overlappingPairs('max-lg:hidden lg:flex')).toHaveLength(0);
		expect(overlappingPairs('flex lg:w-[10px]')).toHaveLength(0);
	});

	it('no component source holds a class string with such a pair', () => {
		const offences: string[] = [];
		for (const file of sourceFiles(SRC)) {
			readFileSync(file, 'utf8')
				.split('\n')
				.forEach((line, index) => {
					for (const match of line.matchAll(/'([^'\n]+)'|"([^"\n]+)"/g)) {
						const pairs = overlappingPairs(match[1] ?? match[2] ?? '');
						if (pairs.length > 0) {
							offences.push(`${file.slice(SRC.length + 1)}:${index + 1} ${pairs.join(', ')}: ${match[0]}`);
						}
					}
				});
		}
		expect(offences).toEqual([]);
	});
});
