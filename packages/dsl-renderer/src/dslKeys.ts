// React-free DSL key constants, shared by the runtime renderer and the Node-only build tooling
// (src/build/unknownKeys.ts, src/build/dslCompiler.ts) so a CLI can import them without React.

import { ENGINE_ACTION_KEYS, isTypedAction } from './actionTypes.js';
import type { ActionTypeDescriptor } from './actionTypes.js';
import { ENGINE_SOURCE_KEYS, isTypedSource } from './sourceTypes.js';
import type { SourceTypeDescriptor } from './sourceTypes.js';

// Directives the renderer understands on any node. Anything else starting with `$` is an authoring mistake.
export const KNOWN_DSL_KEYS = new Set(['$if', '$source', '$context', '$route', '$extends', '$type', '$id', '$outputs']);

// Built-in directive, not a registry component: it needs resolveExpressionValue + renderChildren
// in the same scope to splice a $sources-backed array of DSL nodes into the tree.
export const EXTENSION_SLOT_TYPE = 'ExtensionSlot';

/**
 * A prop that holds a MAP of named entries, each entry being an object that carries one nested DSL node
 * (e.g. AbTest's `variants: { pill: { label, hint, view: <node> } }`). Lets the build-time walker recurse into
 * `variants.*.view` and reject unknown keys inside each entry, which `allowedChildren` (arrays of nodes) cannot express.
 */
export interface MapSlotSpec {
	/** Keys an entry may carry (the nested node's key included). */
	keys: string[];
	/** Key of the entry that holds the nested DSL node. */
	nodeKey: string;
}

/**
 * The shape of a prop that is an ARRAY OF PLAIN OBJECTS authored in YAML (e.g. DataTable `columns`). The walker rejects
 * unknown keys in every item, so a key the component silently drops (`widht`, an option it never implemented) is an
 * error instead of a no-op.
 */
export interface ItemKeysSpec {
	/** Keys an item may carry. */
	keys: string[];
	/** Item variants chosen by the item's `type` value (e.g. `actions`): their own key list replaces `keys`. */
	byType?: Record<string, ItemKeysSpec>;
	/** Keys of an item that are themselves arrays of plain objects (e.g. an actions column's `items`). */
	arrays?: Record<string, ItemKeysSpec>;
}

// Page-level `$nav<Name>` keys (e.g. $navLabel) are consumed by routesGenerator, never by the render tree.
export function omitNavKeys(node: Record<string, unknown>): Record<string, unknown> {
	return Object.fromEntries(Object.entries(node).filter(([key]) => !key.startsWith('$nav')));
}

// Keys an object-form `$actions.<name>` entry may carry. Anything else is an authoring mistake (a typo
// such as `sucessMessage` would otherwise silently fall back to the default message).
export const KNOWN_ACTION_KEYS = ['url', 'resultKey', 'requestKey', 'reloadSources', 'confirm', 'successMessage', 'errorPrefix', 'notify', 'notifyFailure', 'concurrent', 'strictParams', 'omitUrlParamsFromBody', 'clear'] as const;

// Keys an object-form `$sources.<name>` entry may carry. `dependsOn` or `refetchOn` are not among them: a source refetches
// only when a `params` value reads `$urlParam.<k>` / `$route.<k>` and that URL value changes.
export const KNOWN_SOURCE_KEYS = ['url', 'poll', 'pollWhen', 'pollAlone', 'params', 'cache'] as const;

// A `$queries.<name>` entry is a read: a GET url and nothing else. Every behaviour of a write (confirm, messages, reload, notification) is absent on purpose; the runner
// gives a query the safe read defaults (no notification, calls may overlap, a missing placeholder fails before the request, the body never repeats the url fields).
export const KNOWN_QUERY_KEYS = ['url'] as const;

export interface ActionProblem {
	code: 'unknown-action-key' | 'unknown-query-key' | 'unknown-action-type' | 'action-types-unchecked' | 'action-type-problem' | 'query-type-not-read';
	severity: 'error' | 'warning';
	message: string;
}

/**
 * Problems of a `$actions` / `$queries` entry written with `$type`: the type must exist, a query needs a read type, its keys must be
 * the lifecycle keys (actions only) or its own, and the type has the last word on the rest.
 */
