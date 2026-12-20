// React-free: shared by the runtime (pageRunner/useTypedSources.ts) and the build tooling (dslKeys.ts, build/unknownKeys.ts).

/** One problem a source type finds in an entry it owns. */
export interface SourceTypeProblem {
	message: string;
	/** Default `error`. */
	severity?: 'error' | 'warning';
}

/**
 * What the build needs to know about a source type, without running it.
 * The consumer owns the meaning of every key of an entry except `$type` and `params`, which dsl-renderer owns.
 */
export interface SourceTypeDescriptor {
	/** Keys an entry of this type may carry besides `$type` and `params`. Anything else is reported as unknown. */
	specKeys: readonly string[];
	/** Checks one entry whose keys are already known (a missing key, a wrong value, a key combination). `[]` when it is fine. */
	validate(name: string, spec: Readonly<Record<string, unknown>>): SourceTypeProblem[];
	/**
	 * The TypeScript type of the data this entry puts in `$sources.<name>`, written into `page-types.ts` so a component bound to it, or a test
	 * mock of it, is checked by tsc. Generalises `ContractAdapter` (which does it for url entries by contract): the host reads its own contract here.
	 * Required: a type without it (a host in JavaScript) fails the page-types generator for every entry of the type, naming the entry.
	 */
	typeOf(name: string, spec: Readonly<Record<string, unknown>>): TypeExpression | TypeOfError;
}

/** A TypeScript type written into the generated `page-types.ts`, with the import lines it needs (each a full statement ending with ';'). */
export interface TypeExpression {
	typeExpr: string;
	imports?: readonly string[];
}

/** The type could not be worked out: the build reports it and fails, like a URL missing from a contract. */
export interface TypeOfError {
	error: string;
}

/** How a source type reports what happens to one subscription. All three may be called any number of times, in any order. */
export interface SourceEmitter {
	/** A load started (the first one, a poll tick, a refresh). With data already on the page it counts as `$refreshing`, otherwise as `$initialLoading`. */
	loading(): void;
	/** A new answer. Replaces the previous one and clears the error of this source. */
	data(value: unknown): void;
	/** The load failed. The previous answer is dropped like a failed load of any source (`undefined`) and the failure is in `$sourceErrors`. */
	error(error: unknown): void;
}

/**
 * A kind of source, registered by the consumer under the name an entry writes as `$type`.
 * It owns everything about reading: the request or the storage access, polling, caching, ordering of its own answers.
 * dsl-renderer owns only the page side: which `params` values an entry gets, and when it may start.
 */
export interface SourceType extends SourceTypeDescriptor {
	/**
	 * Starts reading. `params` are the entry's `params` resolved from the page (route, query string, `$vars`, other sources' data).
	 * Called again, after the previous subscription was cancelled, when a resolved value changes or `$refresh` names the source.
	 * Returns the cancel function: it must stop timers and ignore any answer still in flight.
	 */
	subscribe(spec: Readonly<Record<string, unknown>>, params: Readonly<Record<string, string>>, emit: SourceEmitter): () => void;
}

export type SourceTypes = Readonly<Record<string, SourceType>>;

/** Keys of a typed entry that belong to dsl-renderer. */
export const ENGINE_SOURCE_KEYS = ['$type', 'params'] as const;

/** An entry written as `{ $type: ... }`. A string entry or an object without `$type` is untyped and rejected. */
export function isTypedSource(raw: unknown): raw is Record<string, unknown> & { $type: unknown } {
	return raw !== null && typeof raw === 'object' && !Array.isArray(raw) && '$type' in (raw as object);
}
