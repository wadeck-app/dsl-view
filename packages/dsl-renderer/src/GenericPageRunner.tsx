import { load as parseYaml } from 'js-yaml';
import React, { useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';

import type { CompiledDslArtifact } from './compiledDslArtifact.js';
import { COMPILED_DSL_FORMAT_VERSION } from './compiledDslArtifact.js';
import type { ComponentRegistry } from './ComponentRegistry.js';
import { DslRenderer, omitNavKeys, resolveExpressionValue } from './engine/DslRenderer.js';
import { devError, devWarn } from './engine/devMode.js';
import { ActionBanner } from './ActionBanner.js';
import { useConfirm } from './confirm.js';
import { NotifierContext, useBannerNotifier } from './notifier.js';
import { useActionHandlers } from './pageRunner/useActionHandlers.js';
import { reportLoadFailure } from './pageRunner/loadFailureNotice.js';
import type { LoadFailureTrigger, ShouldNotifyLoadFailure } from './pageRunner/loadFailureNotice.js';
import type { ActionErrorInfo, PageSpec } from './pageRunner/pageRunnerUtils.js';
import { mergeQueriesIntoActions } from './pageRunner/pageRunnerUtils.js';
import { computeRegistryFingerprint } from './registryHash.js';
import { useTypedSources } from './pageRunner/useTypedSources.js';
import type { SourceTypes } from './sourceTypes.js';
import type { ActionTypes } from './actionTypes.js';
import { isTypedAction } from './actionTypes.js';
import { brainsRemovedProblem, queryProblems } from './dslKeys.js';
import { useVars } from './pageRunner/useVars.js';

// Read as the exact expression bundlers replace (see engine/devMode.ts).
declare const process: { env: { NODE_ENV?: string } };

export interface GenericPageRunnerProps {
	/** Raw YAML source. Required unless `compiled` is passed instead. */
	yamlText?: string;
	/** Pre-compiled artifact from `compileDslDocument`/`compileDslPagesDir`, used instead of `yamlText`. */
	compiled?: CompiledDslArtifact;
	/**
	 * Optional explicit page identity. By default the runner remounts when the document (`yamlText` /
	 * `compiled`) or a route param changes. Pass a stable key (e.g. the page path) to decide it yourself:
	 * the page then remounts exactly when this value changes, whatever the document text is.
	 */
	pageKey?: string;
	registry: ComponentRegistry;
	/**
	 * Called when a row action (DataTable `action:` item) or a batch action fails: failure of the
	 * action type (an HTTP error, a `{placeholder}` of its url that has no value in the row). Use it to tell the
	 * user (e.g. a toast). Independent of the notifier: it is called in addition to it.
	 */
	onActionError?: (error: Error, info: ActionErrorInfo) => void;
	/**
	 * Decides whether a failed `$sources` load raises the "Could not load the data: ..." notification. Return `false`
	 * when the page already tells the user (its own alert for that source); default (prop absent) and `true`: notify.
	 *
	 * Asked once per failure that would be notified: a source that keeps failing with the same message is asked once, until it answers again
	 * or the user asks again (`$refresh` / `RefreshButton` / an action's `reloadSources`: a retry that fails is announced even with the same message).
	 * Covers the first load, the later loads of a source (its type's polling, a changed `params` value) and those retries (the action itself does not wait for its reload).
	 * The trigger the callback receives is `'initial'` until the source answered once, then `'poll'` (historical name: the source type owns polling, so it also covers a changed value or a retry).
	 *
	 * Never hides a failure from the page: whatever you return, `$ctx.$sourceErrors.<source>` holds
	 * `{ message, status? }` until that source loads again, and development logs once per source that the
	 * notification was skipped. A callback that throws, returns a non-boolean or is not a function is reported
	 * (development) and the failure is notified.
	 */
	shouldNotifyLoadFailure?: ShouldNotifyLoadFailure;
	/**
	 * Backstop fallback for a hand-authored `ComponentRegistryEntry` using bare `React.lazy`
	 * with no `Suspense` ancestor of its own. Generated `@registryLazy` entries never reach
	 * this - they wrap their own output in `LazyBoundary` (see engine/LazyBoundary.tsx), which
	 * has its own fallback and warning. Pass `null` explicitly to opt into no visible fallback
	 * without a console warning.
	 */
	suspenseFallback?: React.ReactNode;
	/**
	 * Opens the page in a chosen state, for a host that shows scenarios (a dialog already open, a step of a flow): a name that is a
	 * `$vars` key replaces that variable's initial value; any other name is seeded as an action result, what `visible: $dialog` reads.
	 * Applied once, when the page mounts. The page is otherwise the real one. Development tooling: a production host does not pass it.
	 */
	scenarioState?: Record<string, unknown>;
	/**
	 * The host's source types, by the name a `$sources` entry writes as `$type`. An entry is read by its type (request, storage, polling, cache:
	 * all the type's business). An entry without `$type` fails loud (it is not read). Pass the same object to the compile step so the entries are checked.
	 */
	sourceTypes?: SourceTypes;
	/**
	 * The host's action types, by the name a `$actions` or `$queries` entry writes as `$type`. A typed entry is executed by its type (request, url grammar,
	 * what is sent). An entry without `$type` and with a `url` fails loud; one without a url (`resultKey`, `clear`: page state such as a dialog) stays valid. Pass the same
	 * object to the compile step so the entries are checked.
	 */
	actionTypes?: ActionTypes;
}

// Renders only while nothing was passed for `suspenseFallback` - warns once per mount so a
// blank loading state is never silent (vs. an explicit `null`). Only reachable by a
// hand-authored lazy entry with no Suspense ancestor of its own - see prop doc above.
function SuspenseFallbackNotConfiguredWarning(): null {
	React.useEffect(() => {
		devWarn(
			'[GenericPageRunner] A lazily-loaded component is fetching its chunk and no `suspenseFallback` prop was passed - rendering nothing visible. ' +
				'Pass `suspenseFallback` to show a loading state, or pass `null` explicitly to silence this warning.'
		);
	}, []);
	return null;
}

/**
 * Remounts the page when its identity changes, so vars, source data and action
 * feedback never leak from one page or entity to the next:
 * - a route param changes (/workers/001 -> /workers/002);
 * - the document changes (a host that keeps ONE element mounted and swaps `yamlText` / `compiled`,
 *   e.g. /jobs/new -> /jobs, where both routes have no params).
 * The same document re-rendered (identical `yamlText`, polling, re-render of the host) never remounts.
 */
export function GenericPageRunner(props: GenericPageRunnerProps) {
	const routeParams = useParams();
	const { yamlText, compiled, pageKey } = props;
	// Document text itself rather than a hash: no collision can leave a stale page mounted, and equal strings compare cheaply.
	const documentIdentity = useMemo(() => {
		if (pageKey !== undefined) {
			return `key:${pageKey}`;
		}
		if (compiled) {
			return `compiled:${compiled.sourcePath ?? ''}:${JSON.stringify(compiled.doc)}`;
		}
		return `yaml:${yamlText ?? ''}`;
	}, [yamlText, compiled, pageKey]);
	return <PageRunner key={`${JSON.stringify(routeParams)}|${documentIdentity}`} {...props} />;
}

function PageRunner({
	yamlText,
	compiled,
	registry,
	onActionError,
	shouldNotifyLoadFailure,
	suspenseFallback,
	scenarioState,
	sourceTypes,
	actionTypes,
}: GenericPageRunnerProps) {
	const doc = useMemo(() => {
		if (!compiled && !yamlText) {
			throw new Error('[GenericPageRunner] Either `yamlText` or `compiled` must be provided.');
		}
		if (compiled) {
			if (compiled.formatVersion !== COMPILED_DSL_FORMAT_VERSION) {
				throw new Error(
					`[GenericPageRunner] Compiled DSL artifact has formatVersion ${compiled.formatVersion}, ` +
						`but this runtime expects ${COMPILED_DSL_FORMAT_VERSION}. Recompile with a matching dsl-renderer version.`
				);
			}
			const currentFingerprint = computeRegistryFingerprint(registry);
			if (compiled.registryFingerprint !== currentFingerprint) {
				console.warn(
					`[GenericPageRunner] Compiled DSL artifact${compiled.sourcePath ? ` (${compiled.sourcePath})` : ''} ` +
						`was compiled against a different component registry (fingerprint ${compiled.registryFingerprint} ` +
						`vs current ${currentFingerprint}). Rendering anyway - the artifact may be stale. Recompile to clear this warning.`
				);
			}
			return compiled.doc as PageSpec & Record<string, unknown>;
		}
		const parsed = parseYaml(yamlText!);
		// Destructuring a scalar, a list or an empty document further down would fail with an opaque TypeError.
		if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
			const got = parsed === undefined || parsed === null ? 'an empty document' : Array.isArray(parsed) ? 'a list' : `a ${typeof parsed}`;
			throw new Error(
				`[GenericPageRunner] The page YAML must be a mapping with a $type (got ${got}). ` +
					'Check that the file is not empty, commented out, or missing its top-level keys.'
			);
		}
		return parsed as PageSpec & Record<string, unknown>;
	}, [yamlText, compiled, registry]);

	// A removed feature never degrades into a page that silently does less: the key is refused, whatever it holds.
	if ('$brains' in doc) {
		throw new Error(`[GenericPageRunner] ${brainsRemovedProblem().message}`);
	}

	// eslint-disable-next-line @typescript-eslint/no-unused-vars -- $route stripped from spread so it doesn't reach the render tree
	const { $sources, $actions: declaredActions, $queries, $route, $vars: varsDecl, ...pageNode } = doc;
	const node = omitNavKeys(pageNode);
	const $actions = useMemo(() => mergeQueriesIntoActions(declaredActions, $queries), [declaredActions, $queries]);
	// A query is judged as a query (a read type, no lifecycle keys): the actions check below only sees it merged in as an action.
	useEffect(() => {
		// Authoring aid only: a production bundle neither runs it nor carries its messages.
		if (process.env.NODE_ENV !== 'production') {
			const handlerNames = [...Object.keys(declaredActions ?? {}), ...Object.keys($queries ?? {})];
			for (const [name, raw] of Object.entries($queries ?? {})) {
				for (const problem of queryProblems(name, raw, actionTypes, handlerNames)) {
					if (problem.code !== 'action-types-unchecked') {
						devError(`[GenericPageRunner] ${problem.message}`);
					}
				}
			}
		}
	}, [declaredActions, $queries, actionTypes]);
	const [searchParams] = useSearchParams();
	const routeParams = useParams() as Record<string, string>;

	// Action feedback: the host's NotifierProvider when there is one, otherwise an inline banner above the page.
	// Never silent either way.
	const hostNotify = useContext(NotifierContext);
	const banner = useBannerNotifier();
	const notify = hostNotify ?? banner.notify;

	// A scenario name that is a declared $var starts that variable; every other name starts as an action result.
	const declaredVars = varsDecl as Record<string, unknown> | undefined;
	const scenarioVars = useMemo(() => Object.fromEntries(Object.entries(scenarioState ?? {}).filter(([name]) => declaredVars !== undefined && name in declaredVars)), [scenarioState, declaredVars]);
	const scenarioExtras = useMemo(() => Object.fromEntries(Object.entries(scenarioState ?? {}).filter(([name]) => declaredVars === undefined || !(name in declaredVars))), [scenarioState, declaredVars]);
	const { vars, setVar, seedFrom } = useVars(declaredVars === undefined ? undefined : { ...declaredVars, ...scenarioVars });
	// Sources already named in the development message about a failure the host chose not to announce.
	const namedSuppressedSources = useRef(new Set<string>());

	// Every `$sources` entry is read by the host's source type. The state of the source loading lives in useTypedSources; an entry without `$type` fails there.
	const onLoadError = (error: unknown, { source, trigger }: { source: string | undefined; trigger: LoadFailureTrigger }) =>
		reportLoadFailure({ notify, error, source, trigger, shouldNotify: shouldNotifyLoadFailure, namedSources: namedSuppressedSources.current });

	const mountedRef = useRef(true);
	useEffect(() => {
		mountedRef.current = true;
		return () => {
			mountedRef.current = false;
		};
	}, []);

	const typed = useTypedSources({
		sources: ($sources ?? {}) as Record<string, unknown>,
		sourceTypes,
		ctx: { $vars: vars, $route: routeParams },
		searchParams,
		routeParams,
		onLoadError,
	});
	const sourceData = typed.data;
	const sourceErrors = typed.errors;
	const initialLoading = typed.initialLoading;
	const isRefreshing = typed.refreshing;

	// `reloadSources` of an action: the named sources are read again by their type (their subscription restarts). A name that is not a source of the page is a mistake, said once per call.
	// Stable: it is a dependency of every action handler, which must not change identity at each render.
	const sourceNamesRef = useRef<string[]>([]);
	sourceNamesRef.current = Object.keys($sources ?? {});
	const refreshSource = typed.refresh;
	const reloadSources = useCallback(
		(names: readonly string[] | undefined): void => {
			const known = sourceNamesRef.current;
			for (const name of names ?? known) {
				if (!known.includes(name)) {
					devWarn(`[GenericPageRunner] reloadSources names "${name}", which is not a source of this page. Sources: ${known.length > 0 ? known.join(', ') : '(no $sources)'}.`);
					continue;
				}
				// The action does not wait for the reload: its own outcome is already known.
				void refreshSource(name);
			}
		},
		[refreshSource]
	);

	const confirm = useConfirm();
	const { namedHandlers, onAction, onBatchAction, extras, actionPending, actionPendingRows, actionError } = useActionHandlers({
		confirm,
		initialExtras: scenarioExtras,
		notify,
		$actions,
		mountedRef,
		routeParams,
		searchParams,
		reloadSources,
		onActionError,
		actionTypes,
	});

	// `$refresh([source])`, defaulted into RefreshButton.onRefresh (@ctxDefault): the named source (or every source) is read again by its type.
	const refresh = async (source?: string): Promise<void> => {
		const known = Object.keys($sources ?? {});
		if (source !== undefined && !known.includes(source)) {
			notify({
				kind: 'error',
				message: `Cannot refresh unknown source "${source}". This page has: ${known.length > 0 ? known.join(', ') : '(no $sources)'}.`,
			});
			return;
		}
		// Settles once the restarted sources answered (RefreshButton keeps its spinner until then).
		await Promise.all((source === undefined ? known : [source]).map(key => typed.refresh(key)));
	};

	const baseCtx: Record<string, unknown> = {
		...sourceData,
		// Sources whose latest load failed: `{ [source]: { message, status? } }`. Lets a page show its own alert when the host mutes the notification.
		$sourceErrors: sourceErrors,
		$refresh: refresh,
		loading: initialLoading || isRefreshing,
		// True only until the first load finishes: components that default their `loading` from the page (@ctxDefault) read this,
		// so a refetch (filter, page, poll, action reload) keeps showing the previous data instead of a skeleton.
		$initialLoading: initialLoading,
		$refreshing: isRefreshing,
		...extras,
		onAction,
		onBatchAction,
		...namedHandlers,
		$actionPending: actionPending,
		$actionPendingRows: actionPendingRows,
		// Message of the last failure of each action until its next call starts: `$ctx.$actionError.<name>`.
		$actionError: actionError,
		$vars: vars,
		// Writes a page variable: bound fields placed outside a Form edit $vars through it (see the generated bind wrapper).
		$setVar: setVar,
		$route: routeParams,
		// The query string, first value per key: `$urlParam.live` in a node prop (a source `params` entry resolves it itself).
		$urlParam: Object.fromEntries([...searchParams.keys()].map(key => [key, searchParams.get(key)])),
	};

	// `$vars: { payload: $sources.event.exampleText }`: a variable declared with an expression is seeded once, as soon as
	// the expression has a value (see useVars). Runs after every render; it does nothing once everything is seeded.
	useEffect(() => {
		seedFrom(expression => resolveExpressionValue(expression, baseCtx));
	});

	const ctx = baseCtx;

	return (
		<NotifierContext.Provider value={notify}>
			{hostNotify ? null : <ActionBanner items={banner.items} onDismiss={banner.dismiss} />}
			<React.Suspense fallback={suspenseFallback !== undefined ? suspenseFallback : <SuspenseFallbackNotConfiguredWarning />}>
				<DslRenderer node={node as Record<string, unknown>} registry={registry} ctx={ctx} />
			</React.Suspense>
		</NotifierContext.Provider>
	);
}
