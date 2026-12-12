import React from 'react';
import { createPortal } from 'react-dom';

import { FLOATING_TOOLTIP, portalHost } from './_tooltipCard.js';

/** Where the tooltip sits and what it says. The first line is the title. */
export interface ChartTipData {
	/** Position in the viewport (`clientX` and `clientY` of the pointer, or the corner of the focused mark). */
	x: number;
	y: number;
	lines: string[];
}

/**
 * The tooltip of a chart, drawn in a portal so no chart clips it. It sits in the nearest theme scope of `host` (the body without one), so it wears
 * the palette of the chart. Renders nothing for `null` or no line.
 */
export function ChartTip({ tip, id, host = null }: { tip: ChartTipData | null; id?: string; host?: Element | null }) {
	if (!tip || tip.lines.length === 0) {
		return null;
	}
	return (
		<FloatingTip x={tip.x} y={tip.y} id={id} host={host}>
			{tip.lines.map((line, i) => (
				<div key={i} className={i === 0 ? 'font-medium' : 'text-muted'}>
					{line}
				</div>
			))}
		</FloatingTip>
	);
}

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
