import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/devDiagnostics.js';
import { useElementWidth } from '../../hooks/useElementWidth.js';
import { CHART_CARD, CHART_EMPTY_STATE } from './_chartStates.js';
import { seriesColor } from './chartFormat.js';
import { ChartFrame, chartMarkProps, useChartHover } from './ChartFrame.js';
import { ChartAxisText, ChartHitArea, ChartHoverBand, ChartSvg } from './ChartParts.js';
import { Skeleton } from './Skeleton.js';

/**
 * One bar of a Gantt: a span on the shared axis, on the row named `row`. A row can hold several bars.
 * Field names are the defaults of `rowKey`, `startKey` and `endKey`.
 */
export type GanttRecord = {
	row: string;
	start: number;
	end: number;
	/** `outline` draws a dashed outline behind the solid bars of the row (a reference span). Default `solid`. */
	variant?: 'solid' | 'outline';
	/** `danger` paints the bar in the danger colour; on the bar that closes its row it also puts a cross before the end text. Default `default`. */
	tone?: 'default' | 'danger';
	/** Any CSS colour of a solid bar. Without it the bar takes the first colour of the theme palette. */
	color?: string;
	/** Text written after the row, taken from the solid bar that ends last (a duration, a count). Not drawn for an outline bar. */
	endText?: string;
	/** Line of the tooltip and of the accessible name of the row for this bar. */
	title?: string;
};

/** The data a container hands to `Gantt`, with the default field names. */
export type GanttData = GanttRecord[];

export interface GanttProps {
	/**
	 * One record per bar. `undefined` is "still loading" and shows a skeleton; an empty array shows `emptyMessage`.
	 * Rows are listed in the order their first record appears. A record that cannot be drawn is skipped and the cause is reported.
	 */
	data: ReadonlyArray<Record<string, unknown>> | undefined;
	/** Field that names the row of a record. @default 'row' */
	rowKey?: string;
	/** Field that holds the start of the bar on the axis: a number, or a text that is a number. A date is not read: give its timestamp. @default 'start' */
	startKey?: string;
	/** Field that holds the end of the bar on the axis, read like the start. @default 'end' */
	endKey?: string;
	/** Axis start. @default 0 */
	min?: number;
	/** Axis end. Default: the largest bar end, or `min + 1`. */
	max?: number;
	/** Labelled vertical grid lines, as values of the axis. The axis is a number: for dates give timestamps in `value` and write `label` yourself. */
	ticks?: Array<{ value: number; label: string }>;
	/** Writes a value of the axis in the tooltip and the accessible name ("3 s", "Mar 4"). @default String */
	formatValue?: (value: number) => string;
	/** Drawing width in px. Without it the drawing follows the width of its box. */
	width?: number;
	/** Width of the label column in px. @default 160 */
	labelWidth?: number;
	/** Room right of the axis for `endText`, in px. @default 96 */
	endRoom?: number;
	/** Height of one row in px. @default 34 */
	rowHeight?: number;
	/** Accessible name of the chart. */
	ariaLabel?: string;
	/** @default 'No data' */
	emptyMessage?: string;
}

const TOP = 8;
const TICK_ROOM = 30;
const GAP = 8;
const AXIS_MIN_ROOM = 80;
const DEFAULT_WIDTH = 640;
// Padding (p-4, both sides) and border of the card the drawing sits in.
const CARD_CHROME = 34;
// What a character of the row label takes at text-xs, to cut a long name before it runs over the bars.
const CHAR_WIDTH = 6.5;
const DANGER = 'var(--color-danger)';

interface Bar {
	start: number;
	end: number;
	outline: boolean;
	danger: boolean;
	color: string | undefined;
	endText: string | undefined;
	title: string | undefined;
}

const text = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);

/** A number of the axis: a finite number, or a text that is one. `null`, an empty text, a boolean or a list are not read as 0. */
function axisNumber(v: unknown): number | undefined {
	if (typeof v === 'number') {
		return Number.isFinite(v) ? v : undefined;
	}
	if (typeof v === 'string' && v.trim() !== '') {
		const n = Number(v);
		return Number.isFinite(n) ? n : undefined;
	}
	return undefined;
}

const received = (v: unknown): string => (v instanceof Date ? `a Date (${String(v)}; give its timestamp)` : (JSON.stringify(v) ?? String(v)));

function fit(name: string, maxChars: number): string {
	return name.length <= maxChars ? name : `${name.slice(0, Math.max(1, maxChars - 1))}…`;
}

function describeBar(bar: Bar, format: (value: number) => string): string {
	const span = `${bar.outline ? 'Reference ' : ''}${format(bar.start)} to ${format(bar.end)}${bar.danger ? ' (failed)' : ''}`;
	return bar.title ? `${span}: ${bar.title}` : span;
}

