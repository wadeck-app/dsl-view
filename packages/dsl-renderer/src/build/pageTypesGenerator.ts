import fs from 'fs';
import path from 'path';
import { load as parseYaml } from 'js-yaml';
import type { Plugin } from 'vite';
import { readDslConfig } from './dslConfig.js';
import { isPathInside } from './pathUtils.js';
import { untypedSourceProblem } from '../validation/dslKeys.js';
import { isTypedSource } from '../hostTypes/sourceTypes.js';
import type { SourceTypeDescriptor, TypeExpression } from '../hostTypes/sourceTypes.js';
import { isTypedAction } from '../hostTypes/actionTypes.js';
import type { ActionTypeDescriptor } from '../hostTypes/actionTypes.js';
import { collectBindings } from './pageBindings.js';
import type { CheckedBinding } from './pageBindings.js';
import { writeIfChanged } from './writeIfChanged.js';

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

/**
 * The TypeScript type of the PROPS of a registered component, as the host knows it (e.g. `{ typeExpr: "import('@wadeck-app/dsl-ui').DataTableProps" }`),
 * or why it cannot say. Same `{ typeExpr, imports? }` shape as the `typeOf` of a source or action type.
 */
export type ComponentTypesFn = (name: string) => TypeExpression | { error: string };

/** The types the host registered for its own entries; what the build can read of them (no function of the runtime is called). */
export interface TypedEntryTypes {
	sourceTypes?: Readonly<Record<string, SourceTypeDescriptor>>;
	actionTypes?: Readonly<Record<string, ActionTypeDescriptor>>;
	/**
	 * Props type of a component: every prop bound to `$sources.<name>[.path]` is asserted against it in the generated file, so the module's own tsc
	 * rejects a wrong binding. Needed as soon as a page binds such a prop (no default: a missing answer fails the build, it is never skipped).
	 */
	componentTypes?: ComponentTypesFn;
}

/** A bound prop in the generated file: an assertion, or a build failure naming the node. */
interface BindingEntry {
	/** Comment above it: YAML file, node path, prop, authored value. */
	comment: string;
	assertion: string | null;
	error: string | null;
	imports: readonly string[];
}

