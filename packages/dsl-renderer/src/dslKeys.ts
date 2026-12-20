// React-free DSL key constants, shared by the runtime renderer and the Node-only build tooling
// (src/build/unknownKeys.ts, src/build/dslCompiler.ts) so a CLI can import them without React.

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

export interface QueryProblem {
	code: 'unknown-query-key' | 'query-not-get' | 'query-without-url';
	severity: 'error';
	message: string;
}

/** What is wrong with one `$queries.<name>` entry as written. Shared by the compiler and the runner, so CI and the console say the same thing. */
export function queryProblems(name: string, raw: unknown): QueryProblem[] {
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
	code: 'unknown-source-key' | 'unresolved-source-placeholder';
	severity: 'error' | 'warning';
	message: string;
}

/** What is wrong with one `$sources.<name>` entry as written (before any normalisation). Shared by the compiler and the runner, so a page says the same thing in CI and in the console. */
export function sourceProblems(name: string, raw: unknown): SourceProblem[] {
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
