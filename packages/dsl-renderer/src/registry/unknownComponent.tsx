import React, { createContext } from 'react';

/**
 * What the host draws for a node whose `$type` is not in the registry. Returns:
 * - an element (or text): drawn instead of the default message, inside the node's error boundary;
 * - `null`: nothing is drawn (the host decided the node is not to be shown);
 * - `undefined`: the host does not handle this type, the default message is drawn.
 *
 * It runs while the page renders: keep it pure and fast. A host that shows a live state (a library still loading) returns an element that
 * reads that state itself and re-renders on its own; the renderer asks again whenever it renders the node, so the real component replaces
 * the placeholder as soon as the registry holds the type.
 */
export type RenderUnknownComponent = (type: string, node: Record<string, unknown>) => React.ReactNode | undefined;

export const UnknownComponentContext = createContext<RenderUnknownComponent | null>(null);

export interface UnknownComponentProviderProps {
	/** The host's drawing of an unknown component type. */
	render: RenderUnknownComponent;
	children?: React.ReactNode;
}

/**
 * Lets the host own how a node of an unregistered type is shown (for a library that is loading, failed to load or is not listed, the real
 * reason instead of a fixed sentence). Without one, the renderer draws `Unknown component type: <type>` as an alert. The renderer knows
 * nothing of why a type is missing; the host does.
 */
export function UnknownComponentProvider({ render, children }: UnknownComponentProviderProps) {
	return <UnknownComponentContext.Provider value={render}>{children}</UnknownComponentContext.Provider>;
}
