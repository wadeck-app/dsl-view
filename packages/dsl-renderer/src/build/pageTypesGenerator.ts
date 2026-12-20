import fs from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { load as parseYaml } from 'js-yaml';
import type { Plugin } from 'vite';
import type { ContractAdapter } from './ContractAdapter.js';
import type { HttpMethod } from '../routeBuilder.js';
import { readDslConfig } from './dslConfig.js';
import type { DslConfig } from './dslConfig.js';
import { isPathInside } from './pathUtils.js';
import { extractMethod, extractPath, normalizeUrlStructure } from './urlNormalizer.js';
import { isTypedSource } from '../sourceTypes.js';
import type { SourceTypeDescriptor, TypeExpression } from '../sourceTypes.js';
import { isTypedAction } from '../actionTypes.js';
import type { ActionTypeDescriptor } from '../actionTypes.js';

// ─── YAML page shape (only what we need) ─────────────────────────────────────

interface RawSourceSpec {
	url?: string;
}

type RawBrainSpec =
	| string
	| { $brain?: string; url?: string; [key: string]: unknown };

interface PageYaml {
	$sources?: Record<string, unknown>;
	$actions?: Record<string, unknown>;
	$queries?: Record<string, unknown>;
	$brains?: Record<string, string | RawBrainSpec>;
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

function extractUrl(spec: string | RawSourceSpec | RawBrainSpec | null | undefined): string | undefined {
	if (typeof spec === 'string') return spec;
	return spec?.url;
}

function isHttpBrain(spec: string | RawBrainSpec | null | undefined): boolean {
	if (!spec || typeof spec === 'string') return false;
	return (spec.$brain ?? '').startsWith('$brains.$http.');
}

// ─── Code generation ─────────────────────────────────────────────────────────

// One source or one brain of a page, typed against the contract. Only brains use `bodyTypeExpr`.
interface ContractEntry {
	name: string;
	contractKey: string | null;
	bodyTypeExpr?: string;
	responseTypeExpr: string;
	error: string | null;
	/** Until the grace period ends, a type without typeOf is said here and the entry stays `unknown`; afterwards it is `error`. */
	warning?: string;
	/** Import lines the type expression needs (typed entries; contract entries use the adapter's). */
	imports?: readonly string[];
}

/** A typed `$actions` or `$queries` entry: the types its type declares through typeOf. */
interface ActionEntry {
	name: string;
	section: '$actions' | '$queries';
	bodyTypeExpr: string;
	responseTypeExpr: string;
	error: string | null;
	warning?: string;
	imports: readonly string[];
}

/** The types the host registered for its own entries; what the build can read of them (no function of the runtime is called). */
// TODO(2026-12-20T15:40Z, grace period for app-core to add typeOf to its types): delete this constant, the `warning` of the entries below and
// the `now` option, make `typeOf` required in SourceTypeDescriptor and ActionTypeDescriptor (drop the `?`), and fix the tests and docs that name the grace.
const GRACE_END = '2026-12-20T15:40:00Z';
const TYPEOF_REQUIRED_FROM = Date.parse(GRACE_END);

export interface TypedEntryTypes {
	/** Clock of the grace period (tests). Default: the current time. */
	now?: Date;
	sourceTypes?: Readonly<Record<string, SourceTypeDescriptor>>;
	actionTypes?: Readonly<Record<string, ActionTypeDescriptor>>;
}

interface PageResult {
	slug: string;
	pascal: string;
	sources: ContractEntry[];
	brains: ContractEntry[];
	actions: ActionEntry[];
}

const NO_TYPES_GIVEN = (kind: 'source' | 'action'): string => `no ${kind}Types were given to pageTypesGenerator (same object as the \`${kind}Types\` prop of GenericPageRunner)`;

function typeOfTypedSource(name: string, raw: Record<string, unknown>, types: TypedEntryTypes['sourceTypes'], strict: boolean): ContractEntry {
	const typeName = raw.$type;
	const fail = (error: string): ContractEntry => ({ name, contractKey: null, responseTypeExpr: 'unknown', error });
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
	if (type.typeOf === undefined) {
		const message = `source type "${typeName}" has no typeOf, so the data of this entry cannot be typed. Add typeOf to the type (it returns the TypeScript type of its data).`;
		return strict ? fail(message) : { name, contractKey: null, responseTypeExpr: 'unknown', error: null, warning: `$sources.${name}: ${message} This becomes a build error on ${GRACE_END}.` };
	}
	const spec: Record<string, unknown> = { ...raw };
	const answer = type.typeOf(name, spec);
	if ('error' in answer) {
		return fail(`${answer.error}`);
	}
	return { name, contractKey: null, responseTypeExpr: answer.typeExpr, error: null, imports: answer.imports ?? [] };
}

function typeOfTypedActions(pageActions: Record<string, unknown> | undefined, section: '$actions' | '$queries', types: TypedEntryTypes['actionTypes'], strict: boolean): ActionEntry[] {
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
		if (type.typeOf === undefined) {
			const message = `${section}.${name}: action type "${typeName}" has no typeOf, so the body and response of this entry cannot be typed. Add typeOf to the type (it returns { body?, response? }).`;
			out.push(strict ? { ...base, error: message } : { ...base, error: null, warning: `${message} This becomes a build error on ${GRACE_END}.` });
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

function resolveEntries(
	items: Record<string, unknown>,
	mode: 'source' | 'brain',
	adapter: ContractAdapter | null,
	pageFile: string,
	sourceTypes?: TypedEntryTypes['sourceTypes'],
	strict = true,
): ContractEntry[] {
	const results: ContractEntry[] = [];

	for (const [name, spec] of Object.entries(items)) {
		// A typed entry (`$type`) is typed by its own type, never by the contract: its `url` means what the host says.
		if (mode === 'source' && isTypedSource(spec)) {
			results.push(typeOfTypedSource(name, spec, sourceTypes, strict));
			continue;
		}
		const rawUrl = extractUrl(spec as string | RawSourceSpec | RawBrainSpec | null);

		if (!rawUrl) continue;

		// For brains, skip non-HTTP brains ($ctx.*, custom registry)
		if (mode === 'brain' && !isHttpBrain(spec as RawBrainSpec | null)) continue;

		const method = extractMethod(rawUrl) as HttpMethod | undefined;
		const urlPath = extractPath(rawUrl);

		if (!method) {
			const error = `No HTTP method prefix in URL: "${rawUrl}" (in ${path.basename(pageFile)})`;
			results.push({ name, contractKey: null, responseTypeExpr: 'unknown', error });
			continue;
		}

		if (!adapter) {
			// No contract configured — type is unknown, emit a build warning
			const error = `No contract configured. Add a "contracts:" section to dsl.config.yaml to enable typing for ${rawUrl}`;
			results.push({ name, contractKey: null, responseTypeExpr: 'unknown', error });
			continue;
		}

		const normalizedPath = normalizeUrlStructure(urlPath);
		const resolved = adapter.resolve(method, normalizedPath);

		if (!resolved) {
			const error = `No contract match for: ${method} ${urlPath} (in ${path.basename(pageFile)})`;
			results.push({ name, contractKey: null, responseTypeExpr: 'unknown', error });
			continue;
		}

		results.push({
			name,
			contractKey: resolved.contractKey,
			responseTypeExpr: resolved.responseTypeExpr,
			bodyTypeExpr: resolved.bodyTypeExpr,
			error: null,
		});
	}

	return results;
}

function generatePageTypesFile(pages: PageResult[], adapter: ContractAdapter | null): string {
	const lines: string[] = [];

	lines.push('// AUTO-GENERATED by pageTypesGenerator — DO NOT EDIT');
	lines.push('// Source: src/dsl/pages/*.yaml + dsl.config.yaml');
	lines.push('');

	// Imports of the contract adapter and of the typed entries, each line once.
	const imports = new Set<string>(adapter ? adapter.getImports() : []);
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
					lines.push(`// @ts-expect-error Contract not found — ${src.error}`);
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

		// Brains
		for (const brain of page.brains) {
			if (brain.error) {
				lines.push(`// ERROR: ${brain.error}`);
				lines.push(`// @ts-expect-error Contract not found — ${brain.error}`);
				lines.push(`type _ContractCheck_${page.pascal}_brain_${brain.name} = never;`);
			} else if (brain.bodyTypeExpr) {
				lines.push(`type _ContractCheck_${page.pascal}_brain_${brain.name} = ${brain.bodyTypeExpr};`);
			}
		}
		const brainsWithBody = page.brains.filter((b) => !b.error && b.bodyTypeExpr);
		if (brainsWithBody.length > 0) {
			lines.push('');
			lines.push(`export type ${page.pascal}BrainBodies = {`);
			for (const brain of brainsWithBody) {
				lines.push(`\t${brain.name}: ${brain.bodyTypeExpr};`);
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

export async function buildPageTypesFile(appRoot: string, adapter: ContractAdapter | null, types: TypedEntryTypes = {}): Promise<void> {
	const strict = (types.now ?? new Date()).getTime() >= TYPEOF_REQUIRED_FROM;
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
	const warnings: string[] = [];

	for (const filename of yamlFiles) {
		const filePath = path.join(pagesDir, filename);
		const raw = parseYaml(fs.readFileSync(filePath, 'utf-8')) as PageYaml | null;
		if (!raw) continue;

		const slug = slugFromFilename(filename);
		const pascal = toPascalCase(slug);

		const sourceItems = raw.$sources ?? {};
		const brainItems = raw.$brains ?? {};

		const sources = resolveEntries(sourceItems, 'source', adapter, filePath, types.sourceTypes, strict);
		const brains = resolveEntries(brainItems, 'brain', adapter, filePath);
		const actions = [
			...typeOfTypedActions(raw.$actions, '$actions', types.actionTypes, strict),
			...typeOfTypedActions(raw.$queries, '$queries', types.actionTypes, strict),
		];

		// Collect errors for console output
		for (const s of sources) {
			if (s.error) errors.push(`  ${filename} $sources.${s.name}: ${s.error}`);
		}
		for (const b of brains) {
			if (b.error) errors.push(`  ${filename} $brains.${b.name}: ${b.error}`);
		}
		for (const a of actions) {
			if (a.error) errors.push(`  ${filename} ${a.error}`);
			if (a.warning) warnings.push(`  ${filename} ${a.warning}`);
		}
		for (const s of sources) {
			if (s.warning) warnings.push(`  ${filename} ${s.warning}`);
		}

		pages.push({ slug, pascal, sources, brains, actions });
	}

	if (warnings.length > 0) {
		console.warn(`[pageTypesGenerator] Entries left untyped (grace period):\n${warnings.join('\n')}`);
	}

	if (errors.length > 0) {
		console.error(`[pageTypesGenerator] Contract errors found:\n${errors.join('\n')}`);
	}

	const content = generatePageTypesFile(pages, adapter);

	fs.mkdirSync(path.dirname(outFile), { recursive: true });
	fs.writeFileSync(outFile, content, 'utf-8');
}

// ─── Dynamic adapter loading ──────────────────────────────────────────────────

// Entry file of an installed package, read from its package.json (exports["."] import/default, then module, main).
// Node's ESM loader rejects both a bare absolute path (Windows) and a directory (any OS), so the entry is resolved here
// and imported as a file URL.
export function resolveInstalledPackageEntry(packageDir: string): string {
	const manifestPath = path.join(packageDir, 'package.json');
	if (!fs.existsSync(manifestPath)) {
		throw new Error(`no package.json in ${packageDir}`);
	}
	const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8')) as {
		exports?: string | { '.'?: string | { import?: unknown; default?: unknown } };
		module?: string;
		main?: string;
	};
	const root = typeof manifest.exports === 'object' ? manifest.exports['.'] : manifest.exports;
	const fromExports = typeof root === 'object' && root !== null ? (root.import ?? root.default) : root;
	if (fromExports !== undefined && typeof fromExports !== 'string') {
		throw new Error(`${manifestPath}: exports["."] must resolve to a file path for "import" or "default", got ${JSON.stringify(fromExports)}`);
	}
	return path.resolve(packageDir, fromExports ?? manifest.module ?? manifest.main ?? 'index.js');
}

export async function loadAdapterFromConfig(
	config: DslConfig,
	appRoot: string,
): Promise<ContractAdapter | null> {
	if (!config.contracts || config.contracts.length === 0) return null;

	const { ZodContractAdapter } = await import('./adapters/ZodContractAdapter.js');

	// Merge all declared contracts into a single lookup
	const adapters: ContractAdapter[] = [];

	for (const decl of config.contracts) {
		if (decl.adapter && decl.adapter !== 'zod') {
			console.warn(`[pageTypesGenerator] Adapter "${decl.adapter}" not yet implemented, skipping ${decl.package}`);
			continue;
		}

		let mod: Record<string, unknown>;
		try {
			// Try to resolve the package from the app's node_modules first,
			// then fall back to normal resolution
			const resolved = path.resolve(appRoot, 'node_modules', decl.package);
			if (fs.existsSync(resolved)) {
				mod = await import(pathToFileURL(resolveInstalledPackageEntry(resolved)).href);
			} else {
				mod = await import(decl.package);
			}
		} catch (err) {
			throw new Error(
				`[pageTypesGenerator] Cannot import contract package "${decl.package}". ` +
					`Make sure it is listed in package.json dependencies.\n${String(err)}`,
			);
		}

		const routes = mod[decl.export];
		if (!routes || typeof routes !== 'object') {
			throw new Error(
				`[pageTypesGenerator] Export "${decl.export}" from "${decl.package}" is not a valid ApiRoutes object.`,
			);
		}

		adapters.push(
			new ZodContractAdapter(
				routes as Record<string, Record<string, unknown>>,
				decl.export,
				decl.package,
			),
		);
	}

	if (adapters.length === 0) return null;

	// Merge the adapters (one or several): try each in order, first match wins
	return {
		resolve: (method, normalizedPath) => {
			for (const a of adapters) {
				const result = a.resolve(method, normalizedPath);
				if (result) return result;
			}
			return null;
		},
		getImports: () => adapters.flatMap((a) => a.getImports()),
	};
}

// ─── Vite plugin ─────────────────────────────────────────────────────────────

export interface PageTypesGeneratorOptions extends TypedEntryTypes {
	appRoot?: string;
	adapter?: ContractAdapter;
}

export function pageTypesGenerator(options: PageTypesGeneratorOptions = {}): Plugin {
	let appRoot = '';
	let adapter: ContractAdapter | null = options.adapter ?? null;

	return {
		name: 'page-types-generator',
		enforce: 'pre',

		async configResolved(config) {
			appRoot = options.appRoot ?? config.root;

			if (!options.adapter) {
				const dslConfig = readDslConfig(appRoot);
				// A contract config error rejects here on purpose: it must be fixed before building.
				adapter = await loadAdapterFromConfig(dslConfig, appRoot);
				if (!adapter) {
					console.warn(
						'[pageTypesGenerator] No contracts configured in dsl.config.yaml — ' +
							'source/brain types will be "unknown". Add a "contracts:" section to enable typed contracts.',
					);
				}
			}
		},

		async buildStart() {
			await buildPageTypesFile(appRoot, adapter, { sourceTypes: options.sourceTypes, actionTypes: options.actionTypes, now: options.now });
		},

		async handleHotUpdate({ file }) {
			const pagesDir = path.join(appRoot, 'src', 'dsl', 'pages');
			if (file.endsWith('.yaml') && isPathInside(pagesDir, file)) {
				await buildPageTypesFile(appRoot, adapter, { sourceTypes: options.sourceTypes, actionTypes: options.actionTypes });
			}
		},
	};
}
