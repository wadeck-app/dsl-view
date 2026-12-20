import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { devError } from '../engine/devMode.js';
import { pageSourceProblems, sourceProblems, untypedSourceProblem } from '../dslKeys.js';
import { isTypedSource } from '../sourceTypes.js';
import type { SourceEmitter, SourceType, SourceTypes } from '../sourceTypes.js';
import { toSourceError } from './loadFailureNotice.js';
import type { LoadFailureTrigger, SourceError } from './loadFailureNotice.js';
import { resolveParamValue } from './pageRunnerUtils.js';

// Read as the exact expression bundlers replace (see engine/devMode.ts).
declare const process: { env: { NODE_ENV?: string } };

/** What the page knows about one typed source. */
interface TypedState {
	data: unknown;
	/** The source answered at least once, with data or with an error. */
	answered: boolean;
	loading: boolean;
	error: SourceError | undefined;
}

type TypedAction =
	| { name: string; kind: 'loading' }
	| { name: string; kind: 'data'; value: unknown }
	| { name: string; kind: 'error'; error: SourceError };

const EMPTY: TypedState = { data: undefined, answered: false, loading: false, error: undefined };

function reduce(state: Record<string, TypedState>, action: TypedAction): Record<string, TypedState> {
	const previous = state[action.name] ?? EMPTY;
	switch (action.kind) {
		case 'loading':
			return { ...state, [action.name]: { ...previous, loading: true } };
		case 'data':
			return { ...state, [action.name]: { data: action.value, answered: true, loading: false, error: undefined } };
		case 'error':
			return { ...state, [action.name]: { data: undefined, answered: true, loading: false, error: action.error } };
	}
}

/** Names of the sources an entry reads through `params: { x: $source.<name>.<path> }`. */
function dependenciesOf(params: Record<string, string>): string[] {
	const names = new Set<string>();
	for (const value of Object.values(params)) {
		const match = /^\$source\.([^.]+)\./.exec(value);
		if (match) {
			names.add(match[1]!);
		}
	}
	return [...names];
}

interface Plan {
	name: string;
	type: SourceType;
	spec: Record<string, unknown>;
	params: Record<string, string>;
	/** Sources this entry reads. It starts only once every one of them has data. */
	dependencies: string[];
}

export interface TypedSources {
	/** Data of the typed sources, by name: merged into the page context next to the other sources. */
	data: Record<string, unknown>;
	errors: Record<string, SourceError>;
	/** A typed source has not answered yet. */
	initialLoading: boolean;
	/** A typed source that already answered is loading again. */
	refreshing: boolean;
	/** Cancels and restarts the subscription of one source. */
	refresh: (name: string) => void;
}

/**
 * Runs the sources written with `$type`. dsl-renderer resolves what the page owns (the `params` values, and when an entry may
 * start: after the sources it reads have data); the registered source type owns everything about reading.
 */
