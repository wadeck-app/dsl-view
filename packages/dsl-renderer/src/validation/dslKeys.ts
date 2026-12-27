// React-free DSL key constants, shared by the runtime renderer and the Node-only build tooling
// (src/build/unknownKeys.ts, src/build/dslCompiler.ts) so a CLI can import them without React.

import { ENGINE_ACTION_KEYS, isTypedAction } from '../hostTypes/actionTypes.js';
import type { ActionTypeDescriptor } from '../hostTypes/actionTypes.js';
import { ENGINE_SOURCE_KEYS, isTypedSource } from '../hostTypes/sourceTypes.js';
import type { SourceTypeDescriptor } from '../hostTypes/sourceTypes.js';

// Directives the renderer understands on any node. Anything else starting with `$` is an authoring mistake.
export const KNOWN_DSL_KEYS = new Set(['$if', '$context', '$route', '$extends', '$type', '$id']);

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

// Keys an UNTYPED `$actions.<name>` entry (an object without `$type` and without `url`: page state such as a dialog open/close) may carry.
// Anything else is an authoring mistake (a typo such as `sucessMessage` would otherwise silently fall back to the default message).
export const KNOWN_ACTION_KEYS = ['resultKey', 'requestKey', 'reloadSources', 'confirm', 'successMessage', 'errorPrefix', 'notify', 'notifyFailure', 'concurrent', 'clear'] as const;

export interface ActionProblem {
	code: 'unknown-action-key' | 'unknown-query-key' | 'untyped-action-url' | 'untyped-query' | 'unknown-action-type' | 'action-types-unchecked' | 'action-type-problem' | 'query-type-not-read';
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

/** A `$queries` entry without `$type`: the untyped url form was removed. Shared by the compiler and the runner. */
export function untypedQueryProblem(name: string, raw: unknown): ActionProblem {
	const url = typeof raw === 'string' ? raw : raw !== null && typeof raw === 'object' && typeof (raw as { url?: unknown }).url === 'string' ? (raw as { url: string }).url : undefined;
	return {
		code: 'untyped-query',
		severity: 'error',
		message: `[$queries.${name}] untyped query${url === undefined ? '' : ` (url "${url}")`}: the untyped url form was removed. Write \`$type: get\` (or the read type your host registers) on the entry.`,
	};
}

/** An untyped `$actions` entry that carries a url (string form, or an object with `url`): the untyped http path was removed. `undefined` when the entry has none (page state, still valid). */
export function untypedActionUrlProblem(name: string, raw: unknown): ActionProblem | undefined {
	const url = typeof raw === 'string' ? raw : raw !== null && typeof raw === 'object' && 'url' in raw ? (raw as { url: unknown }).url : undefined;
	if (url === undefined) {
		return undefined;
	}
	return {
		code: 'untyped-action-url',
		severity: 'error',
		message: `[$actions.${name}] untyped action with a url (${JSON.stringify(url)}): the untyped http path was removed. Write \`$type: http\` (or the action type your host registers) on the entry. Only an action without a url (\`resultKey\`, \`clear\`: page state) stays untyped.`,
	};
}

export interface QueryProblem {
	code: ActionProblem['code'];
	severity: 'error' | 'warning';
	message: string;
}

/** What is wrong with one `$queries.<name>` entry as written. Shared by the compiler and the runner, so CI and the console say the same thing. */
export function queryProblems(name: string, raw: unknown, types?: Readonly<Record<string, ActionTypeDescriptor>>, actionNames: readonly string[] = []): QueryProblem[] {
	if (isTypedAction(raw)) {
		return typedActionProblems('$queries', name, raw, types, actionNames);
	}
	return [untypedQueryProblem(name, raw)];
}

export interface BrainProblem {
	code: 'brains-removed';
	severity: 'error';
	message: string;
}

/**
 * `$brains` was removed: a page that still declares the key is an error (static, and at run time), never a silent no-op.
 * Shared by the compiler and the runner, so CI and the console say the same thing.
 */
export function brainsRemovedProblem(): BrainProblem {
	return {
		code: 'brains-removed',
		severity: 'error',
		message:
			'[$brains] `$brains` was removed. Delete the key and use: `bind:` on a component tagged @registryBind for state a component writes (`$vars`), ' +
			'an `$actions` entry (`$type: http`, with `reloadSources` to refetch) for a request, `$type: navigate` to go to another page, and a `$sources` entry whose `params` read `$vars` for data that follows a variable.',
	};
}

export interface SourceProblem {
	code: 'untyped-source' | 'unknown-source-key' | 'unknown-source-type' | 'source-types-unchecked' | 'source-type-problem';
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
	code: 'source-dependency-unknown' | 'source-dependency-cycle';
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

/** A `$sources` entry without `$type`: the untyped url form was removed. Shared by the compiler and the runner (which reports it in production too, hence kept apart from the typed checks). */
export function untypedSourceProblem(name: string, raw: unknown): SourceProblem {
	const url = typeof raw === 'string' ? raw : raw !== null && typeof raw === 'object' && typeof (raw as { url?: unknown }).url === 'string' ? (raw as { url: string }).url : undefined;
	return {
		code: 'untyped-source',
		severity: 'error',
		message: `[$sources.${name}] untyped source${url === undefined ? '' : ` (url "${url}")`}: the untyped url form was removed. Write \`$type: http\` (or the source type your host registers) on the entry.`,
	};
}

/**
 * What is wrong with one `$sources.<name>` entry as written (before any normalisation). Shared by the compiler and the runner, so a page says the same thing in CI and in the console.
 * `types` are the host's source types; without them a `$type` entry is reported as unchecked, never silently accepted.
 */
export function sourceProblems(name: string, raw: unknown, types?: Readonly<Record<string, SourceTypeDescriptor>>): SourceProblem[] {
	if (isTypedSource(raw)) {
		return typedSourceProblems(name, raw, types);
	}
	return [untypedSourceProblem(name, raw)];
}
