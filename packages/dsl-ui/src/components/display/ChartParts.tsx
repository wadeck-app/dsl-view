import React from 'react';

import { reportAuthoringMistake, reportAuthoringMistakeByKey } from '@dsl-ui/utils/devDiagnostics.js';
import { ChartSwatch, type SwatchDash, type SwatchShape } from './_ChartSwatch.js';
import { Tooltip } from '../overlay/Tooltip.js';

/**
 * The `<svg>` of a chart. A drawing with a `label` is announced to a screen reader (`role="img"`, or `role="group"`
 * for marks that are read one by one). A drawing without a label is decoration (a key, a glyph) and is hidden from it.
 * `decorative` overrides that rule.
 */
export function ChartSvg({
	label,
	role,
	decorative,
	children,
	...rest
}: Omit<React.SVGProps<SVGSVGElement>, 'role' | 'aria-label' | 'aria-hidden'> & { label?: string; role?: 'img' | 'group'; decorative?: boolean; children?: React.ReactNode }) {
	return (
		<svg {...rest} role={role ?? (label !== undefined ? 'img' : undefined)} aria-label={label} aria-hidden={(decorative ?? label === undefined) ? true : undefined}>
			{children}
		</svg>
	);
}

/** A label of an axis. `hot` lights the label of the hovered column; `strong` is a value written above a mark. */
export function ChartAxisText({
	x,
	y,
	anchor = 'middle',
	hot = false,
	strong = false,
	children,
}: {
	x: number;
	y: number;
	anchor?: 'start' | 'middle' | 'end';
	hot?: boolean;
	strong?: boolean;
	children: React.ReactNode;
}) {
	const tone = hot ? 'fill-content font-bold' : strong ? 'fill-content font-semibold' : 'fill-muted';
	return (
		<text x={x} y={y} textAnchor={anchor} className={`text-xs ${tone}`}>
			{children}
		</text>
	);
}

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

/** The invisible rectangle that makes a whole column hoverable, not only its marks. */
export function ChartHitArea({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
	return <rect x={x} y={y} width={width} height={height} fill="transparent" />;
}

/** The band behind the hovered column. */
export function ChartHoverBand({ x, width, top, height }: { x: number; width: number; top: number; height: number }) {
	return <rect x={x} y={top} width={width} height={height} rx={4} className="pointer-events-none fill-primary/10" />;
}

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
