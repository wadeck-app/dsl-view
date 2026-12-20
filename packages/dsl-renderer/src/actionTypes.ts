// React-free: shared by the runtime (pageRunner/useActionHandlers.ts) and the build tooling (dslKeys.ts, build/unknownKeys.ts).

import type { SourceTypeProblem, TypeExpression, TypeOfError } from './sourceTypes.js';

/** One problem an action type finds in an entry it owns. Same shape as for a source type. */
export type ActionTypeProblem = SourceTypeProblem;

/**
 * What the build needs to know about an action type, without running it.
 * The consumer owns the meaning of every key of an entry except `$type` and the lifecycle keys of dsl-renderer (`ENGINE_ACTION_KEYS`).
 */
export interface ActionTypeDescriptor {
	/** Keys an entry of this type may carry besides `$type` and the lifecycle keys. Anything else is reported as unknown. */
	specKeys: readonly string[];
	/**
	 * `read` types may be used by `$queries` and `$actions`; `write` types by `$actions` only. A `$queries` entry of a `write` type is an error:
	 * a query must never change anything.
	 */
	access: 'read' | 'write';
	/** Checks one entry whose keys are already known. `actionNames` are the handlers of the page (`$actions` and `$queries`), for a key that points at another one. `[]` when it is fine. */
	validate(name: string, spec: Readonly<Record<string, unknown>>, actionNames: readonly string[]): ActionTypeProblem[];
	/**
	 * The types of one entry, written into `page-types.ts`: `body` is what the form or row sends, `response` what the call returns (the value
	 * `run(name, response)` and `resultKey` carry). Either may be left out when the type has none. Required: a type without it (a host in JavaScript) fails the page-types generator for every entry of the type, naming the entry.
	 */
	typeOf(name: string, spec: Readonly<Record<string, unknown>>): { body?: TypeExpression; response?: TypeExpression } | TypeOfError;
}

/** What the page offers a type for one call: the raw ingredients, so the type decides which wins (route, query string, row, form data). */
export interface ActionCall {
	/** `named`: a form or button handler (`$ctx.<name>`); `row`: a row action of a table; `batch`: a bulk action over the selected rows. */
	kind: 'named' | 'row' | 'batch';
	/** The action's name in `$actions` / `$queries`. */
	name: string;
	routeParams: Readonly<Record<string, string>>;
	searchParams: URLSearchParams | undefined;
	/** `row`: the clicked row. */
	row?: Readonly<Record<string, unknown>>;
	/** `batch`: the selected rows. */
	rows?: readonly Readonly<Record<string, unknown>>[];
	/** `batch`: the option chosen in the bar (`options` / `moreOptions` of the batch action), when there is one. */
	option?: string;
	/** `named`: the plain payload (the form data, an `ActionButton` `body`); `row`: the `body` given with the click. `undefined` when empty. */
	body: Record<string, unknown> | undefined;
}

/** Calls another handler of the page by name (`$actions` or `$queries`), with its own confirm, feedback and reload. Rejects with the handler's failure. */
export type RunHandler = (name: string, payload?: Record<string, unknown>) => Promise<unknown>;

/**
 * A kind of action or query, registered by the consumer under the name an entry writes as `$type`.
 * It owns the request: url, placeholders, encoding, headers, what is sent. dsl-renderer owns the lifecycle around it
 * (`confirm`, busy state, `successMessage`, `errorPrefix`, `notify`, `concurrent`, `resultKey`, `requestKey`, `reloadSources`, `clear`).
 */
export interface ActionType extends ActionTypeDescriptor {
	/**
	 * Does the call and resolves with its answer (a `message` string in it is shown as the success message, `resultKey` stores it).
	 * Rejects to fail the action: the engine reports the failure and keeps the form values. `run` calls another handler of the page.
	 */
	execute(spec: Readonly<Record<string, unknown>>, call: ActionCall, run: RunHandler): Promise<unknown>;
}

export type ActionTypes = Readonly<Record<string, ActionType>>;

/** Keys of a typed `$actions` entry that belong to dsl-renderer: `$type` and the lifecycle. */
export const ENGINE_ACTION_KEYS = ['$type', 'confirm', 'successMessage', 'errorPrefix', 'notify', 'notifyFailure', 'concurrent', 'resultKey', 'requestKey', 'reloadSources', 'clear'] as const;

/** An entry written as `{ $type: ... }`. A string entry or an object without `$type` is untyped: rejected when it has a url (page state without a url stays valid). */
export function isTypedAction(raw: unknown): raw is Record<string, unknown> & { $type: unknown } {
	return raw !== null && typeof raw === 'object' && !Array.isArray(raw) && '$type' in (raw as object);
}
