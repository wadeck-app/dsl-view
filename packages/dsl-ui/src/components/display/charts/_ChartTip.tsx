import React from 'react';

import { FloatingTip } from '../feedback/_FloatingTip.js';

export { FloatingTip };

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
