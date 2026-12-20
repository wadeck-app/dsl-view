import { isTypedAction } from '../actionTypes.js';
import { getErrorMessage } from '../errors.js';
import type { Notify } from '../notifier.js';

export interface ActionSpec {
	url?: string;
	resultKey?: string;
	/**
	 * true (with `resultKey`, no `url`) = the action removes what is stored under `resultKey` instead of storing something.
	 * It is how a node shown while `$resultKey` is truthy (a DialogForm's `visible`, a Dialog or Drawer `open`) is closed:
	 * `closeX: { resultKey: dlgX, clear: true }`, wired as `onClose: $closeX`.
	 */
	clear?: boolean;
	/** true = reload all sources; string[] = reload only the named sources (also invalidates their cache entries) */
	reloadSources?: boolean | string[];
	/**
	 * Name under which the body this action SENT is stored (readable as `$<requestKey>`), only after a successful answer and
	 * cleared (undefined) after a failure. With `resultKey` it lets a page express "the data I hold is still the data the
	 * server accepted": `disabled: $vars.payload != $validated.payload`.
	 */
	requestKey?: string;
	/** If set, asks this question before executing the action: through the host's ConfirmProvider (a styled dialog), else window.confirm. */
	confirm?: string;
	/** Shown on success when the server response carries no `message` string. Default: "Done". */
	successMessage?: string;
	/** Prepended to the failure message: `errorPrefix: "Could not replay"` -> "Could not replay: <server message>". */
	errorPrefix?: string;
	/** false = no SUCCESS feedback for this action (e.g. a silent background reload). A failure is always reported to the user, with `errorPrefix` applied. */
	notify?: boolean;
	/** false = the CALLER shows the failure (the handler's promise rejects with the server message): the page adds no error notification, so a dialog that writes the text itself is not doubled by a toast. Default true. */
	notifyFailure?: boolean;
	/** true = several calls of this named handler may run at the same time (a read driven by typing or paging); default false: a call made while another runs is ignored, which protects a write from a double submit. */
	concurrent?: boolean;
	/**
	 * true = the `{key}` placeholders of `url` are percent-encoded and an empty/missing one fails before any request
	 * (named error, routed to the notifier), like row actions. Default false: values are substituted as given, because
	 * existing pages pass already-encoded values (substituting them again would double-encode) and may rely on an empty one.
	 */
	strictParams?: boolean;
	/** true = a form field the URL consumed through a `{key}` placeholder is not repeated in the request body (a route that refuses unknown fields then accepts the call); a body left empty is not sent. Default false: the whole form data is the body. */
	omitUrlParamsFromBody?: boolean;
	/** Set by the engine on a `$queries` entry, never written in YAML: its caller receives the rejection (useQuery) and decides what it means (a 404 can be a normal "not found" state), so the console logs it as a warning. */
	isQuery?: boolean;
}

export type RawActionSpec = string | ActionSpec;

/** What a request hook reads of an action: the keys the runner knows, plus any key the host declared in `hostActionKeys` (typed unknown: validate before use). */
export type HostActionSpec = Readonly<ActionSpec & Record<string, unknown>>;

/** What a request hook is told about the call a named handler is about to make. */
export interface ActionRequestContext {
	/** The action's name in `$actions`. */
	name: string;
	/** `spec.url` unchanged: method prefix and `{key}` placeholders included. */
	urlTemplate: string;
	/** The route params the runner currently has. */
	routeParams: Readonly<Record<string, string>>;
	/** The URL search params the runner currently has, when there are some. */
	searchParams: URLSearchParams | undefined;
	/** The plain payload of the call (the form data); undefined when empty. */
	body: Record<string, unknown> | undefined;
}

/**
 * Host hook that shapes the request of a named handler (a form or button action with a `url`). It runs after the confirm and the auth
 * headers, right before the fetcher. Its result is sent as is: the runner then skips its own placeholder substitution, `strictParams`
 * and `omitUrlParamsFromBody`. A throw fails the action like a fetcher failure (logged, notified, the handler rejects).
 */
