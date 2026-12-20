import { fireEvent, render, screen } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const packagesDir = path.resolve(here, '../..');
// Workspace build of the renderer (see scripts/generate-known-keys.ts for why not node_modules).
const generatorPath = path.resolve(packagesDir, 'dsl-renderer/dist/build/entriesGenerator.js');
// The generated file imports ../../../dsl-ui/src relative to its own location, so it has to sit at
// <app>/src/generated inside packages/ to run against the real sources.
const appRoot = path.join(packagesDir, '__entries-searchbar-bind-app');

// The built renderer, typed by what it exports (the test imports its dist, as generatedEntries.remount does).
type Renderer = typeof import('../../dsl-renderer/dist/index.js');
let registry: ReturnType<Renderer['createRegistry']>;
let DslRenderer: Renderer['DslRenderer'];

beforeAll(async () => {
	if (!fs.existsSync(generatorPath)) {
		throw new Error(`dsl-renderer is not built (${generatorPath} missing): run \`npm run build\` in packages/dsl-renderer first.`);
	}
	const { buildEntriesFile } = await import(/* @vite-ignore */ generatorPath);
	const content: string = buildEntriesFile(appRoot, [{ pkg: 'dsl-ui', absDir: path.join(packagesDir, 'dsl-ui/src/components/table') }]);
	const entriesPath = path.join(appRoot, 'src/generated/entries.tsx');
	fs.mkdirSync(path.dirname(entriesPath), { recursive: true });
	fs.writeFileSync(entriesPath, content);
	const { allEntries } = await import(/* @vite-ignore */ entriesPath);
	const renderer = await import('../../dsl-renderer/dist/index.js');
	registry = renderer.createRegistry(allEntries);
	DslRenderer = renderer.DslRenderer;
	// Generating entries for the form components takes a while under a loaded machine.
}, 300_000);

afterAll(() => {
	fs.rmSync(appRoot, { recursive: true, force: true });
});


// SearchBar is bound like a field: `bind: <var>` outside a Form and a table row reads and writes the page variable `$vars[bind]` (the replacement
// of a setVar brain on a search box). It keeps its clear button and its search role.
function renderSearch(node: Record<string, unknown>, ctx: Record<string, unknown>) {
	return render(<DslRenderer node={{ $type: 'SearchBar', placeholder: 'Search jobs...', debounceMs: 0, ...node }} registry={registry} ctx={ctx} />);
}

describe('SearchBar bound to a page variable', () => {
	it('shows $vars[bind] and writes the typed text through $setVar', () => {
		const setVar = vi.fn();
		renderSearch({ bind: 'search' }, { $vars: { search: 'nightly' }, $setVar: setVar });
		const box = screen.getByRole('searchbox', { name: /search jobs/i });
		expect(box).toHaveValue('nightly');
		fireEvent.change(box, { target: { value: 'nightly backup' } });
		expect(setVar).toHaveBeenCalledExactlyOnceWith('search', 'nightly backup');
	});

	it('its clear button empties the variable', () => {
		const setVar = vi.fn();
		renderSearch({ bind: 'search' }, { $vars: { search: 'nightly' }, $setVar: setVar });
		fireEvent.click(screen.getByRole('button', { name: /clear/i }));
		expect(setVar).toHaveBeenCalledExactlyOnceWith('search', '');
	});

	it('an unset variable is an empty search box', () => {
		renderSearch({ bind: 'search' }, { $vars: {}, $setVar: vi.fn() });
		expect(screen.getByRole('searchbox', { name: /search jobs/i })).toHaveValue('');
	});

	it('a node with neither bind nor urlParam is loud when typed in and writes nothing', () => {
		const setVar = vi.fn();
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		renderSearch({}, { $vars: {}, $setVar: setVar });
		fireEvent.change(screen.getByRole('searchbox', { name: /search jobs/i }), { target: { value: 'x' } });
		expect(setVar).not.toHaveBeenCalled();
		expect(error.mock.calls.flat().join(' ')).toContain('has no "bind"');
		error.mockRestore();
	});
});