export function typedActionProblems(
	section: '$actions' | '$queries',
	name: string,
	spec: Record<string, unknown>,
	types: Readonly<Record<string, ActionTypeDescriptor>> | undefined,
	actionNames: readonly string[]
): ActionProblem[] {
	const where = `[${section}.${name}]`;
	const type = spec['$type'];
	if (typeof type !== 'string' || type === '') {
		return [{ code: 'unknown-action-type', severity: 'error', message: `${where} "$type" must name an action type of the host (a non-empty string), got ${JSON.stringify(type) ?? 'nothing'}.` }];
	}
	if (types === undefined) {
		return [
			{
				code: 'action-types-unchecked',
				severity: 'warning',
				message: `${where} $type "${type}" could not be checked: no action types were given to the compiler, so its keys are not validated. Pass \`actionTypes\` (the same object as the \`actionTypes\` prop of GenericPageRunner).`,
			},
		];
	}
	const descriptor = types[type];
	if (descriptor === undefined) {
		const known = Object.keys(types);
		return [{ code: 'unknown-action-type', severity: 'error', message: `${where} unknown action type "${type}". Types of this host: ${known.length > 0 ? known.join(', ') : '(none registered)'}.` }];
	}
	if (section === '$queries' && descriptor.access !== 'read') {
		const readers = Object.keys(types).filter(key => types[key]!.access === 'read');
		return [
			{
				code: 'query-type-not-read',
				severity: 'error',
				message: `${where} type "${type}" writes: a query only reads. Use a read type (${readers.length > 0 ? readers.join(', ') : 'none registered'}) or move it to $actions.`,
			},
		];
	}
	const allowed = section === '$actions' ? [...ENGINE_ACTION_KEYS, ...descriptor.specKeys] : ['$type', ...descriptor.specKeys];
	const problems: ActionProblem[] = [];
	for (const key of Object.keys(spec)) {
		if (!allowed.includes(key)) {
			problems.push({
				code: section === '$actions' ? 'unknown-action-key' : 'unknown-query-key',
				severity: 'error',
				message: `${where} unknown key "${key}" for ${section === '$actions' ? 'action' : 'query'} type "${type}" - it has no effect. Keys: ${allowed.join(', ')}`,
			});
		}
	}
	if (problems.length > 0) {
		return problems;
	}
	for (const problem of descriptor.validate(name, spec, actionNames)) {
		problems.push({ code: 'action-type-problem', severity: problem.severity ?? 'error', message: `${where} ${problem.message}` });
	}
	return problems;
}

export interface QueryProblem {
	code: 'unknown-query-key' | 'query-not-get' | 'query-without-url' | ActionProblem['code'];
	severity: 'error' | 'warning';
	message: string;
}

/** What is wrong with one `$queries.<name>` entry as written. Shared by the compiler and the runner, so CI and the console say the same thing. */
export function queryProblems(name: string, raw: unknown, types?: Readonly<Record<string, ActionTypeDescriptor>>, actionNames: readonly string[] = []): QueryProblem[] {
	if (isTypedAction(raw)) {
		return typedActionProblems('$queries', name, raw, types, actionNames);
	}
	const problems: QueryProblem[] = [];
	const spec = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined;
	const url = typeof raw === 'string' ? raw : typeof spec?.['url'] === 'string' ? spec['url'] : undefined;
	if (spec !== undefined) {
		for (const key of Object.keys(spec)) {
			if (!(KNOWN_QUERY_KEYS as readonly string[]).includes(key)) {
				problems.push({
					code: 'unknown-query-key',
					severity: 'error',
					message: `[$queries.${name}] "${key}" is not a query key: a query is a read, only \`url\` applies. A write, a confirmation, a message or a reload belongs in \`$actions\`.`,
				});
			}
		}
	}
	if (url === undefined) {
		problems.push({ code: 'query-without-url', severity: 'error', message: `[$queries.${name}] has no url: write \`${name}: "GET /api/..."\` or \`${name}: { url: "GET /api/..." }\`.` });
	} else if (!/^GET\s/.test(url)) {
		problems.push({ code: 'query-not-get', severity: 'error', message: `[$queries.${name}] url "${url}" is not a GET: a query only reads. A write belongs in \`$actions\`.` });
	}
	return problems;
}

export interface BrainProblem {
	code: 'deprecated-brain';
	severity: 'warning';
	message: string;
}

