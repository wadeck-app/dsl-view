import React from 'react';
import { devWarn } from '../warnings/devMode.js';

// Renders only while the wrapped component's chunk is loading - warns once per mount so a
// blank slot during the fetch is never silent. No prop exists (yet) to opt into a visible
// fallback per @registryLazy component instead - see dsl-renderer-consumer-reference.md.
export function LazyBoundaryFallback(): null {
	React.useEffect(() => {
		devWarn(
			'[LazyBoundary] A @registryLazy component is fetching its chunk - rendering nothing visible in its slot until it resolves.'
		);
	}, []);
	return null;
}
