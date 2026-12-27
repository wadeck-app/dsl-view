import React from 'react';

import { devWarn } from '../engine/warnings/devMode.js';

// Renders only while nothing was passed for `suspenseFallback` - warns once per mount so a
// blank loading state is never silent (vs. an explicit `null`). Only reachable by a
// hand-authored lazy entry with no Suspense ancestor of its own - see prop doc on GenericPageRunnerProps.
export function SuspenseFallbackNotConfiguredWarning(): null {
	React.useEffect(() => {
		devWarn(
			'[GenericPageRunner] A lazily-loaded component is fetching its chunk and no `suspenseFallback` prop was passed - rendering nothing visible. ' +
				'Pass `suspenseFallback` to show a loading state, or pass `null` explicitly to silence this warning.'
		);
	}, []);
	return null;
}
