import { useContext, useEffect } from 'react';

import { UrlParamContext, useOptionalUrlParam, type UrlParamService } from '@dsl-ui/context/UrlParamContext.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

const DEFAULT_PARAM = 'tab';

export interface TabUrlStateProps {
	/** URL search param holding the selected tab; `tab` when unset. Give each strip of a page its own. */
	urlParam?: string;
	/** false keeps the selection out of the URL. @default true */
	urlState?: boolean;
}

// Strips mounted per URL param, per host service: two on one param overwrite each other's selection.
const mounted = new WeakMap<UrlParamService, Map<string, number>>();

/**
 * Binds the selected tab to the URL. Returns undefined when the selection is not URL state: `urlState: false`, a caller that controls the
 * value and names no `urlParam`, or no UrlParamContext and no `urlParam` (an explicit `urlParam` without the context throws).
 */
export function useTabUrlState(component: string, { urlParam, urlState }: TabUrlStateProps, controlled: boolean): { value: string | null; set: (key: string) => void } | undefined {
	const service = useContext(UrlParamContext);
	const byDefault = !controlled && service !== null ? DEFAULT_PARAM : undefined;
	const param = urlState === false ? undefined : (urlParam ?? byDefault);
	const [value, set] = useOptionalUrlParam(param);

	useEffect(() => {
		if (param === undefined || service === null) {
			return undefined;
		}
		// The host may hand a new service object per URL change: the count is taken off the one it was added to.
		const counts = mounted.get(service) ?? new Map<string, number>();
		mounted.set(service, counts);
		const count = (counts.get(param) ?? 0) + 1;
		counts.set(param, count);
		if (count > 1) {
			reportAuthoringMistake(`[${component}] two tab strips share the URL param "${param}": give each its own "urlParam", or "urlState: false".`);
		}
		return () => {
			counts.set(param, (counts.get(param) ?? 1) - 1);
		};
	}, [component, param, service]);

	return param === undefined ? undefined : { value, set };
}