export type ActionRequestHook = (spec: HostActionSpec, context: ActionRequestContext) => { url: string; body: Record<string, unknown> | undefined };

/** Object form for a $sources entry: `{ url: "GET /api/foo", poll: "10s", params: { id: "$ctx.x" } }` */
export interface SourceSpec {
	url: string;
	poll?: string;
	pollWhen?: string; // "$urlParam.live" - only poll when this resolves to truthy
	/** Deprecated, no effect: every source now reloads on its own poll only (and the sources reading its data). Accepted so a view written for 610-614 still checks; remove it. */
	pollAlone?: boolean;
	params?: Record<string, string>;
	/** Cache TTL for this source. "30s", "5m", etc. `false` or omitted = no caching. */
	cache?: string | false;
}

export type RawSourceSpec = string | SourceSpec;

export type Fetcher = (
	url: string,
	params?: Record<string, string>,
	body?: unknown,
	headers?: Record<string, string>
) => Promise<unknown>;

export interface PageSpec {
	$route?: string;
	$sources?: Record<string, RawSourceSpec>;
	$actions?: Record<string, RawActionSpec>;
	/** Named reads: a GET url (string, or `{ url }`), called from a component through `ctx.<name>` like an action but with the read defaults. */
	$queries?: Record<string, string | { url: string } | ({ $type: string } & Record<string, unknown>)>;
	$vars?: Record<string, unknown>;
	$brains?: Record<string, import('./brainsTypes.js').RawBrainSpec>;
}

/**
 * The page's `$queries` as action entries, merged with its `$actions`: a query is a handler with the read defaults (no notification of its own, calls may
 * overlap, a missing placeholder fails before the request, the url fields are not repeated in the body). A name used by both is an authoring error.
 */
export function mergeQueriesIntoActions($actions: PageSpec['$actions'], $queries: PageSpec['$queries']): PageSpec['$actions'] {
	if ($queries == null) {
		return $actions;
	}
	const merged: Record<string, RawActionSpec> = { ...($actions ?? {}) };
	for (const [name, raw] of Object.entries($queries)) {
		if ($actions != null && name in $actions) {
			throw new Error(`[GenericPageRunner] "${name}" is declared in both $actions and $queries: a handler is one or the other. Rename one (a read is a query, a write an action).`);
		}
		// Written with `$type`: the host's action type owns the request. The engine only gives it the read defaults (no feedback, calls may overlap).
		if (isTypedAction(raw)) {
			merged[name] = { ...raw, notify: false, notifyFailure: false, concurrent: true, isQuery: true } as ActionSpec;
			continue;
		}
		const url = typeof raw === 'string' ? raw : raw?.url;
		if (typeof url !== 'string') {
			throw new Error(`[GenericPageRunner] $queries.${name} has no url: write \`${name}: "GET /api/..."\`.`);
		}
		merged[name] = { url, notify: false, notifyFailure: false, concurrent: true, strictParams: true, omitUrlParamsFromBody: true, isQuery: true };
	}
	return merged;
}

export function normalizeAction(raw: RawActionSpec): ActionSpec {
	if (typeof raw === 'string') {
		return { url: raw };
	}
	return raw;
}

export function normalizeSource(raw: RawSourceSpec): SourceSpec {
	if (typeof raw === 'string') {
		return { url: raw };
	}
	return raw;
}

const DURATION_UNIT_MS = { s: 1000, m: 60_000 } as const;

/** "30s" / "5m" to milliseconds, undefined when the text is not in that format. */
function parseDurationMs(value: string): number | undefined {
	const match = /^(\d+)([sm])$/.exec(value);
	return match ? parseInt(match[1]!, 10) * DURATION_UNIT_MS[match[2] as keyof typeof DURATION_UNIT_MS] : undefined;
}

// Cache key = `sourceKey:resolvedUrl`. TTL is per-entry and set at write time.
export class SourceManager {
	private readonly cache = new Map<string, { data: unknown; fetchedAt: number; ttl: number }>();

	parseDuration(s: string): number {
		const ms = parseDurationMs(s);
		if (ms === undefined) {
			throw new Error(`Unparseable cache duration: "${s}". Expected format like "30s" or "5m".`);
		}
		return ms;
	}

