// Test kit, never published (excluded from the build, see tsconfig.json): a stand-in for a host's source and action types.
// Same file as dsl-renderer/src/fakeHost.testkit.ts (dsl-ui reaches the renderer through its workspace build, so it keeps its own copy of the 150 lines); keep both in step.
//
// dsl-renderer owns no request code any more: a `$sources` entry is read by the host's `$type: http`, an `$actions` entry is sent by the host's
// `$type: http`, a `$queries` entry by its `$type: get`. A test that only needs "something answers a request" registers this fake and gets a
// `fetcher` it can script and inspect. The URL grammar here is the small subset the tests use (`{name}` placeholders), not a model of a real host.

// violations-suppress-start: ts/no-cross-package-relative the alias resolves to an old published copy here (same reason as the tests that import the runner)
// violations-suppress-start: ts/no-deep-relative same reason: the workspace build is only reachable by path
import type { ActionType, ActionTypes, SourceType, SourceTypes } from '../../dsl-renderer/dist/index.js';
// violations-suppress-end: ts/no-deep-relative
// violations-suppress-end: ts/no-cross-package-relative

export type TestFetcher = (url: string, params?: Record<string, string>, body?: unknown, headers?: Record<string, string>) => Promise<unknown>;

/** Replaces each `{name}`; `onMissing` decides what a missing value becomes (throw to refuse the request). */
function fill(url: string, values: Record<string, string>, options: { encode: boolean; onMissing: (key: string) => string }): string {
	return url.replace(/\{([^}]+)\}/g, (_, key: string) => {
		const value = values[key];
		if (value === undefined || value === '') {
			return options.onMissing(key);
		}
		return options.encode ? encodeURIComponent(value) : value;
	});
}

function urlOf(spec: Readonly<Record<string, unknown>>): string {
	if (typeof spec['url'] !== 'string') {
		throw new Error('fakeHost: the entry has no `url`');
	}
	return spec['url'];
}

