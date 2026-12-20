import fs from 'fs';
import path from 'path';
import { load as parseYaml } from 'js-yaml';
import type { Plugin } from 'vite';
import { readDslConfig } from './dslConfig.js';
import { isPathInside } from './pathUtils.js';
import { untypedSourceProblem } from '../dslKeys.js';
import { isTypedSource } from '../sourceTypes.js';
import type { SourceTypeDescriptor, TypeExpression } from '../sourceTypes.js';
import { isTypedAction } from '../actionTypes.js';
import type { ActionTypeDescriptor } from '../actionTypes.js';

// ─── YAML page shape (only what we need) ─────────────────────────────────────

interface PageYaml {
	$sources?: Record<string, unknown>;
	$actions?: Record<string, unknown>;
	$queries?: Record<string, unknown>;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function slugFromFilename(filename: string): string {
	return path.basename(filename, '.yaml');
}

function toPascalCase(slug: string): string {
	return slug
		.split(/[-_]/)
		.map((s) => s.charAt(0).toUpperCase() + s.slice(1))
		.join('');
}

// ─── Code generation ─────────────────────────────────────────────────────────

// One source of a page, typed by its source type.
interface SourceEntry {
	name: string;
	responseTypeExpr: string;
	error: string | null;
	/** Import lines the type expression needs. */
	imports?: readonly string[];
}

/** A typed `$actions` or `$queries` entry: the types its type declares through typeOf. */
interface ActionEntry {
	name: string;
	section: '$actions' | '$queries';
	bodyTypeExpr: string;
	responseTypeExpr: string;
	error: string | null;
	imports: readonly string[];
}

/** The types the host registered for its own entries; what the build can read of them (no function of the runtime is called). */
export interface TypedEntryTypes {
	sourceTypes?: Readonly<Record<string, SourceTypeDescriptor>>;
	actionTypes?: Readonly<Record<string, ActionTypeDescriptor>>;
}

interface PageResult {
	slug: string;
	pascal: string;
	sources: SourceEntry[];
	actions: ActionEntry[];
}

const NO_TYPES_GIVEN = (kind: 'source' | 'action'): string => `no ${kind}Types were given to pageTypesGenerator (same object as the \`${kind}Types\` prop of GenericPageRunner)`;

function typeOfTypedSource(name: string, raw: Record<string, unknown>, types: TypedEntryTypes['sourceTypes']): SourceEntry {
	const typeName = raw.$type;
	const fail = (error: string): SourceEntry => ({ name, responseTypeExpr: 'unknown', error: `$sources.${name}: ${error}` });
	if (typeof typeName !== 'string') {
		return fail(`$type must be a string naming a registered source type, got ${JSON.stringify(typeName)}`);
	}
	if (types === undefined) {
		return fail(`$type "${typeName}" cannot be typed: ${NO_TYPES_GIVEN('source')}`);
	}
	const type = types[typeName];
	if (type === undefined) {
		return fail(`unknown source type "${typeName}". Types of this host: ${Object.keys(types).join(', ') || '(none registered)'}.`);
	}
	// Required by the type, but a host written in JavaScript can still leave it out.
	if (typeof type.typeOf !== 'function') {
		return fail(`source type "${typeName}" has no typeOf, so the data of this entry cannot be typed. Add typeOf to the type (it returns the TypeScript type of its data).`);
	}
	const spec: Record<string, unknown> = { ...raw };
	const answer = type.typeOf(name, spec);
	if ('error' in answer) {
		return fail(`${answer.error}`);
	}
	return { name, responseTypeExpr: answer.typeExpr, error: null, imports: answer.imports ?? [] };
}

function typeOfTypedActions(pageActions: Record<string, unknown> | undefined, section: '$actions' | '$queries', types: TypedEntryTypes['actionTypes']): ActionEntry[] {
	const out: ActionEntry[] = [];
	for (const [name, raw] of Object.entries(pageActions ?? {})) {
		if (!isTypedAction(raw)) continue;
		const base = { name, section, bodyTypeExpr: 'never', responseTypeExpr: 'unknown', imports: [] as readonly string[] };
		const typeName = (raw as { $type: unknown }).$type;
		if (typeof typeName !== 'string') {
			out.push({ ...base, error: `${section}.${name}: $type must be a string naming a registered action type, got ${JSON.stringify(typeName)}` });
			continue;
		}
		if (types === undefined) {
			out.push({ ...base, error: `${section}.${name}: $type "${typeName}" cannot be typed: ${NO_TYPES_GIVEN('action')}` });
			continue;
		}
		const type = types[typeName];
		if (type === undefined) {
			out.push({ ...base, error: `${section}.${name}: unknown action type "${typeName}". Types of this host: ${Object.keys(types).join(', ') || '(none registered)'}.` });
			continue;
		}
		// Required by the type, but a host written in JavaScript can still leave it out.
		if (typeof type.typeOf !== 'function') {
			out.push({ ...base, error: `${section}.${name}: action type "${typeName}" has no typeOf, so the body and response of this entry cannot be typed. Add typeOf to the type (it returns { body?, response? }).` });
			continue;
		}
		const answer = type.typeOf(name, { ...(raw as Record<string, unknown>) });
		if ('error' in answer) {
			out.push({ ...base, error: `${section}.${name}: ${answer.error}` });
			continue;
		}
		const parts: (TypeExpression | undefined)[] = [answer.body, answer.response];
		out.push({
			...base,
			error: null,
			bodyTypeExpr: answer.body?.typeExpr ?? 'never',
			responseTypeExpr: answer.response?.typeExpr ?? 'unknown',
			imports: parts.flatMap((p) => p?.imports ?? []),
		});
	}
	return out;
}

function resolveEntries(items: Record<string, unknown>, sourceTypes?: TypedEntryTypes['sourceTypes']): SourceEntry[] {
	return Object.entries(items).map(([name, spec]) =>
		isTypedSource(spec)
			? typeOfTypedSource(name, spec, sourceTypes)
			: // No `$type`: the untyped url form was removed and the runner refuses the entry. Same message as the static diagnostic.
				{ name, responseTypeExpr: 'unknown', error: untypedSourceProblem(name, spec).message },
	);
}

function generatePageTypesFile(pages: PageResult[]): string {
	const lines: string[] = [];

	lines.push('// AUTO-GENERATED by pageTypesGenerator — DO NOT EDIT');
	lines.push('// Source: src/dsl/pages/*.yaml');
	lines.push('');

	// Imports of the typed entries, each line once.
	const imports = new Set<string>();
	for (const page of pages) {
		for (const entry of [...page.sources, ...page.actions]) {
			for (const imp of entry.imports ?? []) {
				imports.add(imp);
			}
		}
	}
	if (imports.size > 0) {
		for (const imp of imports) {
			lines.push(imp);
		}
		lines.push('');
	}

	const pageSlugMap: string[] = [];

	for (const page of pages) {
		lines.push(`// ─── Page: ${page.slug}.yaml ───`);
		lines.push('');

		// Sources
		if (page.sources.length > 0) {
			for (const src of page.sources) {
				if (src.error) {
					lines.push(`// ERROR: ${src.error}`);
					// Emit a TS error that fails the build with a useful message
					lines.push(`// @ts-expect-error Source type problem — ${src.error}`);
					lines.push(`type _ContractCheck_${page.pascal}_source_${src.name} = never;`);
				} else {
					// Compile-time existence check: this line fails if the URL doesn't exist in Routes
					lines.push(`type _ContractCheck_${page.pascal}_source_${src.name} = ${src.responseTypeExpr};`);
				}
			}
			lines.push('');

			lines.push(`export type ${page.pascal}PageSources = {`);
			for (const src of page.sources) {
				lines.push(`\t${src.name}: ${src.responseTypeExpr};`);
			}
			lines.push('};');
			lines.push('');
		} else {
			lines.push(`export type ${page.pascal}PageSources = Record<string, never>;`);
			lines.push('');
		}

		// Typed $actions and $queries: what each sends and returns, as its type declares.
		for (const action of page.actions) {
			if (action.error) {
				lines.push(`// ERROR: ${action.error}`);
				lines.push(`// @ts-expect-error Action type problem — ${action.error}`);
				lines.push(`type _TypeOfCheck_${page.pascal}_${action.section.slice(1)}_${action.name} = never;`);
			}
		}
		const typedActions = page.actions.filter((a) => !a.error);
		if (typedActions.length > 0) {
			lines.push(`export type ${page.pascal}PageActions = {`);
			for (const action of typedActions) {
				lines.push(`\t${action.name}: { body: ${action.bodyTypeExpr}; response: ${action.responseTypeExpr} };`);
			}
			lines.push('};');
			lines.push('');
		}

		pageSlugMap.push(`\t'${page.slug}': ${page.pascal}PageSources;`);
	}

	// Aggregate map
	lines.push('// Aggregated map of all page source types, indexed by page filename slug');
	lines.push('export type PageSourcesMap = {');
	for (const entry of pageSlugMap) {
		lines.push(entry);
	}
	lines.push('};');
	lines.push('');

	return lines.join('\n');
}

// ─── Core build function ──────────────────────────────────────────────────────

export async function buildPageTypesFile(appRoot: string, types: TypedEntryTypes = {}): Promise<void> {
	const pagesDir = path.join(appRoot, 'src', 'dsl', 'pages');
	const outFile = path.join(appRoot, 'src', 'generated', 'page-types.ts');

	if (!fs.existsSync(pagesDir)) {
		console.warn('[pageTypesGenerator] No src/dsl/pages directory found, skipping.');
		return;
	}

	const yamlFiles = fs
		.readdirSync(pagesDir)
		.filter((f) => f.endsWith('.yaml'))
		.sort();

	const pages: PageResult[] = [];
	const errors: string[] = [];

	for (const filename of yamlFiles) {
		const filePath = path.join(pagesDir, filename);
		const raw = parseYaml(fs.readFileSync(filePath, 'utf-8')) as PageYaml | null;
		if (!raw) continue;

		const slug = slugFromFilename(filename);
		const pascal = toPascalCase(slug);

		const sourceItems = raw.$sources ?? {};

		const sources = resolveEntries(sourceItems, types.sourceTypes);
		const actions = [
			...typeOfTypedActions(raw.$actions, '$actions', types.actionTypes),
			...typeOfTypedActions(raw.$queries, '$queries', types.actionTypes),
		];

		// Collect errors for console output
		for (const s of sources) {
			if (s.error) errors.push(`  ${filename} ${s.error}`);
		}
		for (const a of actions) {
			if (a.error) errors.push(`  ${filename} ${a.error}`);
		}

		pages.push({ slug, pascal, sources, actions });
	}

	if (errors.length > 0) {
		console.error(`[pageTypesGenerator] Type errors found:\n${errors.join('\n')}`);
	}

	const content = generatePageTypesFile(pages);

	fs.mkdirSync(path.dirname(outFile), { recursive: true });
	fs.writeFileSync(outFile, content, 'utf-8');
}

// ─── Vite plugin ─────────────────────────────────────────────────────────────

export interface PageTypesGeneratorOptions extends TypedEntryTypes {
	appRoot?: string;
}

export function pageTypesGenerator(options: PageTypesGeneratorOptions = {}): Plugin {
	let appRoot = '';

	return {
		name: 'page-types-generator',
		enforce: 'pre',

		async configResolved(config) {
			appRoot = options.appRoot ?? config.root;
			// A removed option fails loud: ignoring it would type every source as unknown without a word.
			if ('adapter' in options) {
				throw new Error(
					'[pageTypesGenerator] The `adapter` option was removed: sources are typed by their source type (`typeOf`), not by a contract adapter. ' +
						'Remove `adapter` and give the plugin `sourceTypes` and `actionTypes` (the objects the host passes to GenericPageRunner).',
				);
			}
			if (readDslConfig(appRoot).contracts !== undefined) {
				console.warn(
					'[pageTypesGenerator] The `contracts:` section of dsl.config.yaml is no longer read: sources are typed by their source type (`typeOf`). ' +
						'Remove the section and pass `sourceTypes` / `actionTypes` to pageTypesGenerator.',
				);
			}
		},

		async buildStart() {
			await buildPageTypesFile(appRoot, { sourceTypes: options.sourceTypes, actionTypes: options.actionTypes });
		},

		async handleHotUpdate({ file }) {
			const pagesDir = path.join(appRoot, 'src', 'dsl', 'pages');
			if (file.endsWith('.yaml') && isPathInside(pagesDir, file)) {
				await buildPageTypesFile(appRoot, { sourceTypes: options.sourceTypes, actionTypes: options.actionTypes });
			}
		},
	};
}