/**
 * `$brains` is deprecated (decision 2026-12-20): requests move to the types of source and action the consumer registers,
 * so a brain that builds a request has no typed home. Nothing is removed yet; the warning keeps new pages off it.
 * Shared by the compiler and the runner, so CI and the console say the same thing.
 */
export function brainProblems(name: string, raw: unknown): BrainProblem[] {
	const spec = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined;
	const ref = typeof spec?.['$brain'] === 'string' ? spec['$brain'] : spec !== undefined && '$chain' in spec ? '$chain' : undefined;
	const replacement =
		ref !== undefined && /^\$brains\.\$http\.get$/.test(ref)
			? 'a read is a `$queries` (called from a component) or a `$sources` entry'
			: ref !== undefined && /^\$brains\.\$http\./.test(ref)
				? 'a write is a `$actions` entry'
				: ref === '$chain'
					? 'no replacement is planned for `$chain` (no page uses it): split it into `$actions`'
					: 'navigation, `setVar` and event reactions have no replacement yet and stay supported until one exists';
	return [
		{
			code: 'deprecated-brain',
			severity: 'warning',
			message: `[$brains.${name}] \`$brains\` is deprecated, do not write new ones: ${replacement}. Existing brains keep working; the removal date is announced before it happens.`,
		},
	];
}

export interface SourceProblem {
	code: 'unknown-source-key' | 'unresolved-source-placeholder' | 'unknown-source-type' | 'source-types-unchecked' | 'source-type-problem';
	severity: 'error' | 'warning';
	message: string;
}

/** Problems of an entry written with `$type`: the type must exist, its keys must be its own, and the type has the last word on the rest. */
function typedSourceProblems(name: string, spec: Record<string, unknown>, types: Readonly<Record<string, SourceTypeDescriptor>> | undefined): SourceProblem[] {
	const type = spec['$type'];
	if (typeof type !== 'string' || type === '') {
		return [{ code: 'unknown-source-type', severity: 'error', message: `[$sources.${name}] "$type" must name a source type of the host (a non-empty string), got ${JSON.stringify(type) ?? 'nothing'}.` }];
	}
	if (types === undefined) {
		return [
			{
				code: 'source-types-unchecked',
				severity: 'warning',
				message: `[$sources.${name}] $type "${type}" could not be checked: no source types were given to the compiler, so its keys are not validated. Pass \`sourceTypes\` (the same object as the \`sourceTypes\` prop of GenericPageRunner).`,
			},
		];
	}
	const descriptor = types[type];
	if (descriptor === undefined) {
		const known = Object.keys(types);
		return [
			{
				code: 'unknown-source-type',
				severity: 'error',
				message: `[$sources.${name}] unknown source type "${type}". Types of this host: ${known.length > 0 ? known.join(', ') : '(none registered)'}.`,
			},
		];
	}
	const allowed = [...ENGINE_SOURCE_KEYS, ...descriptor.specKeys];
	const problems: SourceProblem[] = [];
	for (const key of Object.keys(spec)) {
		if (!allowed.includes(key)) {
			problems.push({
				code: 'unknown-source-key',
				severity: 'error',
				message: `[$sources.${name}] unknown key "${key}" for source type "${type}" - it has no effect. Keys: ${allowed.join(', ')}`,
			});
		}
	}
	if (problems.length > 0) {
		return problems;
	}
	for (const problem of descriptor.validate(name, spec)) {
		problems.push({ code: 'source-type-problem', severity: problem.severity ?? 'error', message: `[$sources.${name}] ${problem.message}` });
	}
	return problems;
}

export interface PageSourceProblem {
	code: 'typed-source-dependency' | 'source-dependency-unknown' | 'source-dependency-cycle';
	severity: 'error';
	message: string;
}

/** Names an entry reads through `params: { x: $source.<name>.<path> }`. */
function sourceDependencies(raw: unknown): string[] {
	const params = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>)['params'] : undefined;
	const names = new Set<string>();
	if (params !== null && typeof params === 'object') {
		for (const value of Object.values(params)) {
			const match = typeof value === 'string' ? /^\$source\.([^.]+)\./.exec(value) : null;
			if (match) {
				names.add(match[1]!);
			}
		}
	}
	return [...names];
}

