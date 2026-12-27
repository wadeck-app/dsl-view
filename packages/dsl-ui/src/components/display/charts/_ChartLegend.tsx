import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { ChartSwatch, type SwatchDash, type SwatchShape } from './_ChartSwatch.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';

/** One entry of a `ChartLegend`: a marker and its words. */
export interface ChartLegendEntry {
	/** The words of the entry. */
	text: React.ReactNode;
	/** Any CSS colour of the marker. Without it the entry has no marker. */
	color?: string;
	/** The marker the charts of dsl-ui draw (`ChartSwatch`): bar, area, line, dot or range. @default 'bar' */
	shape?: SwatchShape;
	/** `line` marker only: dashed or dotted instead of solid (a series drawn with `strokeDasharray`). Another shape reports it and keeps its own look. */
	dash?: SwatchDash;
	/** A marker of several colours side by side (a series that changes colour). It replaces `color`; the entry then has a marker without `color`. */
	colors?: string[];
	/** A hint in the dsl-ui tooltip (hover, or keyboard focus on the entry): what must be read goes in `text`. */
	title?: string;
}

function markerOf(item: ChartLegendEntry): React.ReactNode {
	const shape = item.shape ?? 'bar';
	if (item.dash !== undefined && shape !== 'line') {
		reportAuthoringMistake(`[ChartLegend] entry "${String(item.text)}": dash only applies to shape "line" (shape is "${shape}"); the marker keeps its own look.`);
	}
	if (item.colors !== undefined && item.colors.length > 0) {
		return <ChartSwatch shape={shape} color={item.colors[0]!} colors={item.colors} />;
	}
	if (item.color === undefined) {
		return null;
	}
	return <ChartSwatch shape={shape} color={item.color} {...(shape === 'line' && item.dash !== undefined ? { dash: item.dash } : {})} />;
}

/**
 * The list under a chart. It owns its entries (data, not children), so an entry cannot be placed outside a legend: each one is drawn with the marker of the
 * charts of dsl-ui (`ChartSwatch`).
 */
export function ChartLegend({ items, className = '', label }: { items: ChartLegendEntry[]; className?: string; label?: string }) {
	return (
		<ul aria-label={label} className={`m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-muted ${className}`.trim()}>
			{items.map((item, i) => {
				const body = (
					<>
						{markerOf(item)}
						{item.text}
					</>
				);
				return (
					<li key={i} className="inline-flex items-center gap-1.5">
						{item.title !== undefined ? (
							<Tooltip content={item.title} className="items-center gap-1.5">
								<span className="inline-flex items-center gap-1.5">{body}</span>
							</Tooltip>
						) : (
							body
						)}
					</li>
				);
			})}
		</ul>
	);
}
