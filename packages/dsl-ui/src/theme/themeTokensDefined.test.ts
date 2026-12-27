// A colour utility built on a theme-sounding name that the Tailwind preset does not define (`bg-surface-subtle`) generates NO css:
// the control silently loses its hover, focus or tone. ContextMenu shipped that way. This reads every component source and fails on
// such a name, so the next one is caught at test time.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';

// @ts-expect-error - plain JS preset, no type declarations
import preset from '../../tailwind-preset.js';

const SRC = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const DEFINED = new Set(Object.keys((preset as { theme: { extend: { colors: Record<string, string> } } }).theme.extend.colors));
// First segments of the theme's colour names: a utility starting with one of these is meant to be a theme colour.
const THEME_HEADS = new Set([...DEFINED].map(name => name.split('-')[0]!));
// `border-border` is a theme colour; `border-b`, `text-xs`, `bg-black` are Tailwind's own and not judged (their heads are not theme heads).
// `text-content` etc. are judged as a whole name, with the opacity suffix removed.
const UTILITY = /(?<![\w-])(?:bg|text|border|ring|ring-offset|fill|stroke|from|to|via|divide|outline|placeholder|caret|accent|decoration|shadow)-([a-z][a-z0-9]*(?:-[a-z][a-z0-9]*)*)(?:\/[\w.[\]%]+)?(?![\w-])/g;
// Tailwind's own utilities that share a head with a theme colour (border-b, text-muted does not, text-primary is a colour). Written out, so an addition is deliberate.
const TAILWIND_OWN = new Set(['border-collapse', 'border-separate', 'border-spacing', 'border-solid', 'border-dashed', 'border-dotted', 'border-double', 'border-none', 'border-hidden', 'text-left', 'text-center', 'text-right', 'text-justify', 'text-start', 'text-end', 'text-wrap', 'text-nowrap', 'text-balance', 'text-pretty', 'text-ellipsis', 'text-clip', 'text-base', 'text-sm', 'text-xs', 'text-lg', 'text-xl', 'text-2xl', 'text-3xl', 'bg-none', 'bg-clip', 'bg-origin', 'bg-fixed', 'bg-local', 'bg-scroll', 'bg-cover', 'bg-contain', 'bg-center', 'bg-no-repeat', 'bg-repeat', 'bg-gradient', 'bg-blend', 'bg-top', 'bg-bottom', 'bg-left', 'bg-right']);

function sources(dir: string): string[] {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			return entry.name === 'node_modules' ? [] : sources(full);
		}
		return /\.(tsx|ts)$/.test(entry.name) && !entry.name.includes('.test.') ? [full] : [];
	});
}

function undefinedTokens(): string[] {
	const found: string[] = [];
	for (const file of sources(SRC)) {
		const text = fs.readFileSync(file, 'utf8');
		for (const match of text.matchAll(UTILITY)) {
			const name = match[1]!;
			const utility = match[0].slice(0, match[0].indexOf(name) - 1);
			const full = `${utility}-${name}`;
			const head = name.split('-')[0]!;
			if (!THEME_HEADS.has(head) || DEFINED.has(name) || TAILWIND_OWN.has(full)) {
				continue;
			}
			// `border-b`, `border-t-2`, `text-sm` and friends: a one-letter or numeric second segment is a Tailwind side or size, not a name.
			const rest = name.slice(head.length + 1);
			if (rest === '' || /^(?:[a-z]|\d+|x|y|[trblse]|\d+(?:\.\d+)?)$/.test(rest) || /^(?:[a-z]-)?\d/.test(rest)) {
				continue;
			}
			found.push(`${path.relative(SRC, file).replace(/\\/g, '/')}: ${full}`);
		}
	}
	return [...new Set(found)].sort();
}

describe('theme colour utilities', () => {
	it('finds the preset colours to compare against', () => {
		expect(DEFINED.has('muted-bg')).toBe(true);
		expect(DEFINED.size).toBeGreaterThan(30);
	});

	it('uses no theme-sounding colour name that the preset does not define', () => {
		expect(undefinedTokens()).toEqual([]);
	});
});
