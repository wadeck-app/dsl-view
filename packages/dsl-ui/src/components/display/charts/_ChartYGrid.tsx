import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

/**
 * Horizontal grid lines from `x1` to `x2` with the label of each, right-aligned at `labelX`. `y` maps a tick to its
 * height and `format` to its label. A tick is a number or any object the chart already holds. Anything but a list of ticks draws nothing and is reported.
 */
export function ChartYGrid<T = number>({
	ticks,
	y,
	x1,
	x2,
	labelX,
	format = String,
	lineClass = 'stroke-border',
	textClass = 'fill-muted text-xs',
}: {
	ticks: T[];
	y: (t: T) => number;
	x1: number;
	x2: number;
	labelX: number;
	format?: (t: T) => string;
	lineClass?: string;
	textClass?: string;
}) {
	if (!Array.isArray(ticks)) {
		reportAuthoringMistakeByKey('ChartYGrid.ticks', () => `ChartYGrid: ticks must be a list, received ${JSON.stringify(ticks) ?? String(ticks)}; no grid is drawn.`);
		return null;
	}
	return (
		<>
			{ticks.map((t, i) => (
				<g key={i} data-tick="">
					<line x1={x1} x2={x2} y1={y(t)} y2={y(t)} className={lineClass} />
					<text x={labelX} y={y(t) + 4} textAnchor="end" className={textClass}>
						{format(t)}
					</text>
				</g>
			))}
		</>
	);
}
