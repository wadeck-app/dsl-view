import React from 'react';
import { getErrorMessage } from '../../errors.js';
import { LazyBoundaryFallback } from './LazyBoundaryFallback.js';

interface LazyErrorBoundaryState {
	error: Error | null;
}

// Scoped per lazily-loaded component (used by @registryLazy-generated entries) so a
// failed or slow chunk load only affects its own slot in the tree, not the whole page.
class LazyErrorBoundary extends React.Component<{ children: React.ReactNode }, LazyErrorBoundaryState> {
	state: LazyErrorBoundaryState = { error: null };

	static getDerivedStateFromError(error: Error): LazyErrorBoundaryState {
		return { error };
	}

	componentDidCatch(error: Error, info: React.ErrorInfo): void {
		console.error('[LazyBoundary] Lazy component chunk failed to load:', error, info.componentStack);
	}

	render(): React.ReactNode {
		if (this.state.error) {
			return (
				<div role="alert">
					<strong>Failed to load component:</strong> {getErrorMessage(this.state.error)}
				</div>
			);
		}
		return this.props.children;
	}
}

/** Suspense + error boundary pair wrapping one lazily-loaded component's own output. */
export function LazyBoundary({ children }: { children: React.ReactNode }): React.ReactElement {
	return (
		<LazyErrorBoundary>
			<React.Suspense fallback={<LazyBoundaryFallback />}>{children}</React.Suspense>
		</LazyErrorBoundary>
	);
}