/**
 * What is wrong between the entries of a page that has at least one `$type` entry: a dependency nothing can answer would leave `$initialLoading` up
 * for ever, so it is named. A page without typed entries is not judged here (its checks are unchanged).
 */
export function pageSourceProblems($sources: unknown): PageSourceProblem[] {
	if ($sources === null || typeof $sources !== 'object') {
		return [];
	}
	const entries = Object.entries($sources as Record<string, unknown>);
	if (!entries.some(([, raw]) => isTypedSource(raw))) {
		return [];
	}
	const raws = new Map(entries);
	const problems: PageSourceProblem[] = [];
	for (const [name, raw] of entries) {
		for (const dependency of sourceDependencies(raw)) {
			if (!raws.has(dependency)) {
				if (isTypedSource(raw)) {
					problems.push({ code: 'source-dependency-unknown', severity: 'error', message: `[$sources.${name}] \`params\` reads $source.${dependency}, which is not a source of this page: it would never start. Sources: ${[...raws.keys()].join(', ')}.` });
				}
			} else if (!isTypedSource(raw) && isTypedSource(raws.get(dependency))) {
				problems.push({ code: 'typed-source-dependency', severity: 'error', message: `[$sources.${name}] reads $source.${dependency}, a source written with $type: only a $type entry can read one. Give ${name} a $type too.` });
			}
		}
	}
	const reported = new Set<string>();
	for (const [name, raw] of entries) {
		if (!isTypedSource(raw)) {
			continue;
		}
		const walk = (current: string, path: string[]): string[] | undefined => {
			for (const next of sourceDependencies(raws.get(current))) {
				if (next === name) {
					return [...path, next];
				}
				if (raws.has(next) && !path.includes(next)) {
					const found = walk(next, [...path, next]);
					if (found) {
						return found;
					}
				}
			}
			return undefined;
		};
		const cycle = walk(name, [name]);
		const signature = cycle === undefined ? '' : [...new Set(cycle)].sort().join('|');
		if (cycle !== undefined && !reported.has(signature)) {
			reported.add(signature);
			problems.push({ code: 'source-dependency-cycle', severity: 'error', message: `[$sources.${name}] sources read each other (${cycle.join(' -> ')}): none of them would start.` });
		}
	}
	return problems;
}

/**
 * What is wrong with one `$sources.<name>` entry as written (before any normalisation). Shared by the compiler and the runner, so a page says the same thing in CI and in the console.
 * `types` are the host's source types; without them a `$type` entry is reported as unchecked, never silently accepted.
 */
export function sourceProblems(name: string, raw: unknown, types?: Readonly<Record<string, SourceTypeDescriptor>>): SourceProblem[] {
	if (isTypedSource(raw)) {
		return typedSourceProblems(name, raw, types);
	}
	const problems: SourceProblem[] = [];
	const spec = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined;
	const url = typeof raw === 'string' ? raw : typeof spec?.['url'] === 'string' ? spec['url'] : undefined;
	if (spec !== undefined) {
		for (const key of Object.keys(spec)) {
			if ((KNOWN_SOURCE_KEYS as readonly string[]).includes(key)) {
				continue;
			}
			problems.push({
				code: 'unknown-source-key',
				severity: 'error',
				message:
					`[$sources.${name}] unknown source key "${key}" - it has no effect, and a source never refetches because of it. ` +
					'To refetch when a value changes, read it as `params: { name: $urlParam.name }` (or `$route.name`) and write that URL param from the control (`urlParam` on CompactSelect). ' +
					`Known keys: ${KNOWN_SOURCE_KEYS.join(', ')}`,
			});
		}
	}
	if (url !== undefined) {
		const params = spec?.['params'] !== null && typeof spec?.['params'] === 'object' ? (spec['params'] as Record<string, unknown>) : {};
		for (const match of url.matchAll(/\{([^}]+)\}/g)) {
			const placeholder = match[1]!;
			if (placeholder in params) {
				continue;
			}
			problems.push({
				code: 'unresolved-source-placeholder',
				severity: 'warning',
				message: `[$sources.${name}] the url has {${placeholder}} but \`params\` has no "${placeholder}": the request goes out with the literal braces. Add \`params: { ${placeholder}: $urlParam.${placeholder} }\` (or $route.${placeholder}, $vars.${placeholder}).`,
			});
		}
	}
	return problems;
}
