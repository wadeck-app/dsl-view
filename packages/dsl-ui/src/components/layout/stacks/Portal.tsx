import type React from 'react';
import { createPortal } from 'react-dom';

export interface PortalProps {
	/** The element the children are drawn into (a slot another component mounted, often held in state so it is `null` until mounted). `null` draws nothing. */
	container: HTMLElement | null;
	children: React.ReactNode;
}

/**
 * Draws its children inside another element of the page, keeping their React context and events (a header slot, a footer a sibling owns).
 * Code only: a YAML page has no element to name. For a floating panel, use `Popover` or `Tooltip`, which place themselves.
 */
export function Portal({ container, children }: PortalProps) {
	return container === null ? null : createPortal(children, container);
}
