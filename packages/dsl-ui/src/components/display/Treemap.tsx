import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/devDiagnostics.js';
import { useElementWidth } from '../../hooks/useElementWidth.js';
import { CHART_EMPTY_STATE } from './_chartStates.js';
import { seriesColor } from './chartFormat.js';
import { ChartFrame, useChartHover } from './ChartFrame.js';
import { Skeleton } from './Skeleton.js';

/**
 * One box of a treemap. Field names are the defaults of `labelKey` and `valueKey`.
 */
export type TreemapRecord = {
	label: string;
	/** Size of the box. A record whose value is not a positive finite number gets no box and is reported. */
	value: number;
	/** Any CSS colour. Without it the box takes the next colour of the theme palette. The box is that colour tinted over the surface, with the text in the normal ink. */
	color?: string;
	/** Tooltip and accessible name of the box. Default: the label, the formatted value and its share. */
	title?: string;
};

/** The data a container hands to `Treemap`. */
export type TreemapData = TreemapRecord[];

export interface TreemapBox {
	id: string;
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface TreemapProps {
	/**
	 * One record per box. `undefined` is "still loading" and shows a skeleton; an empty array (or no drawable record)
	 * shows `emptyMessage`. The order of the records is the order of the boxes. At most 200 boxes are drawn: the smallest values beyond that are dropped and reported.
	 */
	data: ReadonlyArray<Record<string, unknown>> | undefined;
	/** Field that holds the name of the box. @default 'label' */
	labelKey?: string;
	/** Field that holds the size of the box: a number, or a text that is a number. @default 'value' */
	valueKey?: string;
	/** Drawing width in px. Without it the drawing follows the width of its box. */
	width?: number;
	/** @default 240 */
	height?: number;
	/** Maps a value to the area it gets: it must return a positive finite number (a record whose weight is not is dropped and reported). Default `Math.sqrt`, which keeps small boxes visible next to large ones. */
	weight?: (value: number) => number;
	/** Formats the value written in a box. @default String */
	formatValue?: (value: number) => string;
	/** Label of the box drawn with a heavy outline. Two boxes with the same label are both selected. */
	selected?: string | null;
	/** Makes the boxes buttons. Called with the record on a click, Enter or Space. */
	onRowClick?: (row: Record<string, unknown>) => void;
	/** Accessible name of the chart. */
	ariaLabel?: string;
	/** @default 'No data' */
	emptyMessage?: string;
}

const MAX_BOXES = 200;
const MIN_W = 70;
const MIN_H = 40;
const DEFAULT_WIDTH = 640;
const DEFAULT_HEIGHT = 240;
// The colour fills the box at this opacity over the surface, so the text keeps the normal ink; Treemap.test checks 4.5:1 for every palette colour in both themes.
export const TREEMAP_TINT = 0.35;
// @formatter:off
const FOCUS_RING = 'cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
// @formatter:on

const weightOk = (w: number): boolean => Number.isFinite(w) && w > 0;

/**
 * Splits the rectangle among `items`: the list is cut in two halves of about the same weight, along the longer side,
 * down to one box. The order of the items is kept. An item whose value, or the weight of its value, is not a positive finite number gets no box.
 * The boxes are not squarified: a skewed list gives long thin boxes.
 */
export function layoutTreemap(items: Array<{ id: string; value: number }>, weight: (value: number) => number, x: number, y: number, w: number, h: number): TreemapBox[] {
	const weighted = items.filter(i => Number.isFinite(i.value) && i.value > 0).map(i => ({ id: i.id, weight: weight(i.value) }));
	const rows = weighted.filter(i => weightOk(i.weight));
	if (rows.length === 0) {
		return [];
	}
	// Weights are divided by the largest so that their sum cannot overflow.
	const scale = Math.max(...rows.map(r => r.weight));
	return split(
		rows.map(r => ({ id: r.id, weight: r.weight / scale })),
		x,
		y,
		w,
		h
	);
}

function split(rows: Array<{ id: string; weight: number }>, x: number, y: number, w: number, h: number): TreemapBox[] {
	if (rows.length === 1) {
		return [{ id: rows[0]!.id, x, y, w, h }];
	}
	const total = rows.reduce((s, r) => s + r.weight, 0);
	let acc = 0;
	let cut = 1;
	for (let i = 0; i < rows.length - 1; i++) {
		acc += rows[i]!.weight;
		cut = i + 1;
		if (acc >= total / 2) {
			break;
		}
	}
	const first = rows.slice(0, cut);
	const share = first.reduce((s, r) => s + r.weight, 0) / total;
	const rest = rows.slice(cut);
	return w >= h
		? [...split(first, x, y, w * share, h), ...split(rest, x + w * share, y, w * (1 - share), h)]
		: [...split(first, x, y, w, h * share), ...split(rest, x, y + h * share, w, h * (1 - share))];
}

/** `text` cut with "…" to fit a box `width` wide (about 7 px a letter at the size used in the boxes). Empty when even a few letters do not fit. */
export function fitTreemapLabel(text: string, width: number): string {
	const room = Math.floor((width - 16) / 7);
	return text.length <= room ? text : room <= 3 ? '' : `${text.slice(0, room - 2)}…`;
}

interface Item {
	id: string;
	label: string;
	value: number;
	color: string;
	title: string | undefined;
	row: Record<string, unknown>;
}

const received = (v: unknown): string => JSON.stringify(v) ?? String(v);

function valueOf(v: unknown): number | undefined {
	if (typeof v === 'number') {
		return Number.isFinite(v) ? v : undefined;
	}
	if (typeof v === 'string' && v.trim() !== '') {
		const n = Number(v);
		return Number.isFinite(n) ? n : undefined;
	}
	return undefined;
}

/**
 * Boxes whose area follows `weight(value)`. It draws what it is given: the caller maps its records, formats the values
 * and picks the colours. Hovering or focusing a box opens the tooltip of the other charts (name, value, share). Without `onRowClick` the boxes are
 * decoration for the eye and a list of the same texts is read instead; with it each box is a button. Not in the YAML registry: it takes callbacks only a React caller can give.
 */
export function Treemap({
	data,
	labelKey = 'label',
	valueKey = 'value',
	width,
	height = DEFAULT_HEIGHT,
	weight = Math.sqrt,
	formatValue = String,
	selected = null,
	onRowClick,
	ariaLabel = 'Boxes sized by value',
	emptyMessage = 'No data',
}: TreemapProps) {
	const hover = useChartHover();
	const [frameRef, measured] = useElementWidth({ fallback: DEFAULT_WIDTH, min: MIN_W });
	const drawnHeight = typeof height === 'number' && Number.isFinite(height) && height > 0 ? height : DEFAULT_HEIGHT;
	if (drawnHeight !== height) {
		reportAuthoringMistakeByKey('Treemap.height', () => `Treemap: height must be a positive number, received ${received(height)}; using ${DEFAULT_HEIGHT}.`);
	}
	if (data === undefined) {
		return <Skeleton variant="block" height={`${drawnHeight}px`} />;
	}
	if (!Array.isArray(data)) {
		reportAuthoringMistakeByKey('Treemap.data', () => `Treemap: data must be a list of records (or undefined while loading), received ${received(data)}.`);
		return <div className={`${CHART_EMPTY_STATE} min-h-32`}>{emptyMessage}</div>;
	}
	const explicitWidth = width !== undefined && Number.isFinite(width) && width > 0 ? width : undefined;
	if (width !== undefined && explicitWidth === undefined) {
		reportAuthoringMistakeByKey('Treemap.width', () => `Treemap: width must be a positive number, received ${received(width)}; the drawing follows its box.`);
	}
	const drawnWidth = explicitWidth ?? Math.max(measured, MIN_W);
	let items: Item[] = [];
	let badValue = 0;
	let firstBadValue: string | undefined;
	let badWeight = 0;
	let firstBadWeight: string | undefined;
	data.forEach((row, index) => {
		if (typeof row !== 'object' || row === null) {
			badValue += 1;
			firstBadValue ??= `record ${index} is ${received(row)}, not an object`;
			return;
		}
		const value = valueOf(row[valueKey]);
		if (value === undefined || value <= 0) {
			badValue += 1;
			firstBadValue ??= `record ${index} has ${received(row[valueKey])} in "${valueKey}" (valueKey="${valueKey}")`;
			return;
		}
		if (!weightOk(weight(value))) {
			badWeight += 1;
			firstBadWeight ??= `weight(${value}) is ${received(weight(value))}`;
			return;
		}
		const color = typeof row.color === 'string' && row.color !== '' ? row.color : undefined;
		items.push({ id: String(index), label: String(row[labelKey] ?? ''), value, color: seriesColor(items.length, color), title: typeof row.title === 'string' && row.title !== '' ? row.title : undefined, row });
	});
	if (badValue > 0) {
		reportAuthoringMistakeByKey('Treemap.value', () => `Treemap: ${badValue} of ${data.length} records get no box because their value is not a positive number, first: ${firstBadValue}.`);
	}
	if (badWeight > 0) {
		reportAuthoringMistakeByKey('Treemap.weight', () => `Treemap: ${badWeight} records get no box because weight must return a positive finite number, first: ${firstBadWeight}.`);
	}
	if (items.length > MAX_BOXES) {
		const dropped = items.length - MAX_BOXES;
		reportAuthoringMistakeByKey('Treemap.max', () => `Treemap: ${items.length} boxes are too many to read; the ${dropped} smallest values are not drawn (limit ${MAX_BOXES}). Group the small ones in the data.`);
		const keep = new Set([...items].sort((a, b) => b.value - a.value).slice(0, MAX_BOXES).map(i => i.id));
		items = items.filter(i => keep.has(i.id));
	}
	const byId = new Map(items.map(i => [i.id, i]));
	const boxes = layoutTreemap(items, weight, 0, 0, drawnWidth, drawnHeight);
	if (boxes.length === 0) {
		return <div className={`${CHART_EMPTY_STATE} min-h-32`}>{emptyMessage}</div>;
	}
	const sum = items.reduce((s, i) => s + i.value, 0);
	const linesOf = (item: Item): string[] => (item.title !== undefined ? [item.title] : [item.label, `${formatValue(item.value)} (${Math.round((item.value / sum) * 100)}%)`]);
	const nameOf = (item: Item): string => linesOf(item).join(': ');
	const interactive = onRowClick !== undefined;
	return (
		<ChartFrame hover={hover} frameRef={frameRef} className="relative w-full">
			<svg width={drawnWidth} height={drawnHeight} role={interactive ? 'group' : undefined} aria-label={interactive ? ariaLabel : undefined} aria-hidden={interactive ? undefined : true} className="max-w-full">
				{boxes.map((b, index) => {
					const item = byId.get(b.id)!;
					const on = selected !== null && selected === item.label;
					const lines = linesOf(item);
					const buttonProps = interactive
						? {
								role: 'button' as const,
								tabIndex: 0,
								'aria-label': nameOf(item),
								'aria-pressed': on,
								'aria-describedby': hover.tipId,
								className: FOCUS_RING,
								onClick: () => onRowClick(item.row),
								onKeyDown: (e: React.KeyboardEvent) => {
									if (e.key === 'Enter' || e.key === ' ') {
										e.preventDefault();
										onRowClick(item.row);
									}
								},
								...hover.focus(index, lines),
							}
						: {};
					return (
						<g key={item.id} data-box={item.label} {...hover.over(index, lines)} {...buttonProps}>
							<rect
								x={b.x + 1}
								y={b.y + 1}
								width={Math.max(0, b.w - 2)}
								height={Math.max(0, b.h - 2)}
								rx={4}
								fill={item.color}
								fillOpacity={TREEMAP_TINT}
								stroke={on ? 'var(--color-content)' : item.color}
								strokeWidth={on ? 3 : 1.5}
							/>
							{b.w > MIN_W && b.h > MIN_H ? (
								<>
									<text x={b.x + 8} y={b.y + 20} className="fill-content text-xs font-medium">
										{fitTreemapLabel(item.label, b.w)}
									</text>
									<text x={b.x + 8} y={b.y + 36} className="fill-content text-xs">
										{formatValue(item.value)}
									</text>
								</>
							) : null}
						</g>
					);
				})}
			</svg>
			{interactive ? null : (
				<ul aria-label={ariaLabel} className="sr-only">
					{boxes.map(b => {
						const item = byId.get(b.id)!;
						return (
							<li key={item.id}>
								{nameOf(item)}
								{selected !== null && selected === item.label ? ' (selected)' : ''}
							</li>
						);
					})}
				</ul>
			)}
		</ChartFrame>
	);
}