/**
 * Horizontal bars on a shared axis: one row per name, each row with one or more spans. A dashed outline (a reference
 * span) sits behind the solid bars of its row. It draws what it is given and knows nothing about the data: the caller
 * maps its records, formats the texts and picks the colours. The axis is a number (timestamps for dates, formatted by `formatValue` and the tick labels).
 * Each row is a focus stop named with its spans, and hovering or focusing it opens the same tooltip as the other charts.
 * The text and the cross after a row come from its closing bar, the solid bar that ends last. Not in the YAML registry: its data is an array of records.
 */
export function Gantt({
	data,
	rowKey = 'row',
	startKey = 'start',
	endKey = 'end',
	min = 0,
	max,
	ticks = [],
	formatValue = String,
	width,
	labelWidth = 160,
	endRoom = 96,
	rowHeight = 34,
	ariaLabel = 'Bars on a shared axis',
	emptyMessage = 'No data',
}: GanttProps) {
	const hover = useChartHover();
	const minWidth = labelWidth + endRoom + AXIS_MIN_ROOM;
	const [frameRef, measured] = useElementWidth({ fallback: DEFAULT_WIDTH, min: minWidth + CARD_CHROME });
	if (data === undefined) {
		return <Skeleton variant="block" height="10rem" />;
	}
	if (!Array.isArray(data)) {
		reportAuthoringMistakeByKey('Gantt.data', () => `Gantt: data must be a list of records (or undefined while loading), received ${received(data)}.`);
		return <div className={`${CHART_EMPTY_STATE} min-h-32`}>{emptyMessage}</div>;
	}
	const rows = new Map<string, Bar[]>();
	let skipped = 0;
	let firstSkip: string | undefined;
	let unknownChoice: string | undefined;
	data.forEach((r, index) => {
		const start = axisNumber(r[startKey]);
		const end = axisNumber(r[endKey]);
		const name = r[rowKey];
		const why =
			name === undefined || name === null || name === ''
				? `"${rowKey}" is missing (rowKey="${rowKey}")`
				: start === undefined
					? `"${startKey}" is not a number, received ${received(r[startKey])} (startKey="${startKey}")`
					: end === undefined
						? `"${endKey}" is not a number, received ${received(r[endKey])} (endKey="${endKey}")`
						: undefined;
		if (why !== undefined || start === undefined || end === undefined) {
			skipped += 1;
			firstSkip ??= `record ${index}: ${why}`;
			return;
		}
		if (r.variant !== undefined && r.variant !== 'solid' && r.variant !== 'outline') {
			unknownChoice ??= `variant ${received(r.variant)} (use "solid" or "outline")`;
		}
		if (r.tone !== undefined && r.tone !== 'default' && r.tone !== 'danger') {
			unknownChoice ??= `tone ${received(r.tone)} (use "default" or "danger")`;
		}
		const bar: Bar = { start, end, outline: r.variant === 'outline', danger: r.tone === 'danger', color: text(r.color), endText: text(r.endText), title: text(r.title) };
		const key = String(name);
		rows.set(key, [...(rows.get(key) ?? []), bar]);
	});
	if (skipped > 0) {
		reportAuthoringMistakeByKey('Gantt.records', () => `Gantt: ${skipped} of ${data.length} records are not drawn, first is ${firstSkip}.`);
	}
	if (unknownChoice !== undefined) {
		reportAuthoringMistakeByKey('Gantt.choice', () => `Gantt: unknown ${unknownChoice}; the bar is drawn as a default solid bar.`);
	}
	if (rows.size === 0) {
		return <div className={`${CHART_EMPTY_STATE} min-h-32`}>{emptyMessage}</div>;
	}
	const axisMin = typeof min === 'number' && Number.isFinite(min) ? min : 0;
	if (min !== axisMin) {
		reportAuthoringMistakeByKey('Gantt.min', () => `Gantt: min must be a finite number, received ${received(min)}; using 0.`);
	}
	const ends = Array.from(rows.values()).flatMap(bars => bars.map(b => b.end));
	const givenMax = max !== undefined && Number.isFinite(max) ? max : undefined;
	if (max !== undefined && givenMax === undefined) {
		reportAuthoringMistakeByKey('Gantt.max', () => `Gantt: max must be a finite number, received ${received(max)}; using the largest bar end.`);
	}
	const axisMax = givenMax ?? Math.max(...ends, axisMin + 1);
	const span = Math.max(axisMax - axisMin, Number.EPSILON);
	const explicitWidth = width !== undefined && Number.isFinite(width) && width > 0 ? width : undefined;
	if (width !== undefined && explicitWidth === undefined) {
		reportAuthoringMistakeByKey('Gantt.width', () => `Gantt: width must be a positive number, received ${received(width)}; the drawing follows its box.`);
	}
	const drawnWidth = explicitWidth ?? Math.max(measured - CARD_CHROME, minWidth);
	if (explicitWidth !== undefined && explicitWidth < minWidth) {
		reportAuthoringMistakeByKey('Gantt.narrow', () => `Gantt: width ${explicitWidth} leaves no room for the bars (labelWidth ${labelWidth} + endRoom ${endRoom} + ${AXIS_MIN_ROOM}); the bars run over the edge. Widen it or reduce labelWidth and endRoom.`);
	}
	const inner = Math.max(AXIS_MIN_ROOM, drawnWidth - labelWidth - endRoom);
	const x = (v: number): number => labelWidth + Math.min(1, Math.max(0, (v - axisMin) / span)) * inner;
	const gridBottom = TOP + rows.size * rowHeight;
	const height = gridBottom + TICK_ROOM;
	const shownTicks = ticks.filter(t => Number.isFinite(t.value));
	if (shownTicks.length !== ticks.length) {
		reportAuthoringMistakeByKey('Gantt.ticks', () => `Gantt: ${ticks.length - shownTicks.length} of ${ticks.length} ticks have a value that is not a finite number and are not drawn.`);
	}
	let ignoredEndTexts = 0;
	const maxChars = Math.floor((labelWidth - 10) / CHAR_WIDTH);
	const body = (
		<ChartSvg width={drawnWidth} height={height} label={ariaLabel} role="group" className="max-w-full text-content">
			{shownTicks.map((t, k) => (
				<g key={`${k}:${t.value}`}>
					<line x1={x(t.value)} x2={x(t.value)} y1={TOP} y2={gridBottom} className="stroke-border" />
					<ChartAxisText x={x(t.value)} y={height - 8}>
						{t.label}
					</ChartAxisText>
				</g>
			))}
			{Array.from(rows.entries()).map(([name, bars], i) => {
				const top = TOP + i * rowHeight;
				const mid = top + rowHeight / 2;
				const solid = bars.filter(b => !b.outline);
				// The bar that ends last closes the row (the later one on a tie): it carries the end text and the cross.
				const closing = solid.reduce<Bar | undefined>((best, b) => (best === undefined || b.end >= best.end ? b : best), undefined);
				ignoredEndTexts += solid.filter(b => b !== closing && b.endText !== undefined).length;
				const reach = closing === undefined ? undefined : x(closing.end);
				const lines = [name, ...bars.map(b => describeBar(b, formatValue))];
				return (
					<g key={name} data-row={name} {...hover.over(i, lines)} {...hover.focus(i, lines)} {...chartMarkProps({ label: `${name}: ${lines.slice(1).join('; ')}`, focusable: true, describedBy: hover.tipId })}>
						{hover.hi === i ? <ChartHoverBand x={0} width={drawnWidth} top={top} height={rowHeight} /> : null}
						<ChartHitArea x={0} y={top} width={drawnWidth} height={rowHeight} />
						<ChartAxisText x={labelWidth - 10} y={mid + 4} anchor="end" strong>
							{fit(name, maxChars)}
						</ChartAxisText>
						{bars
							.filter(b => b.outline)
							.map((b, k) => (
								<rect key={`o${k}`} data-bar="outline" x={x(b.start)} y={top + 3} width={Math.max(2, x(b.end) - x(b.start))} height={rowHeight - 6} rx={3} className="fill-none stroke-muted" strokeDasharray="4 3" />
							))}
						{solid.map((b, k) => (
							<rect key={`s${k}`} data-bar="solid" x={x(b.start)} y={top + 7} width={Math.max(2, x(b.end) - x(b.start))} height={rowHeight - 14} rx={3} fill={b.danger ? DANGER : seriesColor(0, b.color)} />
						))}
						{closing !== undefined && reach !== undefined && closing.danger ? (
							<path data-mark="cross" aria-hidden="true" d={`M${reach + GAP} ${mid - 4} l8 8 m0 -8 l-8 8`} className="stroke-danger" strokeWidth={2} fill="none" />
						) : null}
						{closing?.endText !== undefined && reach !== undefined ? (
							<text x={reach + GAP + (closing.danger ? 16 : 0)} y={mid + 4} className={`text-xs ${closing.danger ? 'fill-danger' : 'fill-content'}`}>
								{closing.endText}
							</text>
						) : null}
					</g>
				);
			})}
		</ChartSvg>
	);
	if (ignoredEndTexts > 0) {
		reportAuthoringMistakeByKey('Gantt.endText', () => `Gantt: ${ignoredEndTexts} endText values are not drawn: only the solid bar that ends last in a row writes its endText.`);
	}
	return (
		<ChartFrame hover={hover} frameRef={frameRef} className="relative w-full">
			<div className={`${CHART_CARD} overflow-x-auto`}>{body}</div>
		</ChartFrame>
	);
}
