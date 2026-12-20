import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { devError, devWarn } from '../engine/devMode.js';

import { isTypedAction } from '../actionTypes.js';
import type { ActionCall, ActionTypes, RunHandler } from '../actionTypes.js';
import { KNOWN_ACTION_KEYS, typedActionProblems } from '../dslKeys.js';
import { getErrorMessage } from '../errors.js';
import type { Confirm } from '../confirm.js';
import type { Notify } from '../notifier.js';
import { collectRowUrlParams, normalizeAction, notifyFailure, notifySuccess, plainActionPayload, resolveAuthHeaders, substituteUrlParams } from './pageRunnerUtils.js';
import type { ActionErrorInfo, ActionRequestHook, ActionSpec, Fetcher, HostActionSpec, PageSpec } from './pageRunnerUtils.js';

// Read as the exact expression bundlers replace (see engine/devMode.ts).
declare const process: { env: { NODE_ENV?: string } };

// Row key recorded in `actionPendingRows` for a batch action: it covers every row.
export const BATCH_ROW_KEY = '*';

export function useActionHandlers(params: {
	/** Where success/failure feedback goes: the host's notifier, or the runner's inline banner. */
	notify: Notify;
	/** How an action's `confirm` question is asked: the host's dialog, or the native one. */
	confirm: Confirm;
	/** Values present as action results from the start (a host opening the page in a chosen state). */
	initialExtras?: Record<string, unknown>;
	/** Called when a row or batch action fails (HTTP error, missing URL placeholder...). */
	onActionError?: (error: Error, info: ActionErrorInfo) => void;
	/** Host hook shaping the request of a named handler; see `GenericPageRunnerProps.beforeRequest`. */
	beforeRequest?: ActionRequestHook;
	/** Action keys the host reads itself: not reported as unknown. */
	hostActionKeys?: readonly string[];
	/** The host's action types, by the name an entry writes as `$type`. */
	actionTypes?: ActionTypes;
	$actions: PageSpec['$actions'];
	invalidateSourceCache: (sourceKey: string) => void;
	mountedRef: React.RefObject<boolean>;
	routeParams?: Record<string, string>;
	searchParams?: URLSearchParams;
	getToken?: () => Promise<string | null>;
	fetcher: Fetcher;
	loadSources: (
		isPolled?: boolean,
		currentCtx?: Record<string, unknown>,
		keysToLoad?: Set<string>,
		bypassCache?: boolean,
		currentSearchParams?: URLSearchParams
	) => Promise<void>;
}): {
	namedHandlers: Record<string, (payload?: unknown) => Promise<unknown>>;
	/** `options.body` is the request body (a page-level button sends page state; a table row sends none). */
	onAction: (actionName: string, row: Record<string, unknown>, options?: { body?: unknown }) => Promise<boolean>;
	onBatchAction: (actionName: string, rows: Record<string, unknown>[], info?: { optionId?: string }) => Promise<void>;
	extras: Record<string, unknown>;
	/** `<actionName>: true` while at least one call of that action is in flight. Exposed to YAML as `$ctx.$actionPending.<name>`. */
	actionPending: Record<string, boolean>;
	/**
	 * Row ids with a call in flight, by action name (a row action: its row id; a batch action: `*`, meaning every row).
	 * Exposed to YAML as `$ctx.$actionPendingRows.<name>`; an action with no call in flight has no entry.
	 */
	actionPendingRows: Record<string, string[]>;
		/** Message of the last failure of each action, until its next call starts. Exposed to YAML as `$ctx.$actionError.<name>`; an action that did not fail has no entry. */
	actionError: Record<string, string>;
} {
	const { $actions, invalidateSourceCache, mountedRef, routeParams, searchParams, getToken, fetcher, loadSources, onActionError, notify, actionTypes } = params;
	// Joined: an inline array changes identity every render, its content rarely does.
	const hostKeysSignature = (params.hostActionKeys ?? []).join('\u0000');
	const hostActionKeys = useMemo(() => (hostKeysSignature === '' ? [] : hostKeysSignature.split('\u0000')), [hostKeysSignature]);

	// A ref: the confirmer may change identity per render (an inline callback) without rebuilding every handler.
	const confirmRef = useRef(params.confirm);
	useEffect(() => {
		confirmRef.current = params.confirm;
	}, [params.confirm]);

	// A ref: a hook given inline changes identity every render and must not rebuild every handler.
	const beforeRequestRef = useRef(params.beforeRequest);
	useEffect(() => {
		beforeRequestRef.current = params.beforeRequest;
	}, [params.beforeRequest]);

	const actionTypesRef = useRef(params.actionTypes);
	useEffect(() => {
		actionTypesRef.current = params.actionTypes;
	}, [params.actionTypes]);
	// The named handlers, for `run` of an action type (a type calls another handler of the page by name).
	const namedHandlersRef = useRef<Record<string, (payload?: unknown) => Promise<unknown>>>({});

	const routeParamsRef = useRef(routeParams);
	useEffect(() => {
		routeParamsRef.current = routeParams;
	}, [routeParams]);
	const searchParamsRef = useRef(searchParams);
	useEffect(() => {
		searchParamsRef.current = searchParams;
	}, [searchParams]);

	const [extras, setExtras] = useState<Record<string, unknown>>(() => params.initialExtras ?? {});
	// Lenient-mode (no strictParams) empty placeholders warn once per action+key, not on every click.
	const lenientWarnedRef = useRef(new Set<string>());

	const onActionErrorRef = useRef(onActionError);
	useEffect(() => {
		onActionErrorRef.current = onActionError;
	}, [onActionError]);

	// One feedback path for every action (named handlers, row, batch): the host sees the same Notification shape.
	const notifyRef = useRef(notify);
	useEffect(() => {
		notifyRef.current = notify;
	}, [notify]);

	// Double-submit guard + pending flags. Keyed per call target (row actions: action + row id) so two different
	// rows can run in parallel but the same one cannot be fired twice.
	const inFlightRef = useRef(new Set<string>());
	const [pendingCounts, setPendingCounts] = useState<Record<string, number>>({});
	const [pendingRows, setPendingRows] = useState<Record<string, string[]>>({});
	const [actionErrors, setActionErrors] = useState<Record<string, string>>({});
	const setActionError = useCallback(
		(actionName: string, message: string | undefined) => {
			if (!mountedRef.current) {
				return;
			}
			setActionErrors(prev => {
				if (message === undefined) {
					if (!(actionName in prev)) {
						return prev;
					}
					const rest = { ...prev };
					delete rest[actionName];
					return rest;
				}
				return { ...prev, [actionName]: message };
			});
		},
		[mountedRef]
	);
	const begin = useCallback(
		(actionName: string, flightKey: string, rowKey?: string, allowOverlap = false): boolean => {
			if (!allowOverlap && inFlightRef.current.has(flightKey)) {
				console.warn(`[GenericPageRunner] action "${actionName}" is already running - ignoring the repeated call`);
				return false;
			}
			inFlightRef.current.add(flightKey);
			// A new call starts: the failure of the previous one is no longer current.
			setActionError(actionName, undefined);
			if (mountedRef.current) {
				setPendingCounts(prev => ({ ...prev, [actionName]: (prev[actionName] ?? 0) + 1 }));
				if (rowKey !== undefined) {
					setPendingRows(prev => ({ ...prev, [actionName]: [...(prev[actionName] ?? []), rowKey] }));
				}
			}
			return true;
		},
		[mountedRef, setActionError]
	);
	const end = useCallback(
		(actionName: string, flightKey: string, rowKey?: string) => {
			inFlightRef.current.delete(flightKey);
			if (mountedRef.current) {
				setPendingCounts(prev => ({ ...prev, [actionName]: Math.max(0, (prev[actionName] ?? 1) - 1) }));
				if (rowKey !== undefined) {
					setPendingRows(prev => {
						// Remove one occurrence only: the same key can be listed twice if two calls ever overlap.
						const remaining = [...(prev[actionName] ?? [])];
						const at = remaining.indexOf(rowKey);
						if (at !== -1) {
							remaining.splice(at, 1);
						}
						const others = { ...prev };
						delete others[actionName];
						return remaining.length > 0 ? { ...others, [actionName]: remaining } : others;
					});
				}
			}
		},
		[mountedRef]
	);
	const actionPending = useMemo(() => {
		const flags: Record<string, boolean> = {};
		for (const [name, count] of Object.entries(pendingCounts)) {
			flags[name] = count > 0;
		}
		return flags;
	}, [pendingCounts]);

	// A typo in an action key (e.g. sucessMessage) would silently fall back to the default behaviour. The same
	// check runs at compile time (findUnknownKeys); this covers pages run from raw YAML.
	useEffect(() => {
		// Authoring aid only: a production bundle neither runs it nor carries its messages.
		if (process.env.NODE_ENV !== 'production') {
			for (const [name, rawSpec] of Object.entries($actions ?? {})) {
				if (typeof rawSpec !== 'object' || rawSpec === null) {
					continue;
				}
				if (isTypedAction(rawSpec)) {
					// Judged by its type; `$queries` entries are merged in here and are judged by queryProblems in the runner.
					for (const problem of typedActionProblems('$actions', name, rawSpec, actionTypes, Object.keys($actions ?? {}))) {
						if (problem.code !== 'action-types-unchecked') {
							devError(`[GenericPageRunner] ${problem.message}`);
						}
					}
					continue;
				}
				for (const key of Object.keys(rawSpec)) {
					if (!(KNOWN_ACTION_KEYS as readonly string[]).includes(key) && !hostActionKeys.includes(key)) {
						devError(`[GenericPageRunner] $actions.${name}: unknown action key "${key}". Known keys: ${[...KNOWN_ACTION_KEYS, ...hostActionKeys].join(', ')}`);
					}
				}
			}
		}
	}, [$actions, hostActionKeys, actionTypes]);

	// Row and batch actions are fired from a click handler that does not await them, so a rejection
	// would only surface as an unhandledrejection nobody sees. Report it instead: to the notifier, to the host hook
	// when given (e.g. to show a toast), always to the console with the action name.
	const reportActionError = useCallback((actionName: string, kind: ActionErrorInfo['kind'], error: unknown, spec?: ActionSpec) => {
		const err = error instanceof Error ? error : new Error(String(error));
		console.error(`[GenericPageRunner] ${kind} action "${actionName}" failed: ${getErrorMessage(err)}`);
		setActionError(actionName, getErrorMessage(err));
		notifyFailure(notifyRef.current, actionName, spec, err);
		onActionErrorRef.current?.(err, { action: actionName, kind });
	}, [setActionError]);

	// Does the call of a typed entry: the host's type builds and sends the request, the engine keeps everything around it.
	const typedExecute = useCallback(async (name: string, spec: Record<string, unknown>, call: ActionCall): Promise<unknown> => {
		const typeName = spec['$type'];
		const type = typeof typeName === 'string' ? actionTypesRef.current?.[typeName] : undefined;
		if (type === undefined) {
			const known = Object.keys(actionTypesRef.current ?? {});
			throw new Error(`[$actions.${name}] unknown action type ${JSON.stringify(typeName) ?? 'nothing'}: this host registers ${known.length > 0 ? known.join(', ') : 'none (no actionTypes prop)'}.`);
		}
		const run: RunHandler = (target, payload) => {
			const handler = namedHandlersRef.current[target];
			if (handler === undefined) {
				throw new Error(`[$actions.${name}] cannot run "${target}": no such handler on this page (handlers: ${Object.keys(namedHandlersRef.current).join(', ') || 'none'}).`);
			}
			return handler(payload);
		};
		return type.execute(spec, call, run);
	}, []);

	// Refetch after an action. The cache is bypassed on purpose: the action just changed server data, so serving a
	// source from its TTL cache would keep showing the rows the user just changed.
	// `reloadSources`: a list reloads only those sources, `true` reloads all. Unset: `reloadAllWhenUnset` decides
	// (row and batch actions reload everything, a named form handler reloads nothing).
	const reloadAfterAction = useCallback(
		async (reloadSources: ActionSpec['reloadSources'], reloadAllWhenUnset: boolean) => {
			if (Array.isArray(reloadSources)) {
				for (const sourceKey of reloadSources) {
					invalidateSourceCache(sourceKey);
				}
				await loadSources(false, {}, new Set(reloadSources), true);
				return;
			}
			if (reloadSources || reloadAllWhenUnset) {
				await loadSources(false, {}, undefined, true);
			}
		},
		[invalidateSourceCache, loadSources]
	);

	// What follows an answer of a named handler: the success message, then `resultKey` and `requestKey` (the body that produced this answer).
	const recordAnswer = useCallback(
		(name: string, spec: ActionSpec, result: unknown, requestBody: unknown) => {
			notifySuccess(notifyRef.current, name, spec, result);
			if (spec.resultKey && mountedRef.current) {
				setExtras(prev => ({
					...prev,
					[spec.resultKey!]: (result as Record<string, unknown>)?.[spec.resultKey!] ?? result,
				}));
			}
			if (spec.requestKey && mountedRef.current) {
				setExtras(prev => ({ ...prev, [spec.requestKey!]: requestBody }));
			}
		},
		[mountedRef]
	);

	// What follows the answer of a row action: `resultKey`, `requestKey` (the body that produced this SUCCESSFUL answer), the success message, the reload.
	const finishRowAnswer = useCallback(
		async (actionName: string, spec: ActionSpec, result: unknown, requestBody: unknown) => {
			// `resultKey` also works for a url action: the response becomes readable as `$<resultKey>` (like a form action's).
			if (spec.resultKey && mountedRef.current) {
				setExtras(prev => ({ ...prev, [spec.resultKey!]: (result as Record<string, unknown> | undefined)?.[spec.resultKey!] ?? result }));
			}
			// `requestKey`: the body that produced this SUCCESSFUL answer, so a page can tell whether the data it holds
			// now is still the data the server accepted (compare it with the current value).
			if (spec.requestKey && mountedRef.current) {
				setExtras(prev => ({ ...prev, [spec.requestKey!]: requestBody }));
			}
			notifySuccess(notifyRef.current, actionName, spec, result);
			await reloadAfterAction(spec.reloadSources, true);
		},
		[mountedRef, reloadAfterAction]
	);

	const namedHandlers = useMemo(() => {
		const handlers: Record<string, (payload?: unknown) => Promise<unknown>> = {};
		for (const [name, rawSpec] of Object.entries($actions ?? {})) {
			const spec = normalizeAction(rawSpec);
			handlers[name] = async (payload?: unknown) => {
				// A button click hands over its event: only a plain object counts as data.
				const extraBody = plainActionPayload(payload);
				if (!begin(name, name, undefined, spec.concurrent === true)) {
					return undefined;
				}
				try {
					if (spec.confirm && !(await confirmRef.current(spec.confirm))) {
						return undefined;
					}
					const authHeaders = await resolveAuthHeaders(getToken);
					const body = extraBody && Object.keys(extraBody).length > 0 ? extraBody : undefined;
					let result: unknown;
					if (isTypedAction(spec)) {
						// The host's type builds and sends the request; `body` is what the page handed over (the form data).
						result = await typedExecute(name, spec, { kind: 'named', name, routeParams: routeParamsRef.current ?? {}, searchParams: searchParamsRef.current, body });
						recordAnswer(name, spec, result, body);
					} else if (spec.url) {
						// The host shapes the request: no placeholder substitution, strictParams or omitUrlParamsFromBody of ours.
						const hooked = beforeRequestRef.current?.(spec as HostActionSpec, {
							name,
							urlTemplate: spec.url,
							routeParams: routeParamsRef.current ?? {},
							searchParams: searchParamsRef.current,
							body,
						});
						// Resolve {param} placeholders in URL from route params, URL search params, and extraBody
						const currentRouteParams = routeParamsRef.current ?? {};
						const currentSearchParams = searchParamsRef.current;
						const allParams: Record<string, string> = { ...currentRouteParams };
						if (currentSearchParams) {
							for (const [k, v] of currentSearchParams.entries()) {
								if (!(k in allParams)) {
									allParams[k] = v;
								}
							}
						}
						if (extraBody) {
							for (const [k, v] of Object.entries(extraBody)) {
								if (!(k in allParams) && v != null) {
									allParams[k] = String(v);
								}
							}
						}
						const resolvedUrl = hooked ? hooked.url : substituteUrlParams(spec.url, allParams, {
								encode: spec.strictParams === true,
								onMissing: key => {
									if (spec.strictParams) {
										throw new Error(
											`[$ctx.${name}] URL placeholder {${key}} has no value in "${spec.url}" ` +
												`(available: ${Object.keys(allParams).join(', ') || 'none'}). ` +
												`Pass it in the form data, the route or the query string, or fix $actions.${name}.url`
										);
									}
									// Lenient legacy mode: an empty value is still sent, but never silently.
									const warnKey = `${name}:${key}`;
									if (!lenientWarnedRef.current.has(warnKey)) {
										lenientWarnedRef.current.add(warnKey);
										console.warn(
											`[GenericPageRunner] $actions.${name}: URL placeholder {${key}} has no value, substituting an empty string. ` +
												`Set "strictParams: true" on the action to fail before the request instead.`
										);
									}
									return '';
								},
							});
						let sentBody = hooked ? hooked.body : body;
						if (!hooked && spec.omitUrlParamsFromBody && body) {
							// Only the fields the URL took from the form data: a route or query value of the same name was used instead and the field stays.
							const consumed = new Set<string>();
							for (const match of spec.url.matchAll(/\{(\w+)\??\}/g)) {
								const key = match[1]!;
								if (!(key in currentRouteParams) && !(currentSearchParams?.has(key) ?? false) && key in body) {
									consumed.add(key);
								}
							}
							const rest = Object.fromEntries(Object.entries(body).filter(([k]) => !consumed.has(k)));
							sentBody = Object.keys(rest).length > 0 ? rest : undefined;
						}
						result = await fetcher(resolvedUrl, undefined, sentBody, authHeaders);
						recordAnswer(name, spec, result, hooked ? hooked.body : body);
					} else if (spec.resultKey && spec.clear) {
						// No-URL action that closes: remove what an opening action stored under resultKey.
						result = undefined;
						if (mountedRef.current) {
							setExtras(prev => ({ ...prev, [spec.resultKey!]: undefined }));
						}
					} else if (spec.resultKey) {
						// No-URL action: store extraBody (or a timestamp sentinel) in extras under resultKey
						result = extraBody ?? { _ts: Date.now() };
						if (mountedRef.current) {
							setExtras(prev => ({ ...prev, [spec.resultKey!]: result }));
						}
					}
					await reloadAfterAction(spec.reloadSources, false);
					return result;
				} catch (error) {
					if (spec.requestKey && mountedRef.current) {
						setExtras(prev => ({ ...prev, [spec.requestKey!]: undefined }));
					}
					// Rethrown: a form keeps its values and a caller can still react to the rejection.
					// Always in the console, whoever shows the failure (`notifyFailure: false` leaves that to the caller): a failed write must leave a trace.
					// A query's caller gets the rejection and may treat it as a normal state (404 = not found): a warning, not an error.
						(spec.isQuery === true ? console.warn : console.error)(`[GenericPageRunner] ${spec.isQuery === true ? 'query' : 'action'} "${name}" failed: ${getErrorMessage(error)}`);
					setActionError(name, getErrorMessage(error));
					notifyFailure(notifyRef.current, name, spec, error);
					throw error;
				} finally {
					end(name, name);
				}
			};
		}
		return handlers;
	}, [$actions, fetcher, getToken, reloadAfterAction, mountedRef, begin, end, typedExecute, recordAnswer, setActionError]);
	useEffect(() => {
		namedHandlersRef.current = namedHandlers;
	}, [namedHandlers]);

	const onAction = useCallback(
		// Resolves true when the action ran to its end, false when it failed (already reported), was declined or was already running.
		async (actionName: string, row: Record<string, unknown>, options?: { body?: unknown }): Promise<boolean> => {
			let spec: ActionSpec | undefined;
			let flightKey: string | undefined;
			let rowKey: string | undefined;
			try {
				const rawSpec = $actions?.[actionName];
				if (!rawSpec) {
					throw new Error(
						`[onAction] No action spec found for "${actionName}" - check $actions in YAML (available: ${Object.keys($actions ?? {}).join(', ') || 'none'})`
					);
				}
				spec = normalizeAction(rawSpec);
				if (!spec.url && !isTypedAction(spec)) {
					// No-URL row action: store the row under resultKey (e.g. openEdit stores the selected row)
					if (spec.resultKey && spec.clear && mountedRef.current) {
						setExtras(prev => ({ ...prev, [spec!.resultKey!]: undefined }));
					} else if (spec.resultKey && mountedRef.current) {
						setExtras(prev => ({ ...prev, [spec!.resultKey!]: row }));
					} else if (!spec.resultKey) {
						// Existing pages may rely on such an action being inert (no UI feedback), so it is a console
						// warning, once per action, rather than an error in the user's face.
						const warnKey = `${actionName}:inert`;
						if (!lenientWarnedRef.current.has(warnKey)) {
							lenientWarnedRef.current.add(warnKey);
							devWarn(
								`[GenericPageRunner] $actions.${actionName} has neither a url nor a resultKey: running it does nothing. Fix $actions.${actionName}`
							);
						}
					}
					return true;
				}
				const id = String(row['id'] ?? '');
				flightKey = `${actionName}:${id}`;
				if (!begin(actionName, flightKey, id)) {
					flightKey = undefined;
					return false;
				}
				rowKey = id;
				if (spec.confirm && !(await confirmRef.current(spec.confirm))) {
					return false;
				}
				if (isTypedAction(spec)) {
					const rowBody = plainActionPayload(options?.body);
					const typedResult = await typedExecute(actionName, spec, { kind: 'row', name: actionName, routeParams: routeParamsRef.current ?? {}, searchParams: searchParamsRef.current, row, body: rowBody });
					await finishRowAnswer(actionName, spec, typedResult, options?.body);
					return true;
				}
				// {key} placeholders come from the clicked row first, then route params, then URL search params.
				// Resolved here (not left to the host fetcher) so every host gets the same behaviour.
				const urlParams = collectRowUrlParams(row, routeParamsRef.current, searchParamsRef.current);
				const resolvedUrl = substituteUrlParams(spec.url!, urlParams, {
					encode: true,
					onMissing: key => {
						throw new Error(
							`[onAction] action "${actionName}": URL placeholder {${key}} has no value in "${spec!.url}" ` +
								`(row keys: ${Object.keys(row).join(', ') || 'none'}; route params: ${Object.keys(routeParamsRef.current ?? {}).join(', ') || 'none'}). ` +
								`Use a field that exists in the row, or fix the placeholder in $actions.${actionName}.url`
						);
					},
				});
				const authHeaders = await resolveAuthHeaders(getToken);
				const result = await fetcher(resolvedUrl, { id }, options?.body, authHeaders);
				await finishRowAnswer(actionName, spec, result, options?.body);
				return true;
			} catch (error) {
				// A failed call must not leave the previous result readable (a stale `valid: true` next to an error):
				// the key holds `{ error, status }` instead, and the notifier still shows the message.
				if (spec?.resultKey && mountedRef.current) {
					const failure = error instanceof Error ? error : new Error(String(error));
					setExtras(prev => ({ ...prev, [spec!.resultKey!]: { error: getErrorMessage(failure), status: (failure as { status?: number }).status } }));
				}
				// Same for the echoed request: after a failure nothing is known to be accepted.
				if (spec?.requestKey && mountedRef.current) {
					setExtras(prev => ({ ...prev, [spec!.requestKey!]: undefined }));
				}
				reportActionError(actionName, 'row', error, spec);
				return false;
			} finally {
				if (flightKey) {
					end(actionName, flightKey, rowKey);
				}
			}
		},
		[$actions, fetcher, getToken, mountedRef, reportActionError, begin, end, typedExecute, finishRowAnswer]
	);

	const onBatchAction = useCallback(
		async (actionName: string, rows: unknown[], info?: { optionId?: string }) => {
			let spec: ActionSpec | undefined;
			let started = false;
			try {
				const rawSpec = $actions?.[actionName];
				if (!rawSpec) {
					devWarn(`[GenericPageRunner] No action spec found for "${actionName}" - check $actions in YAML`);
					return;
				}
				spec = normalizeAction(rawSpec);
				if (!spec.url && !isTypedAction(spec)) {
					devWarn(`[GenericPageRunner] Batch action "${actionName}" has no url - skipping fetcher`);
					return;
				}
				if (!begin(actionName, `${actionName}:batch`, BATCH_ROW_KEY)) {
					return;
				}
				started = true;
				// Same guard as a row or form action: a destructive bulk action must ask before it sends anything.
				if (spec.confirm && !(await confirmRef.current(spec.confirm))) {
					return;
				}
				if (isTypedAction(spec)) {
					const typedResult = await typedExecute(actionName, spec, {
						kind: 'batch',
						name: actionName,
						routeParams: routeParamsRef.current ?? {},
						searchParams: searchParamsRef.current,
						rows: rows as Record<string, unknown>[],
						option: info?.optionId,
						body: undefined,
					});
					notifySuccess(notifyRef.current, actionName, spec, typedResult);
					await reloadAfterAction(spec.reloadSources, true);
					return;
				}
				// Strip {id} placeholder from batch URL (batch sends ids in body)
				const batchUrl = spec.url!.replace(/\{[^}]+\}/g, '').replace(/\/+$/, '');
				const ids = rows.map(r => (r as Record<string, unknown>)['id']);
				const authHeaders = await resolveAuthHeaders(getToken);
				// An option chosen in the bar (a duration, a scope) travels next to the ids; without one the body is exactly what it was.
				const body = info?.optionId === undefined ? { ids } : { ids, option: info.optionId };
				const result = await fetcher(batchUrl, undefined, body, authHeaders);
				notifySuccess(notifyRef.current, actionName, spec, result);
				await reloadAfterAction(spec.reloadSources, true);
			} catch (error) {
				reportActionError(actionName, 'batch', error, spec);
			} finally {
				if (started) {
					end(actionName, `${actionName}:batch`, BATCH_ROW_KEY);
				}
			}
		},
		[$actions, fetcher, getToken, reloadAfterAction, reportActionError, begin, end, typedExecute]
	);

	return { namedHandlers, onAction, onBatchAction, extras, actionPending, actionPendingRows: pendingRows, actionError: actionErrors };
}
