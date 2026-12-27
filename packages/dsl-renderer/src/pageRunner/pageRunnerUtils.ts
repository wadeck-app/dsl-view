import { isTypedAction } from '../hostTypes/actionTypes.js';
import { getErrorMessage } from '../errors.js';
import type { Notify } from '../feedback/notifier.js';

export interface ActionSpec {
	/** Only meaningful on a typed entry (the host's type reads it). An UNTYPED entry with a `url` is rejected: write `$type: http` (or the host's type). */
	url?: string;
	resultKey?: string;
	/**
	 * true (with `resultKey`, no `url`) = the action removes what is stored under `resultKey` instead of storing something.
	 * It is how a node shown while `$resultKey` is truthy (a DialogForm's `visible`, a Dialog or Drawer `open`) is closed:
	 * `closeX: { resultKey: dlgX, clear: true }`, wired as `onClose: $closeX`.
	 */
	clear?: boolean;
	/** true = reload all sources; string[] = reload only the named sources */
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
	/** Set by the engine on a `$queries` entry, never written in YAML: its caller receives the rejection (useQuery) and decides what it means (a 404 can be a normal "not found" state), so the console logs it as a warning. */
	isQuery?: boolean;
}

export type RawActionSpec = string | ActionSpec;

export interface PageSpec {
	$route?: string;
	$sources?: Record<string, unknown>;
	$actions?: Record<string, RawActionSpec>;
	/** Named reads (`$type: get` or the host's read type), called from a component through `ctx.<name>` like an action but with the read defaults. */
	$queries?: Record<string, unknown>;
	$vars?: Record<string, unknown>;
}

/**
 * The page's `$queries` as action entries, merged with its `$actions`: a query is a handler with the read defaults (no notification of its own, calls may
 * overlap). A name used by both is an authoring error. An untyped query is merged as it is and fails loud when called (`untypedQueryProblem`).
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
		// Untyped: kept visible to the runner (a dev error at mount, a rejection when called), never skipped.
		const base = typeof raw === 'string' ? { url: raw } : raw !== null && typeof raw === 'object' ? (raw as ActionSpec) : {};
		merged[name] = { ...base, notify: false, notifyFailure: false, concurrent: true, isQuery: true };
	}
	return merged;
}

export function normalizeAction(raw: RawActionSpec): ActionSpec {
	if (typeof raw === 'string') {
		return { url: raw };
	}
	return raw;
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

/** The numeric HTTP status a thrown Error carries, if any. */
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
