import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// `npm run build` writes this file (build:styles); a missing one is a build that was not run, never a skipped test.
const styles = resolve(dirname(fileURLToPath(import.meta.url)), '../dist/styles.css');

function load(): string {
	if (!existsSync(styles)) {
		throw new Error(`${styles} is missing: run "npm run build" in packages/dsl-ui before this test.`);
	}
	return readFileSync(styles, 'utf8');
}

describe('dist/styles.css (the compiled classes of dsl-ui, loaded once by the shell)', () => {
	it('carries the classes that read the shell theme variables', () => {
		const css = load();
		expect(css).toContain('.bg-surface{');
		expect(css).toContain('background-color:var(--color-surface)');
		expect(css).toContain('.text-content{');
		expect(css).toContain('.top-shell-bar{');
		// The compact size of Badge follows the shell density: it is xs minus a pixel, never a fixed 11px.
		expect(css).toMatch(/\.text-2xs\{font-size:calc\(var\(--text-xs, ?\.75rem\) - \.0625rem\)/);
	});

	it('carries the responsive and state variants the components use', () => {
		const css = load();
		expect(css).toMatch(/\.hover\\:[a-z-]+:hover\{/);
		expect(css).toMatch(/@media \(min-width:\d+px\)\{\.(sm|md|lg)\\:/);
	});

	// A dark: variant keys off any .dark ancestor and ignores a nested ThemeScope (theming.md); colours are tokens.
	// A hit usually means a comment or a string quotes a class name such as a dark-prefixed palette class: Tailwind scans those too.
	it('ships no dark: variant class (colours are theme tokens)', () => {
		expect(load()).not.toMatch(/\.dark\\:/);
	});

	it('ships no preflight: the base layer belongs to the shell', () => {
		const css = load();
		expect(css).not.toMatch(/(^|\})\*,:(after|before|:after|:before)[^{]*\{[^}]*box-sizing/);
		expect(css).not.toContain('html{line-height');
		expect(css).not.toContain('::backdrop{--tw-');
	});

	it('ships no colour token and no root rule: the palette belongs to theme.css and the shell', () => {
		const css = load();
		expect(css).not.toContain(':root');
		expect(css).not.toMatch(/--color-surface:/);
	});

	it('is not layered and not scoped: the shell decides the cascade layer', () => {
		const css = load();
		expect(css).not.toContain('@layer');
		expect(css).not.toContain('.agents-scope');
	});
});