/** Route, then query string, then the plain values of `extra`: the first value of a name wins. */
function collectValues(call: { routeParams: Readonly<Record<string, string>>; searchParams: URLSearchParams | undefined }, extra: Record<string, unknown> | undefined, extraFirst = false): Record<string, string> {
	const values: Record<string, string> = {};
	const addExtra = () => {
		for (const [key, value] of Object.entries(extra ?? {})) {
			if (!(key in values) && (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean')) {
				values[key] = String(value);
			}
		}
	};
	if (extraFirst) {
		addExtra();
	}
	for (const [key, value] of Object.entries(call.routeParams)) {
		if (!(key in values)) {
			values[key] = value;
		}
	}
	for (const [key, value] of call.searchParams?.entries() ?? []) {
		if (!(key in values)) {
			values[key] = value;
		}
	}
	if (!extraFirst) {
		addExtra();
	}
	return values;
}

function missing(name: string, url: string, key: string): never {
	throw new Error(`[${name}] URL placeholder {${key}} has no value in "${url}"`);
}

export interface FakeHost {
	sourceTypes: SourceTypes;
	actionTypes: ActionTypes;
}

/**
 * `sourceTypes.http` reads with `fetcher(url)`; `actionTypes.http` writes with `fetcher(url, params?, body)`; `actionTypes.get` reads like `http` with the
 * read defaults. Same call shape as the `fetcher` of the removed untyped path, so an assertion on `fetcher.mock.calls` reads the same.
 */
export function fakeHost(fetcher: TestFetcher): FakeHost {
	const http: SourceType = {
		specKeys: ['url', 'poll'],
		validate: () => [],
		typeOf: () => ({ typeExpr: 'unknown' }),
		subscribe(spec, params, emit) {
			let live = true;
			const run = (): void => {
				// A request that cannot be built (a placeholder of the query part has no value) is that source's error, like the answer {ok:false} of a real host, never a throw out of an effect or a timer.
				try {
					request();
				} catch (error) {
					if (live) {
						emit.error(error);
					}
				}
			};
			const request = (): void => {
				const template = urlOf(spec);
				const path = template.replace(/\?.*$/, '');
				const emptyInPath = [...path.matchAll(/\{([^}]+)\}/g)].map(match => match[1]!).filter(key => (params[key] ?? '') === '');
				if (emptyInPath.length > 0) {
					console.warn(`fakeHost: source not requested, path placeholder(s) ${emptyInPath.join(', ')} resolved to empty (${template})`);
					return;
				}
				const used = new Set([...template.matchAll(/\{([^}]+)\}/g)].map(match => match[1]!));
				let url = fill(template, params, { encode: false, onMissing: key => missing('source', template, key) });
				const query = Object.entries(params)
					.filter(([key, value]) => !used.has(key) && value !== '')
					.map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
				if (query.length > 0) {
					url += `${url.includes('?') ? '&' : '?'}${query.join('&')}`;
				}
				emit.loading();
				void fetcher(url, undefined, undefined, undefined).then(
					value => {
						if (live) {
							emit.data(value);
						}
					},
					(error: unknown) => {
						if (live) {
							emit.error(error);
						}
					}
				);
			};
			run();
			const match = typeof spec['poll'] === 'string' ? /^(\d+)([sm])$/.exec(spec['poll']) : null;
			const timer = match ? setInterval(run, Number(match[1]) * (match[2] === 's' ? 1000 : 60_000)) : undefined;
			return () => {
				live = false;
				if (timer !== undefined) {
					clearInterval(timer);
				}
			};
		},
	};

	const write = (access: 'read' | 'write'): ActionType => ({
		specKeys: ['url', 'strictParams', 'omitUrlParamsFromBody'],
		access,
		validate: () => [],
		typeOf: () => ({ body: { typeExpr: 'Record<string, unknown>' }, response: { typeExpr: 'unknown' } }),
		async execute(spec, call) {
			const template = urlOf(spec);
			// A query is strict and never repeats the url fields in its body; a write is lenient unless it says otherwise.
			const strict = spec['strictParams'] === undefined ? access === 'read' : spec['strictParams'] === true;
			const omit = spec['omitUrlParamsFromBody'] === undefined ? access === 'read' : spec['omitUrlParamsFromBody'] === true;
			if (call.kind === 'batch') {
				const ids = (call.rows ?? []).map(row => row['id']);
				const body = call.option === undefined ? { ids } : { ids, option: call.option };
				return fetcher(template.replace(/\{[^}]+\}/g, '').replace(/\/+$/, ''), undefined, body, undefined);
			}
			if (call.kind === 'row') {
				// Row first, then route, then query string.
				const values = collectValues(call, call.row as Record<string, unknown>, true);
				const url = fill(template, values, { encode: true, onMissing: key => missing(call.name, template, key) });
				return fetcher(url, { id: String(call.row?.['id'] ?? '') }, call.body, undefined);
			}
			const values = collectValues(call, call.body);
			const url = fill(template, values, {
				encode: strict,
				onMissing: key => {
					if (strict) {
						missing(call.name, template, key);
					}
					return '';
				},
			});
			let sent = call.body;
			if (omit && call.body) {
				const consumed = new Set<string>();
				for (const match of template.matchAll(/\{(\w+)\??\}/g)) {
					const key = match[1]!;
					if (!(key in call.routeParams) && !(call.searchParams?.has(key) ?? false) && key in call.body) {
						consumed.add(key);
					}
				}
				const rest = Object.fromEntries(Object.entries(call.body).filter(([key]) => !consumed.has(key)));
				sent = Object.keys(rest).length > 0 ? rest : undefined;
			}
			return fetcher(url, undefined, sent, undefined);
		},
	});

	return { sourceTypes: { http }, actionTypes: { http: write('write'), get: write('read') } };
}