interface PageResult {
	slug: string;
	pascal: string;
	sources: SourceEntry[];
	actions: ActionEntry[];
	bindings: BindingEntry[];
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

const tsString = (value: string): string => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

// `<Page>PageSources['x']`, then one step per path segment, dropping null/undefined at each (a source is undefined while it loads: handled at run time).
function sourceReadType(pascal: string, binding: CheckedBinding): string {
	let type = `NonNullable<${pascal}PageSources[${tsString(binding.source)}]>`;
	for (const segment of binding.segments) {
		type = `NonNullable<${type}[${segment.kind === 'key' ? tsString(segment.name) : 'number'}]>`;
	}
	return type;
}

const NO_COMPONENT_TYPES =
	'no componentTypes were given to pageTypesGenerator (a function (componentName) => { typeExpr, imports? } | { error }: the host knows the props type of the components it registers)';

type ComponentAnswer = TypeExpression | { error: string };

/**
 * The assertion of each prop bound to `$sources.x[.path]` on a page, and a console line for each other bound prop ("binding-unchecked").
 * A failure (component without answer, source not declared on the page) is an entry with an error: same mechanism as a source type problem.
 */
function typeBindings(
	filename: string,
	file: string,
	unchecked: string[],
	pascal: string,
	page: Record<string, unknown>,
	sources: SourceEntry[],
	componentTypes: ComponentTypesFn | undefined,
	answers: Map<string, ComponentAnswer>,
): BindingEntry[] {
	const out: BindingEntry[] = [];
	const answerFor = (type: string): ComponentAnswer => {
		let answer = answers.get(type);
		if (answer === undefined) {
			try {
				answer = componentTypes === undefined ? { error: NO_COMPONENT_TYPES } : componentTypes(type);
			} catch (e) {
				answer = { error: `componentTypes("${type}") threw: ${e instanceof Error ? e.message : String(e)}` };
			}
			// A host written in JavaScript can return anything.
			if (typeof answer !== 'object' || answer === null || !('typeExpr' in answer || 'error' in answer)) {
				answer = { error: `componentTypes("${type}") must return { typeExpr, imports? } or { error }, got ${JSON.stringify(answer)}` };
			}
			answers.set(type, answer);
		}
		return answer;
	};
	let assertions = 0;
	// A node whose component has no answer fails once, not once per prop.
	const failedNodes = new Set<string>();
	for (const binding of collectBindings(page)) {
		if (binding.kind === 'unwalked') {
			unchecked.push(`[pageTypesGenerator] binding-unchecked: ${filename} ${binding.nodePath} (${binding.type}): this node sits inside a plain map or a list of maps the check does not walk, so none of its bound props is checked against the prop type.`);
			continue;
		}
		const where = `${filename} ${binding.nodePath}.${binding.prop} (${binding.type})`;
		if (binding.kind === 'unchecked') {
			unchecked.push(`[pageTypesGenerator] binding-unchecked: ${where} = ${JSON.stringify(binding.raw)} is an expression, not checked against the prop type of ${binding.type}.`);
			continue;
		}
		const comment = `${file} ${binding.nodePath}.${binding.prop} <- ${binding.raw}`;
		const source = sources.find((s) => s.name === binding.source);
		if (!source) {
			out.push({
				comment,
				assertion: null,
				error: `${where}: \`$sources.${binding.source}\` is not a source of this page (declared: ${sources.map((s) => s.name).join(', ') || '(none)'}).`,
				imports: [],
			});
			continue;
		}
		// Its own problem is already reported; asserting against `unknown` would only add noise.
		if (source.error) {
			continue;
		}
		const answer = answerFor(binding.type);
		if ('error' in answer) {
			const nodeKey = `${binding.nodePath}|${binding.type}`;
			if (!failedNodes.has(nodeKey)) {
				failedNodes.add(nodeKey);
				out.push({
					comment: `${file} ${binding.nodePath} (${binding.type})`,
					assertion: null,
					error: `${filename} ${binding.nodePath} (${binding.type}): the props type of this component is unknown, so its bound props cannot be checked: ${answer.error}`,
					imports: [],
				});
			}
			continue;
		}
		assertions += 1;
		out.push({
			comment,
			assertion: `type _Bind_${pascal}_${assertions} = Assert<${sourceReadType(pascal, binding)}, NonNullable<(${answer.typeExpr})[${tsString(binding.prop)}]>>;`,
			error: null,
			imports: answer.imports ?? [],
		});
	}
	return out;
}

function generatePageTypesFile(pages: PageResult[], sourceLabel: string): string {
	const lines: string[] = [];

	lines.push('// AUTO-GENERATED by pageTypesGenerator — DO NOT EDIT');
	lines.push(`// Source: ${sourceLabel}`);
	lines.push('');

	// Imports of the typed entries, each line once.
	const imports = new Set<string>();
	for (const page of pages) {
		for (const entry of [...page.sources, ...page.actions, ...page.bindings]) {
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

	if (pages.some((p) => p.bindings.some((b) => b.assertion !== null))) {
		lines.push('// The value of a source must be assignable to the type of the prop it is bound to.');
		lines.push('type Assert<Actual extends Expected, Expected> = [Actual] extends [Expected] ? true : never;');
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

		// Bound props: one assertion each; tsc points at it when a source value does not fit the prop.
		let failures = 0;
		for (const binding of page.bindings) {
			lines.push(`// ${binding.comment.replace(/\s+/g, ' ')}`);
			if (binding.error !== null) {
				failures += 1;
				const oneLine = binding.error.replace(/\s+/g, ' ');
				lines.push(`// ERROR: ${oneLine}`);
				lines.push(`// @ts-expect-error Binding problem — ${oneLine}`);
				lines.push(`type _BindError_${page.pascal}_${failures} = never;`);
			} else {
				lines.push(binding.assertion!);
			}
		}
		if (page.bindings.length > 0) {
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

/** Which views are read and where the generated file goes, on top of the types of the host. */
export interface PageTypesLocation {
	/**
	 * Absolute paths of the view files to check, used INSTEAD of the `src/dsl/pages/*.yaml` convention (an app-core module declares its views in its manifest, in any folder).
	 * A path that does not exist or is not a YAML mapping is a problem naming it. Two files with the same name (`home.yaml`) are a problem: the generated type names come from it.
	 */
	pages?: readonly string[];
	/** Absolute path of the generated file. Default: `<appRoot>/src/generated/page-types.ts`. Its folder is created when missing. */
	outFile?: string;
}

/**
 * What `buildPageTypesFile` found. It never prints and never throws for an authoring mistake: the caller decides (the Vite plugin fails the build, `app-core-cli check` exits non-zero).
 */
export interface PageTypesResult {
	/** Path written, or `null` when there was no view to check (nothing is written then). The file is written even with problems: it carries the `@ts-expect-error` markers, so tsc fails too. */
	file: string | null;
	/** Failures: a source, action or component type that cannot be worked out, an unknown `$sources.x`, an unreadable view, no view at all. A caller must fail on `problems.length > 0`. */
	problems: string[];
	/** `binding-unchecked` notes (a bound expression that is not checked). Warnings only, never a failure. */
	unchecked: string[];
}

const toPosixPath = (p: string): string => p.replace(/\\/g, '/');

interface ViewFile {
	/** Name used in problems: the file name for the convention folder, the path relative to the app root for `pages`. */
	display: string;
	/** Path from the app root, in the comments of the generated file. */
	relative: string;
	absolute: string;
}

/** Builds the types of the views and writes them (see `PageTypesResult`). Console output is left to the caller. */
export async function buildPageTypesFile(appRoot: string, types: TypedEntryTypes & PageTypesLocation = {}): Promise<PageTypesResult> {
	const outFile = types.outFile ?? path.join(appRoot, 'src', 'generated', 'page-types.ts');
	const problems: string[] = [];
	const unchecked: string[] = [];
	const relativeTo = (p: string) => toPosixPath(path.relative(appRoot, p));

	let views: ViewFile[];
	let sourceLabel: string;
	if (types.pages !== undefined) {
		if (types.pages.length === 0) {
			return { file: null, problems: ['no views to check: `pages` is empty'], unchecked };
		}
		views = types.pages.map((absolute) => ({ display: relativeTo(absolute), relative: relativeTo(absolute), absolute }));
		sourceLabel = views.map((v) => v.relative).join(', ');
	} else {
		const pagesDir = path.join(appRoot, 'src', 'dsl', 'pages');
		if (!fs.existsSync(pagesDir)) {
			return { file: null, problems: [`no views to check: ${pagesDir} does not exist; pass \`pages: [...]\``], unchecked };
		}
		views = fs
			.readdirSync(pagesDir)
			.filter((f) => f.endsWith('.yaml'))
			.sort()
			.map((f) => ({ display: f, relative: relativeTo(path.join(pagesDir, f)), absolute: path.join(pagesDir, f) }));
		sourceLabel = 'src/dsl/pages/*.yaml';
	}

	const pages: PageResult[] = [];
	// One question per component name for the whole build.
	const componentAnswers = new Map<string, ComponentAnswer>();
	const slugs = new Map<string, string>();

	for (const view of views) {
		const filename = view.display;
		let text: string;
		try {
			text = fs.readFileSync(view.absolute, 'utf-8');
		} catch (e) {
			problems.push(`${view.absolute}: cannot read this view: ${e instanceof Error ? e.message : String(e)}`);
			continue;
		}
		let raw: unknown;
		try {
			raw = parseYaml(text);
		} catch (e) {
			problems.push(`${view.absolute}: not valid YAML: ${e instanceof Error ? e.message : String(e)}`);
			continue;
		}
		if (raw === null || raw === undefined) continue;
		if (typeof raw !== 'object' || Array.isArray(raw)) {
			problems.push(`${view.absolute}: not a YAML mapping (a view is an object with \`$type\`, got ${Array.isArray(raw) ? 'a list' : typeof raw}).`);
			continue;
		}
		const page = raw as PageYaml;

		const slug = slugFromFilename(view.absolute);
		const previous = slugs.get(slug);
		if (previous !== undefined) {
			problems.push(`${view.absolute}: another view is already named "${slug}" (${previous}); the generated types are named after the file, rename one of them.`);
			continue;
		}
		slugs.set(slug, view.absolute);
		const pascal = toPascalCase(slug);

		const sources = resolveEntries(page.$sources ?? {}, types.sourceTypes);
		const actions = [
			...typeOfTypedActions(page.$actions, '$actions', types.actionTypes),
			...typeOfTypedActions(page.$queries, '$queries', types.actionTypes),
		];

		for (const s of sources) {
			if (s.error) problems.push(`${filename} ${s.error}`);
		}
		for (const a of actions) {
			if (a.error) problems.push(`${filename} ${a.error}`);
		}

		const bindings = typeBindings(filename, view.relative, unchecked, pascal, raw as Record<string, unknown>, sources, types.componentTypes, componentAnswers);
		for (const b of bindings) {
			if (b.error) problems.push(b.error);
		}

		pages.push({ slug, pascal, sources, actions, bindings });
	}

	fs.mkdirSync(path.dirname(outFile), { recursive: true });
	writeIfChanged(outFile, generatePageTypesFile(pages, sourceLabel));
	return { file: outFile, problems, unchecked };
}

// ─── Vite plugin ─────────────────────────────────────────────────────────────

export interface PageTypesGeneratorOptions extends TypedEntryTypes, PageTypesLocation {
	appRoot?: string;
	/**
	 * An app with neither `pages` nor a `src/dsl/pages` folder fails the build ("no views to check"). Set `true` for an app that legitimately has none:
	 * the build then only warns once and writes nothing.
	 */
	allowNoPages?: boolean;
}

export function pageTypesGenerator(options: PageTypesGeneratorOptions = {}): Plugin {
	let appRoot = '';
	const build = () =>
		buildPageTypesFile(appRoot, {
			sourceTypes: options.sourceTypes,
			actionTypes: options.actionTypes,
			componentTypes: options.componentTypes,
			pages: options.pages,
			outFile: options.outFile,
		});
	const isNoViews = (problems: string[]) => options.pages === undefined && problems.length === 1 && problems[0]!.startsWith('no views to check');
	const printUnchecked = (unchecked: string[]) => {
		for (const line of unchecked) console.warn(line);
	};
	const isView = (file: string): boolean => {
		if (!file.endsWith('.yaml')) return false;
		if (options.pages !== undefined) {
			const normalise = (p: string) => (process.platform === 'win32' ? toPosixPath(path.resolve(p)).toLowerCase() : toPosixPath(path.resolve(p)));
			return options.pages.some((p) => normalise(p) === normalise(file));
		}
		return isPathInside(path.join(appRoot, 'src', 'dsl', 'pages'), file);
	};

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

		// The build fails on a problem: the generated file already carries the @ts-expect-error markers, but a build must not pass without a word.
		async buildStart() {
			const { problems, unchecked } = await build();
			printUnchecked(unchecked);
			if (problems.length === 0) return;
			if (options.allowNoPages === true && isNoViews(problems)) {
				console.warn(`[pageTypesGenerator] ${problems[0]} (allowNoPages is set, nothing is checked).`);
				return;
			}
			const hint = isNoViews(problems) ? '\nIf this app has no views, set `allowNoPages: true` on pageTypesGenerator.' : '';
			throw new Error(`[pageTypesGenerator] Type errors found:\n${problems.map((p) => `  ${p}`).join('\n')}${hint}`);
		},

		// Dev: a typo in a view must not kill the dev server, the problems are printed and the next save checks again.
		async handleHotUpdate({ file }) {
			if (!isView(file)) return;
			const { problems, unchecked } = await build();
			printUnchecked(unchecked);
			if (problems.length > 0) {
				console.error(`[pageTypesGenerator] Type errors found:\n${problems.map((p) => `  ${p}`).join('\n')}`);
			}
		},
	};
}
