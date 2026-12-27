import React, { useMemo } from 'react';
import { useParams } from 'react-router-dom';

import type { CompiledDslArtifact } from './compiledDslArtifact.js';
import type { ComponentRegistry } from './ComponentRegistry.js';
import { PageRunner } from './pageRunner/PageRunner.js';
import type { ShouldNotifyLoadFailure } from './pageRunner/loadFailureNotice.js';
import type { ActionErrorInfo } from './pageRunner/pageRunnerUtils.js';
import type { SourceTypes } from './sourceTypes.js';
import type { ActionTypes } from './actionTypes.js';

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