	static buildKey(sourceKey: string, resolvedUrl: string): string {
		return `${sourceKey}:${resolvedUrl}`;
	}

	get(key: string): unknown {
		const entry = this.cache.get(key);
		if (!entry) {
			return null;
		}
		if (Date.now() - entry.fetchedAt >= entry.ttl) {
			this.cache.delete(key);
			return null;
		}
		return entry.data;
	}

	set(key: string, data: unknown, ttl: number): void {
		this.cache.set(key, { data, fetchedAt: Date.now(), ttl });
	}

	invalidate(key: string): void {
		this.cache.delete(key);
	}

	invalidateAll(keys: string[]): void {
		for (const key of keys) {
			this.cache.delete(key);
		}
	}

	invalidateSource(sourceKey: string): void {
		const prefix = `${sourceKey}:`;
		for (const cacheKey of this.cache.keys()) {
			if (cacheKey.startsWith(prefix)) {
				this.cache.delete(cacheKey);
			}
		}
	}
}

export function parsePollMs(poll: string): number {
	const ms = parseDurationMs(poll);
	if (ms === undefined) {
		throw new Error(`Unparseable poll interval: "${poll}". Expected format like "10s" or "1m".`);
	}
	return ms;
}

export function resolveParamValue(
	value: string,
	ctx: Record<string, unknown>,
	loadedSourceData: Record<string, unknown>,
	searchParams?: URLSearchParams,
	routeParams?: Record<string, string>
): string {
	const ctxMatch = /^\$ctx\.(.+)$/.exec(value);
	if (ctxMatch) {
		const resolved = ctx[ctxMatch[1]];
		return resolved != null ? String(resolved) : '';
	}
	// $vars.x resolves from ctx['$vars']['x']
	const varsMatch = /^\$vars\.(.+)$/.exec(value);
	if (varsMatch) {
		const vars = ctx['$vars'] as Record<string, unknown> | undefined;
		const resolved = vars?.[varsMatch[1]!];
		return resolved != null ? String(resolved) : '';
	}
	const sourceMatch = /^\$source\.([^.]+)\.(.+)$/.exec(value);
	if (sourceMatch) {
		const [, sourceName, fieldPath] = sourceMatch;
		const sourceObj = loadedSourceData[sourceName];
		if (sourceObj == null) {
			return '';
		}
		// Support dot-path traversal, including array indices, e.g. "$source.files.0.id"
		const segments = fieldPath.split('.');
		let current: unknown = sourceObj;
		for (const segment of segments) {
			if (current == null) {
				return '';
			}
			if (Array.isArray(current)) {
				current = current[parseInt(segment, 10)];
			} else {
				current = (current as Record<string, unknown>)[segment];
			}
		}
		return current != null ? String(current) : '';
	}
	const urlParamMatch = /^\$urlParam\.(.+)$/.exec(value);
	if (urlParamMatch) {
		return searchParams?.get(urlParamMatch[1]!) ?? '';
	}
	const routeParamMatch = /^\$route\.(.+)$/.exec(value);
	if (routeParamMatch) {
		return routeParams?.[routeParamMatch[1]!] ?? '';
	}
	return value;
}

export interface ActionErrorInfo {
	action: string;
	/** `row` = a per-row action (DataTable `action:` item), `batch` = a bulk action over selected rows. */
	kind: 'row' | 'batch';
}

/** Primitive row values (id, name...) first, then route params, then search params; later sources never override earlier ones. */
export function collectRowUrlParams(
	row: Record<string, unknown>,
	routeParams?: Record<string, string>,
	searchParams?: URLSearchParams
): Record<string, string> {
	const result: Record<string, string> = {};
	for (const [k, v] of Object.entries(row)) {
		if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
			result[k] = String(v);
		}
	}
	for (const [k, v] of Object.entries(routeParams ?? {})) {
		if (!(k in result)) {
			result[k] = v;
		}
	}
	if (searchParams) {
		for (const [k, v] of searchParams.entries()) {
			if (!(k in result)) {
				result[k] = v;
			}
		}
	}
	return result;
}

