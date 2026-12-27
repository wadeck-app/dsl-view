import React from 'react';
import { createPortal } from 'react-dom';

import { FLOATING_TOOLTIP, portalHost } from './_tooltipCard.js';

/** A tooltip card at a viewport position, in a portal so no ancestor clips it; it hangs to the left of the pointer in the right half of the window. */
export function FloatingTip({ x, y, id, host = null, children }: { x: number; y: number; id?: string; host?: Element | null; children: React.ReactNode }) {
	if (typeof document === 'undefined') {
		return null;
	}
	const flip = typeof window !== 'undefined' && x > window.innerWidth / 2;
	return createPortal(
		<div
			id={id}
			role="tooltip"
			// Viewport position computed from the pointer: the only inline style.
			style={{ left: x + (flip ? -14 : 14), top: y + 14, transform: flip ? 'translateX(-100%)' : undefined }}
			className={`${FLOATING_TOOLTIP} py-1`}
		>
			{children}
		</div>,
		portalHost(host)
	);
}
