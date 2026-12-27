import { fireEvent, render, screen } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { UrlParamContext } from '../context/UrlParamContext.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const here = path.dirname(fileURLToPath(import.meta.url));
const packagesDir = path.resolve(here, '../../..');
// Workspace build of the renderer (see scripts/generate-known-keys.ts for why not node_modules).
const generatorPath = path.resolve(packagesDir, 'dsl-renderer/dist/build/entriesGenerator.js');
// The generated file imports ../../../dsl-ui/src relative to its own location, so it has to sit at
// <app>/src/generated inside packages/ to run against the real sources.
const appRoot = path.join(packagesDir, '__entries-searchbar-bind-app');

// The built renderer, typed by what it exports (the test imports its dist, as generatedEntries.remount does).
type Renderer = typeof import('../../../dsl-renderer/dist/index.js');
let registry: ReturnType<Renderer['createRegistry']>;
let DslRenderer: Renderer['DslRenderer'];
let resetBoundEntryReports: Renderer['resetBoundEntryReports'];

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
	const renderer = await import('../../../dsl-renderer/dist/index.js');
	registry = renderer.createRegistry(allEntries);
	DslRenderer = renderer.DslRenderer;
	resetBoundEntryReports = renderer.resetBoundEntryReports;
	// Generating entries for the form components takes a while under a loaded machine.
}, 300_000);

// The renderer remembers what it already reported (once per component type): forget it between tests.
beforeEach(() => {
	resetBoundEntryReports();
});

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

	it('a node with neither bind nor urlParam is reported before any edit, once, and writes nothing when typed in', () => {
		const setVar = vi.fn();
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const view = renderSearch({}, { $vars: {}, $setVar: setVar });
		const texts = () => error.mock.calls.map(call => String(call[0]));
		// At render time, before the first keystroke.
		expect(texts()).toHaveLength(1);
		expect(texts()[0]).toContain('[SearchBar] has no "bind" (or "urlParam") and sits outside a Form and a table row');
		// The suggestion says what to write.
		expect(texts()[0]).toContain('Add a bind key (bind: <variable name>) to the node.');
		view.rerender(<DslRenderer node={{ $type: 'SearchBar', placeholder: 'Search jobs...', debounceMs: 0 }} registry={registry} ctx={{ $vars: {}, $setVar: setVar }} />);
		expect(texts()).toHaveLength(1);
		const box = screen.getByRole('searchbox', { name: /search jobs/i });
		fireEvent.change(box, { target: { value: 'x' } });
		fireEvent.change(box, { target: { value: 'xy' } });
		expect(setVar).not.toHaveBeenCalled();
		// The edit-lost message is its own report, made once for the two edits.
		const lost = texts().filter(text => text.includes('changed but the node has no "bind"'));
		expect(lost).toHaveLength(1);
		expect(lost[0]).toContain('Add a bind key (bind: <name>) to the node.');
		expect(texts()).toHaveLength(2);
	});

	it('does not report a node bound to a variable', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		renderSearch({ bind: 'search' }, { $vars: {}, $setVar: vi.fn() });
		expect(error).not.toHaveBeenCalled();
	});

	it('reports a bind that nothing can write (no $setVar) instead of dropping the edit silently', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		renderSearch({ bind: 'search' }, { $vars: { search: 'a' } });
		fireEvent.change(screen.getByRole('searchbox', { name: /search jobs/i }), { target: { value: 'ab' } });
		const texts = error.mock.calls.map(call => String(call[0]));
		expect(texts).toHaveLength(1);
		expect(texts[0]).toContain('[SearchBar] bind "search" cannot be written');
		expect(texts[0]).toContain('$setVar');
	});

	it('reports urlParam and bind written together (urlParam wins) once', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const setVar = vi.fn();
		// urlParam needs the router service; a minimal one is enough to render.
		render(
			<UrlParamContext.Provider value={{ get: () => 'from-url', set: vi.fn() } as never}>
				<DslRenderer node={{ $type: 'SearchBar', placeholder: 'Search jobs...', debounceMs: 0, urlParam: 'q', bind: 'search' }} registry={registry} ctx={{ $vars: { search: 'from-var' }, $setVar: setVar }} />
			</UrlParamContext.Provider>
		);
		expect(screen.getByRole('searchbox', { name: /search jobs/i })).toHaveValue('from-url');
		const texts = error.mock.calls.map(call => String(call[0]));
		expect(texts).toHaveLength(1);
		expect(texts[0]).toContain('[SearchBar] has both "bind" ("search") and "urlParam": "urlParam" wins');
	});

	it('a urlParam alone is not reported unbound', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		render(
			<UrlParamContext.Provider value={{ get: () => null, set: vi.fn() } as never}>
				<DslRenderer node={{ $type: 'SearchBar', placeholder: 'Search jobs...', debounceMs: 0, urlParam: 'q' }} registry={registry} ctx={{ $vars: {} }} />
			</UrlParamContext.Provider>
		);
		expect(error).not.toHaveBeenCalled();
	});
});