export interface SubstituteUrlOptions {
	/** Percent-encode each substituted value (a path segment must not smuggle `/`, `?` or `#`). */
	encode?: boolean;
	/** Called for a `{key}` with no value. Throw to fail loudly; the return value is substituted otherwise. */
	onMissing?: (key: string) => string;
}

/**
 * `{key?}` marks an optional QUERY value: `?day={day?}` loses the whole `day=...` pair when the value is absent or empty, and the `?` when no pair is left.
 * In the path it is an error (a path segment cannot be left out). A plain `{key}` stays required.
 */
function dropAbsentOptionalPairs(url: string, params: Record<string, string>): string {
	if (!/\{[^}]+\?\}/.test(url)) {
		return url;
	}
	const at = url.search(/\?(?!\})/);
	const path = at === -1 ? url : url.slice(0, at);
	const optionalInPath = /\{([^}]+)\?\}/.exec(path);
	if (optionalInPath) {
		throw new Error(`Optional placeholder {${optionalInPath[1]}?} in the path of "${url}": only a query value (\`?name={${optionalInPath[1]}?}\`) can be optional, a path segment cannot be left out.`);
	}
	const kept = (at === -1 ? '' : url.slice(at + 1))
		.split('&')
		.filter(pair => {
			const optional = /\{([^}]+)\?\}/.exec(pair);
			return optional === null || (params[optional[1]!] ?? '') !== '';
		})
		.map(pair => pair.replace(/\{([^}]+)\?\}/g, '{$1}'));
	return kept.length === 0 ? path : `${path}?${kept.join('&')}`;
}

export function substituteUrlParams(url: string, params: Record<string, string>, options?: SubstituteUrlOptions): string {
	return dropAbsentOptionalPairs(url, params).replace(/\{([^}]+)\}/g, (_, key: string) => {
		const value = params[key];
		if (value === undefined || value === '') {
			if (options?.onMissing) {
				return options.onMissing(key);
			}
			return value ?? '';
		}
		return options?.encode ? encodeURIComponent(value) : value;
	});
}

export async function resolveAuthHeaders(
	getToken?: () => Promise<string | null>
): Promise<Record<string, string> | undefined> {
	if (!getToken) {
		return undefined;
	}
	const token = await getToken();
	if (!token) {
		return undefined;
	}
	return { Authorization: `Bearer ${token}` };
}

/** `key` and every source that reads its data (`$source.<key>.` in a param), transitively: what has to reload when `key` does. An undeclared reference is ignored here (topoSortSources reports it). */
export function sourceReloadSet(specs: Record<string, SourceSpec>, key: string): Set<string> {
	const reloaded = new Set<string>([key]);
	let grew = true;
	while (grew) {
		grew = false;
		for (const [name, spec] of Object.entries(specs)) {
			if (reloaded.has(name)) {
				continue;
			}
			const reads = Object.values(spec.params ?? {}).some(value => {
				const match = /^\$source\.([^.]+)\./.exec(value);
				return match !== null && reloaded.has(match[1]!);
			});
			if (reads) {
				reloaded.add(name);
				grew = true;
			}
		}
	}
	return reloaded;
}

// Sources with $source.x.y params must load after x; loading out of order yields empty params.
export function topoSortSources(specs: Record<string, SourceSpec>): string[] {
	// Build adjacency: key -> set of keys it depends on
	const deps: Record<string, Set<string>> = {};
	for (const [key, spec] of Object.entries(specs)) {
		deps[key] = new Set<string>();
		for (const paramValue of Object.values(spec.params ?? {})) {
			const match = /^\$source\.([^.]+)\./.exec(paramValue);
			if (match) {
				// A typo in the source name would otherwise surface as "deps[key] is not iterable" from the walk below.
				if (!Object.prototype.hasOwnProperty.call(specs, match[1])) {
					throw new Error(`$sources.${key} reads $source.${match[1]}, which is not declared in $sources. Declared sources: ${Object.keys(specs).join(', ')}`);
				}
				deps[key].add(match[1]);
			}
		}
	}

	const sorted: string[] = [];
	const visiting = new Set<string>();
	const visited = new Set<string>();

	function visit(key: string, chain: string[]) {
		if (visited.has(key)) {
			return;
		}
		if (visiting.has(key)) {
			throw new Error(`Circular $sources dependency: ${[...chain, key].join(' -> ')}`);
		}
		visiting.add(key);
		for (const dep of deps[key]) {
			visit(dep, [...chain, key]);
		}
		visiting.delete(key);
		visited.add(key);
		sorted.push(key);
	}

	for (const key of Object.keys(specs)) {
		visit(key, []);
	}

	return sorted;
}