export function useTypedSources(args: {
	/** Every entry of `$sources`. One without `$type` never starts: it fails loud (an error on the page, a dev error, a static diagnostic). */
	sources: Record<string, unknown>;
	sourceTypes: SourceTypes | undefined;
	/** The page values `params` may read (`$vars`, `$ctx.<key>`) and the data of the sources loaded the other way. */
	ctx: Record<string, unknown>;
	searchParams: URLSearchParams;
	routeParams: Record<string, string>;
	onLoadError: (error: unknown, info: { source: string; trigger: LoadFailureTrigger }) => void;
}): TypedSources {
	const { sources, sourceTypes, ctx, searchParams, routeParams } = args;
	const [state, dispatch] = useReducer(reduce, {});
	const [nonces, setNonces] = useState<Record<string, number>>({});

	const onLoadErrorRef = useRef(args.onLoadError);
	onLoadErrorRef.current = args.onLoadError;
	const active = useRef(new Map<string, { key: string; cancel: () => void }>());
	// Last failure reported per source: the same message is announced once until the source answers again.
	const lastReported = useRef(new Map<string, string>());
	const unknownTypeReported = useRef(new Set<string>());
	// Sources that answered at least once (decides initial or poll for a failure).
	const answeredRef = useRef(new Set<string>());

	// Authoring mistakes (unknown type, key the type does not know), said once per page version.
	useEffect(() => {
		// Authoring aid only: a production bundle neither runs it nor carries its messages.
		if (process.env.NODE_ENV !== 'production') {
			for (const [name, raw] of Object.entries(sources)) {
				for (const problem of sourceProblems(name, raw, sourceTypes)) {
					if (problem.code !== 'source-types-unchecked') {
						devError(`[GenericPageRunner] ${problem.message}`);
					}
				}
			}
			for (const problem of pageSourceProblems(sources)) {
				devError(`[GenericPageRunner] ${problem.message}`);
			}
		}
	}, [sources, sourceTypes]);

	const names = Object.keys(sources);
	const data: Record<string, unknown> = {};
	const errors: Record<string, SourceError> = {};
	for (const name of names) {
		const entry = state[name];
		if (entry?.data !== undefined) {
			data[name] = entry.data;
		}
		if (entry?.error !== undefined) {
			errors[name] = entry.error;
		}
	}

	const plans: Plan[] = [];
	for (const name of names) {
		const spec = sources[name];
		if (!isTypedSource(spec)) {
			continue;
		}
		const type = typeof spec['$type'] === 'string' && sourceTypes !== undefined ? sourceTypes[spec['$type']] : undefined;
		if (type === undefined) {
			continue;
		}
		const rawParams = spec['params'] !== null && typeof spec['params'] === 'object' ? (spec['params'] as Record<string, unknown>) : {};
		const loaded = { ...ctx, ...data };
		const params: Record<string, string> = {};
		for (const [key, value] of Object.entries(rawParams)) {
			params[key] = typeof value === 'string' ? resolveParamValue(value, ctx, loaded, searchParams, routeParams) : String(value ?? '');
		}
		plans.push({ name, type, spec, params, dependencies: dependenciesOf(Object.fromEntries(Object.entries(rawParams).filter((pair): pair is [string, string] => typeof pair[1] === 'string'))) });
	}

	// Runs after every render: it only acts on a source whose resolved inputs changed.
	useEffect(() => {
		const wanted = new Set<string>();
		for (const plan of plans) {
			const dataByName: Record<string, unknown> = { ...ctx, ...data };
			const ready = plan.dependencies.every(dependency => dataByName[dependency] !== undefined);
			if (!ready) {
				continue;
			}
			wanted.add(plan.name);
			const key = JSON.stringify([plan.spec, plan.params, nonces[plan.name] ?? 0]);
			const current = active.current.get(plan.name);
			if (current?.key === key) {
				continue;
			}
			current?.cancel();
			let live = true;
			const emit: SourceEmitter = {
				loading: () => {
					if (live) {
						dispatch({ name: plan.name, kind: 'loading' });
					}
				},
				data: value => {
					if (live) {
						lastReported.current.delete(plan.name);
						answeredRef.current.add(plan.name);
						dispatch({ name: plan.name, kind: 'data', value });
					}
				},
				error: error => {
					if (!live) {
						return;
					}
					const sourceError = toSourceError(error);
					const trigger: LoadFailureTrigger = answeredRef.current.has(plan.name) ? 'poll' : 'initial';
					answeredRef.current.add(plan.name);
					dispatch({ name: plan.name, kind: 'error', error: sourceError });
					if (lastReported.current.get(plan.name) !== sourceError.message) {
						lastReported.current.set(plan.name, sourceError.message);
						onLoadErrorRef.current(error, { source: plan.name, trigger });
					}
				},
			};
			const stop = plan.type.subscribe(plan.spec, plan.params, emit);
			active.current.set(plan.name, {
				key,
				cancel: () => {
					live = false;
					stop();
				},
			});
		}
		for (const [name, entry] of [...active.current]) {
			if (!wanted.has(name)) {
				entry.cancel();
				active.current.delete(name);
			}
		}
	});

	// An unknown type never starts: it is a failure of that source the page can read, not a silent blank.
	const unknownTypeErrors = useMemo(() => {
		const found: Record<string, SourceError> = {};
		for (const name of names) {
			const raw = sources[name];
			if (!isTypedSource(raw)) {
				// No `$type`: the untyped url form was removed. Same wording as the static diagnostic.
				found[name] = { message: untypedSourceProblem(name, raw).message };
				continue;
			}
			const type = raw['$type'];
			if (typeof type !== 'string' || sourceTypes?.[type] === undefined) {
				found[name] = { message: `Unknown source type ${JSON.stringify(type) ?? 'nothing'}: this host registers ${sourceTypes === undefined ? 'none (no sourceTypes prop)' : Object.keys(sourceTypes).join(', ') || 'none'}.` };
			}
		}
		return found;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [sources, sourceTypes]);
	for (const [name, error] of Object.entries(unknownTypeErrors)) {
		errors[name] = error;
	}
	// A failure is announced from an effect, never from render.
	useEffect(() => {
		for (const [name, unknown] of Object.entries(unknownTypeErrors)) {
			if (!unknownTypeReported.current.has(name)) {
				unknownTypeReported.current.add(name);
				onLoadErrorRef.current(new Error(unknown.message), { source: name, trigger: 'initial' });
			}
		}
	}, [unknownTypeErrors]);

	useEffect(
		() => () => {
			for (const entry of active.current.values()) {
				entry.cancel();
			}
			active.current.clear();
		},
		[]
	);

	const refresh = useCallback((name: string) => {
		setNonces(previous => ({ ...previous, [name]: (previous[name] ?? 0) + 1 }));
	}, []);

	const startable = names.filter(name => unknownTypeErrors[name] === undefined);
	return {
		data,
		errors,
		initialLoading: startable.some(name => state[name]?.answered !== true),
		refreshing: startable.some(name => state[name]?.loading === true && state[name]?.answered === true),
		refresh,
	};
}
