// Every frame of the generated showcase pages (components-*.yaml) must render with its starting $vars. A component that throws
// on a props combination the generator cannot see (SearchBar needs `urlParam` or `value` + `onChange`) blanks the whole page
// in the showcase module, so it is caught here, one test per component, before the page ships.
import { render, screen } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { HeaderActionsProvider, HeaderActionsSlot } from './components/layout/header/HeaderActions.js';
import { RouterProvider } from './components/navigation/RouterProvider.js';
import { ToastProvider } from './components/overlay/Toast.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const packagesDir = path.resolve(here, '../..');
const generatorPath = path.resolve(packagesDir, 'dsl-renderer/dist/build/entriesGenerator.js');
// The generated entries file imports ../../../dsl-ui/src relative to its own location (see generatedEntries.bind.test.tsx).
const appRoot = path.join(packagesDir, '__entries-showcase-smoke-app');
const viewsDir = path.resolve(packagesDir, './app-module-showcase/src/dsl-views');
// The generated component pages (components-*.yaml) live apart from the hand-written views.
const catalogDir = path.join(viewsDir, 'catalog');
const COMPONENT_GROUPS = ['controls', 'dev', 'display', 'form', 'layout', 'navigation', 'overlay', 'table'];

type Renderer = typeof import('../../dsl-renderer/dist/index.js');
let registry: ReturnType<Renderer['createRegistry']>;
let DslRenderer: Renderer['DslRenderer'];

interface Frame {
	file: string;
	component: string;
	vars: Record<string, unknown>;
	node: Record<string, unknown>;
}

// Read at collection time so each component gets its own test name.
const frames: Frame[] = fs
	.readdirSync(catalogDir)
	.filter(file => /^components-.*\.yaml$/.test(file))
	.flatMap(file => {
		const doc = yaml.load(fs.readFileSync(path.join(catalogDir, file), 'utf8')) as { $vars?: Record<string, unknown>; items?: Array<Record<string, unknown>> };
		return (doc.items ?? [])
			.filter(item => item['$type'] === 'Card')
			.map(item => {
				const header = item['header'] as Array<{ label?: string }>;
				return { file, component: String(header[0]?.label), vars: doc.$vars ?? {}, node: item };
			});
	});

beforeAll(async () => {
	if (!fs.existsSync(generatorPath)) {
		throw new Error(`dsl-renderer is not built (${generatorPath} missing): run \`npm run build\` in packages/dsl-renderer first.`);
	}
	const { buildEntriesFile } = await import(/* @vite-ignore */ generatorPath);
	const content: string = buildEntriesFile(appRoot, COMPONENT_GROUPS.map(group => ({ pkg: 'dsl-ui', absDir: path.join(packagesDir, 'dsl-ui/src/components', group) })));
	const entriesPath = path.join(appRoot, 'src/generated/entries.tsx');
	fs.mkdirSync(path.dirname(entriesPath), { recursive: true });
	fs.writeFileSync(entriesPath, content);
	const { allEntries } = await import(/* @vite-ignore */ entriesPath);
	const renderer = await import('../../dsl-renderer/dist/index.js');
	registry = renderer.createRegistry(allEntries);
	DslRenderer = renderer.DslRenderer;
}, 300_000);

afterAll(() => {
	fs.rmSync(appRoot, { recursive: true, force: true });
});

describe('the generated showcase frames render', () => {
	it('finds the generated pages', () => {
		expect(frames.length).toBeGreaterThan(50);
	});

	it.each(frames.map(frame => [`${frame.file} / ${frame.component}`, frame] as const))('%s', (_name, frame) => {
		// Everything the page says at its starting state: an authoring report here is a sample (or a component) to fix, not noise to hide.
		const reports: string[] = [];
		vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => void reports.push(args.map(String).join(' ')));
		vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => void reports.push(args.map(String).join(' ')));
		// The host (the app shell) provides the router, the URL params and the toasts; a frame may rely on all three. GenericPageRunner provides `onAction` and `$refresh`
		// (ActionButton and RefreshButton report when nothing wires them): stand-ins here, a frame has no page to run.
		render(
			<MemoryRouter>
				<RouterProvider>
					<ToastProvider>
						<DslRenderer node={frame.node} registry={registry} ctx={{ $vars: frame.vars, $setVar: () => undefined, onAction: () => undefined, $refresh: () => undefined }} />
					</ToastProvider>
				</RouterProvider>
			</MemoryRouter>
		);
		// The renderer contains a node that throws in a box naming it: that box is the failure, not an exception.
		expect(screen.queryByText(/failed to render/)).toBeNull();
		// The frame name is in the test name; the messages say what to fix (a sample in samples.json, or the component).
		// The one message that is the host's, not the page's: a lazy component says once that its chunk is loading (Markdown is lazy).
		const authoring = reports.filter(report => !report.startsWith('[LazyBoundary]'));
		expect(authoring, `${frame.file} / ${frame.component} reports at its default state:\n${authoring.join('\n')}`).toEqual([]);
	});
});

function asRecord(value: unknown): Record<string, unknown> {
	if (typeof value !== 'object' || value === null) {
		throw new Error('a shell page must be a YAML mapping');
	}
	return Object.fromEntries(Object.entries(value));
}

// The hand-written shell pages (shell-*.yaml) are whole pages: rendered in a host that has a header-actions slot, as the shell does.
const shellPages = fs
	.readdirSync(viewsDir)
	.filter(file => /^shell-.*\.yaml$/.test(file))
	.map(file => [file, asRecord(yaml.load(fs.readFileSync(path.join(viewsDir, file), 'utf8')))] as const);

describe('the shell showcase pages render', () => {
	it.each(shellPages)('%s', (_file, node) => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(
			<MemoryRouter>
				<RouterProvider>
					<HeaderActionsProvider>
						<HeaderActionsSlot />
						<main data-testid="body">
							<DslRenderer node={node} registry={registry} ctx={{}} />
						</main>
					</HeaderActionsProvider>
				</RouterProvider>
			</MemoryRouter>
		);
		expect(container.querySelectorAll('h1').length).toBeLessThanOrEqual(1);
		expect(screen.queryByText(/failed to render/)).toBeNull();
	});

	it('the header trail page puts its h1 and its two actions in the slot, none in the body', () => {
		const node = shellPages.find(([file]) => file === 'shell-header-trail.yaml')![1];
		const { getByTestId } = render(
			<MemoryRouter>
				<RouterProvider>
					<HeaderActionsProvider>
						<HeaderActionsSlot />
						<main data-testid="body">
							<DslRenderer node={node} registry={registry} ctx={{}} />
						</main>
					</HeaderActionsProvider>
				</RouterProvider>
			</MemoryRouter>
		);
		const slot = getByTestId('header-actions-slot');
		expect(slot.querySelector('h1')?.textContent).toBe('Header in the trail row');
		expect(slot.querySelectorAll('button')).toHaveLength(2);
		expect(getByTestId('body').querySelector('h1')).toBeNull();
	});
});