/**
 * Group sorted source keys into topological levels so that independent sources
 * can be fetched in parallel.
 *
 * Level 0 = no deps; Level 1 = depends only on level-0 sources; etc.
 * Circular dependencies are already caught by topoSortSources, so the
 * `level.length === 0` guard is a safety net only.
 */
export function topoLevels(keys: string[], deps: Record<string, string[]>): string[][] {
	const levels: string[][] = [];
	const placed = new Set<string>();
	let remaining = [...keys];
	while (remaining.length > 0) {
		const level = remaining.filter(sourceKey => (deps[sourceKey] ?? []).every(d => placed.has(d)));
		// Circular dependency - already caught by topoSort, but guard anyway
		if (level.length === 0) {
			break;
		}
		levels.push(level);
		level.forEach(sourceKey => placed.add(sourceKey));
		remaining = remaining.filter(sourceKey => !placed.has(sourceKey));
	}
	return levels;
}

/**
 * The data a named action receives from its caller: a plain object (form data, a selected row). A button wired
 * as `onClick: $ctx.<action>` hands over the React click event instead; an Event, a DOM node, an array or a
 * primitive is not data, and sending it would serialise a cycle or fill URL placeholders from `event.type`.
 */
export function plainActionPayload(value: unknown): Record<string, unknown> | undefined {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) {
		return undefined;
	}
	const prototype = Object.getPrototypeOf(value) as unknown;
	return prototype === Object.prototype || prototype === null ? (value as Record<string, unknown>) : undefined;
}

/** Success feedback for a request that went out. The server may override the message with a `message` string in its JSON response. */
export function notifySuccess(notify: Notify, actionName: string, spec: ActionSpec, result: unknown): void {
	if (spec.notify === false) {
		return;
	}
	const serverMessage = typeof result === 'object' && result !== null ? (result as { message?: unknown }).message : undefined;
	notify({
		kind: 'success',
		message: typeof serverMessage === 'string' && serverMessage !== '' ? serverMessage : (spec.successMessage ?? 'Done'),
		action: actionName,
	});
}

/** The numeric HTTP status the fetcher's thrown Error carries, if any. */
export function errorStatus(error: unknown): number | undefined {
	const status = typeof error === 'object' && error !== null ? (error as { status?: unknown }).status : undefined;
	return typeof status === 'number' ? status : undefined;
}

/** A `$sources` load failed: the page keeps whatever it had (nothing on first load), so say so instead of letting a table read as empty. */
export function notifyLoadFailure(notify: Notify, error: unknown): void {
	notify({
		kind: 'error',
		message: `Could not load the data: ${getErrorMessage(error)}`,
		status: errorStatus(error),
		// The page reads the failure in $ctx.$sourceErrors and the console names it: the notification need not wait for a click.
		transient: true,
	});
}

/** Failure feedback. `spec` is undefined when the failure happened before the spec could be read (unknown action name). A failure is ALWAYS reported: `notify: false` only silences the success message. */
export function notifyFailure(notify: Notify, actionName: string, spec: ActionSpec | undefined, error: unknown): void {
	if (spec?.notifyFailure === false) {
		return;
	}
	const message = getErrorMessage(error);
	notify({
		kind: 'error',
		message: spec?.errorPrefix ? `${spec.errorPrefix}: ${message}` : message,
		status: errorStatus(error),
		action: actionName,
	});
}
