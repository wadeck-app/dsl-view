import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { useElementWidth } from '@dsl-ui/hooks/useElementWidth.js';
import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { CHART_CARD, CHART_EMPTY_STATE } from './_chartStates.js';
import { seriesColor } from './chartFormat.js';
import { ChartFrame, chartMarkProps, useChartHover } from './ChartFrame.js';
import { ChartAxisText, ChartHitArea, ChartHoverBand, ChartSvg } from './ChartParts.js';
import { iconComponentByName } from '../icons/iconByName.js';
import { Skeleton } from '../feedback/Skeleton.js';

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
	/**
	 * Field that names the status icon drawn before the label of a row: an icon name of the dsl-ui vocabulary (`check`, `x`, `play`...), read from the first record of the row that has one.
	 * An unknown name draws no icon and is reported once. The icon is hidden from a screen reader: give `statusLabelKey` to say it in words. Without it no icon is drawn.
	 */
	statusKey?: string;
	/** Field that holds the words of the status of a row ("Failed"), read like `statusKey`. It is added to the accessible name and to the tooltip of the row, never drawn. */
	statusLabelKey?: string;
	/** Field that holds a longer text for a bar (a cause, a detail). It is written under the line of its span in the tooltip of the row, and in the accessible name of the row. Without it nothing is added. */
	tooltipKey?: string;
	/**
	 * Row selected (its name). Controlled: the host decides, a click only calls `onSelect`. Without `onSelect` the row is tinted and marked `aria-current` but is not a button.
	 * A name that is not a row is reported and selects nothing.
	 */
	selected?: string;
	/** Row selected at the start when `selected` is not given: the component then follows the clicks on its own. */
	defaultSelected?: string;
	/**
	 * Called with the name of the row the user picks (click, Enter or Space). Code-only (not a YAML key). With it each row is a button (`aria-pressed` on the selected one,
	 * arrow keys, Home and End move between rows); without it rows are as before: nothing to press.
	 */
	onSelect?: (row: string) => void;
	/**
	 * A value of the axis (same unit as `min` and `max`) to mark as the present: a thin vertical line named "Now". Drawn only inside [min, max]; outside it,
	 * or when it is not a finite number, nothing is drawn and the cause is reported once.
	 */
	now?: number;
	/**
	 * Most rows shown at once, a positive whole number. Rows past it are hidden behind a "Show N more" button (and "Show fewer" once open), with the count announced.
	 * Default: no cap. A value that is not a positive whole number is reported and every row is shown.
	 */
	maxRows?: number;
	/** Accessible name of the chart. */
	ariaLabel?: string;
	/** @default 'No data' */
	emptyMessage?: string;
}

const TOP = 8;
const TICK_ROOM = 30;
const GAP = 8;
// Room of the status icon (14px) and its gap before the row label.
const ICON_ROOM = 18;
const ICON_SIZE = 14;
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
	tip: string | undefined;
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
	return name.length <= maxChars ? name : `${name.slice(0, Math.max(1, maxChars - 1))}\u2026`;
}

function describeBar(bar: Bar, format: (value: number) => string): string {
	const span = `${bar.outline ? 'Reference ' : ''}${format(bar.start)} to ${format(bar.end)}${bar.danger ? ' (failed)' : ''}`;
	return bar.title ? `${span}: ${bar.title}` : span;
}

/** What a row says about itself for a status or a text key: the key's value when it is a text, `undefined` when it is absent, and the received value when it is something else. */
function textField(v: unknown): { text?: string; wrong?: unknown } {
	if (v === undefined || v === null || v === '') {
		return {};
	}
	return typeof v === 'string' ? { text: v } : { wrong: v };
}

/** A key prop (statusKey...) must be a text; anything else is reported and read as absent. */
function keyName(value: unknown, prop: string): string | undefined {
	if (value === undefined) {
		return undefined;
	}
	if (typeof value === 'string' && value !== '') {
		return value;
	}
	reportAuthoringMistakeByKey(`Gantt.${prop}`, () => `Gantt: ${prop} must be a text (the name of a field), received ${received(value)}; it is ignored.`);
	return undefined;
}

interface RowMeta {
	status: string | undefined;
	statusLabel: string | undefined;
}

/**
 * Horizontal bars on a shared axis: one row per name, each row with one or more spans. A dashed outline (a reference
 * span) sits behind the solid bars of its row. It draws what it is given and knows nothing about the data: the caller
 * maps its records, formats the texts and picks the colours. The axis is a number (timestamps for dates, formatted by `formatValue` and the tick labels).
 * Each row is a focus stop named with its spans, and hovering or focusing it opens the same tooltip as the other charts.
 * With `onSelect` a row is a button (selected row: `selected` or `defaultSelected`); `statusKey` draws a status icon before the label, `tooltipKey` adds a text per span to the tooltip,
 * `now` draws a "Now" line and `maxRows` hides the rows past a count behind a "Show N more" button.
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
	statusKey: statusKeyProp,
	statusLabelKey: statusLabelKeyProp,
	tooltipKey: tooltipKeyProp,
	selected,
	defaultSelected,
	onSelect,
	now,
	maxRows,
	ariaLabel = 'Bars on a shared axis',
	emptyMessage = 'No data',
}: GanttProps) {
	const hover = useChartHover();
	const [ownSelected, setOwnSelected] = React.useState<string | undefined>(defaultSelected);
	const [expanded, setExpanded] = React.useState(false);
	const chartId = React.useId();
	const minWidth = labelWidth + endRoom + AXIS_MIN_ROOM;
	const [frameRef, measured] = useElementWidth({ fallback: DEFAULT_WIDTH, min: minWidth + CARD_CHROME });
	if (data === undefined) {
		return <Skeleton variant="block" height="10rem" />;
	}
	if (!Array.isArray(data)) {
		reportAuthoringMistakeByKey('Gantt.data', () => `Gantt: data must be a list of records (or undefined while loading), received ${received(data)}.`);
		return <div className={`${CHART_EMPTY_STATE} min-h-32`}>{emptyMessage}</div>;
	}
	const statusKey = keyName(statusKeyProp, 'statusKey');
	const statusLabelKey = keyName(statusLabelKeyProp, 'statusLabelKey');
	const tooltipKey = keyName(tooltipKeyProp, 'tooltipKey');
	const rows = new Map<string, Bar[]>();
	const meta = new Map<string, RowMeta>();
	let wrongField: string | undefined;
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
		const tip = tooltipKey === undefined ? {} : textField(r[tooltipKey]);
		if (tip.wrong !== undefined) {
			wrongField ??= `"${tooltipKey}" is not a text, received ${received(tip.wrong)} (tooltipKey="${tooltipKey}"); no tooltip text for that bar`;
		}
		const bar: Bar = { start, end, outline: r.variant === 'outline', danger: r.tone === 'danger', color: text(r.color), endText: text(r.endText), title: text(r.title), tip: tip.text };
		const key = String(name);
		rows.set(key, [...(rows.get(key) ?? []), bar]);
		const status = statusKey === undefined ? {} : textField(r[statusKey]);
		if (status.wrong !== undefined) {
			wrongField ??= `"${statusKey}" is not an icon name, received ${received(status.wrong)} (statusKey="${statusKey}"); no icon for that record`;
		}
		const label = statusLabelKey === undefined ? {} : textField(r[statusLabelKey]);
		if (label.wrong !== undefined) {
			wrongField ??= `"${statusLabelKey}" is not a text, received ${received(label.wrong)} (statusLabelKey="${statusLabelKey}"); no status words for that record`;
		}
		const known = meta.get(key) ?? { status: undefined, statusLabel: undefined };
		meta.set(key, { status: known.status ?? status.text, statusLabel: known.statusLabel ?? label.text });
	});
	if (skipped > 0) {
		reportAuthoringMistakeByKey('Gantt.records', () => `Gantt: ${skipped} of ${data.length} records are not drawn, first is ${firstSkip}.`);
	}
	if (unknownChoice !== undefined) {
		reportAuthoringMistakeByKey('Gantt.choice', () => `Gantt: unknown ${unknownChoice}; the bar is drawn as a default solid bar.`);
	}
	if (wrongField !== undefined) {
		reportAuthoringMistakeByKey('Gantt.field', () => `Gantt: ${wrongField}.`);
	}
	if (rows.size === 0) {
		return <div className={`${CHART_EMPTY_STATE} min-h-32`}>{emptyMessage}</div>;
	}
	const select = typeof onSelect === 'function' ? onSelect : undefined;
	if (onSelect !== undefined && select === undefined) {
		reportAuthoringMistakeByKey('Gantt.onSelect', () => `Gantt: onSelect must be a function (it receives the row name), received ${received(onSelect)}; the rows are not buttons.`);
	}
	const current = selected ?? ownSelected;
	if (current !== undefined && !rows.has(current)) {
		reportAuthoringMistakeByKey('Gantt.selected', () => `Gantt: selected ${JSON.stringify(current)} is not a row (rows: ${Array.from(rows.keys()).join(', ')}); no row is selected.`);
	}
	const choose = (name: string): void => {
		select?.(name);
		if (selected === undefined) {
			setOwnSelected(name);
		}
	};
	const cap = typeof maxRows === 'number' && Number.isInteger(maxRows) && maxRows >= 1 ? maxRows : undefined;
	if (maxRows !== undefined && cap === undefined) {
		reportAuthoringMistakeByKey('Gantt.maxRows', () => `Gantt: maxRows must be a positive whole number, received ${received(maxRows)}; every row is shown.`);
	}
	const capped = cap !== undefined && rows.size > cap;
	const shownRows = capped && !expanded ? Array.from(rows.entries()).slice(0, cap) : Array.from(rows.entries());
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
	const gridBottom = TOP + shownRows.length * rowHeight;
	const height = gridBottom + TICK_ROOM;
	const shownTicks = ticks.filter(t => Number.isFinite(t.value));
	if (shownTicks.length !== ticks.length) {
		reportAuthoringMistakeByKey('Gantt.ticks', () => `Gantt: ${ticks.length - shownTicks.length} of ${ticks.length} ticks have a value that is not a finite number and are not drawn.`);
	}
	const nowValid = now === undefined ? undefined : typeof now === 'number' && Number.isFinite(now) ? now : null;
	if (nowValid === null) {
		reportAuthoringMistakeByKey('Gantt.now', () => `Gantt: now must be a finite number on the axis, received ${received(now)}; no "Now" line is drawn.`);
	}
	const nowInside = nowValid !== undefined && nowValid !== null && nowValid >= axisMin && nowValid <= axisMax ? nowValid : undefined;
	if (nowValid !== undefined && nowValid !== null && nowInside === undefined) {
		reportAuthoringMistakeByKey('Gantt.nowRange', () => `Gantt: now ${nowValid} is outside the axis (${axisMin} to ${axisMax}); no "Now" line is drawn. Move min or max, or leave now out.`);
	}
	let ignoredEndTexts = 0;
	const maxChars = Math.floor((labelWidth - 10 - (statusKey === undefined ? 0 : ICON_ROOM)) / CHAR_WIDTH);
	const onRowKey = (e: React.KeyboardEvent<SVGGElement>, name: string): void => {
		if (e.key === 'Enter' || e.key === ' ') {
			// Space must not scroll the page.
			e.preventDefault();
			choose(name);
			return;
		}
		const list = Array.from(e.currentTarget.parentElement?.children ?? []).filter(el => el.hasAttribute('data-row'));
		const at = list.indexOf(e.currentTarget);
		const target = e.key === 'ArrowDown' ? at + 1 : e.key === 'ArrowUp' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : undefined;
		if (target === undefined) {
			return;
		}
		e.preventDefault();
		(list[Math.min(list.length - 1, Math.max(0, target))] as SVGElement | undefined)?.focus();
	};
	const body = (
		<ChartSvg id={chartId} width={drawnWidth} height={height} label={ariaLabel} role="group" className="max-w-full text-content">
			{shownTicks.map((t, k) => (
				<g key={`${k}:${t.value}`}>
					<line x1={x(t.value)} x2={x(t.value)} y1={TOP} y2={gridBottom} className="stroke-border" />
					<ChartAxisText x={x(t.value)} y={height - 8}>
						{t.label}
					</ChartAxisText>
				</g>
			))}
			{shownRows.map(([name, bars], i) => {
				const top = TOP + i * rowHeight;
				const mid = top + rowHeight / 2;
				const solid = bars.filter(b => !b.outline);
				// The bar that ends last closes the row (the later one on a tie): it carries the end text and the cross.
				const closing = solid.reduce<Bar | undefined>((best, b) => (best === undefined || b.end >= best.end ? b : best), undefined);
				ignoredEndTexts += solid.filter(b => b !== closing && b.endText !== undefined).length;
				const reach = closing === undefined ? undefined : x(closing.end);
				const { status, statusLabel } = meta.get(name) ?? { status: undefined, statusLabel: undefined };
				const named = statusLabel === undefined ? name : `${name} (${statusLabel})`;
				const lines = [named, ...bars.flatMap(b => (b.tip === undefined ? [describeBar(b, formatValue)] : [describeBar(b, formatValue), b.tip]))];
				const spoken = bars.map(b => (b.tip === undefined ? describeBar(b, formatValue) : `${describeBar(b, formatValue)}: ${b.tip}`)).join('; ');
				const StatusIcon = status === undefined ? undefined : iconComponentByName(status, 'Gantt.statusKey');
				const label = fit(name, maxChars);
				const picked = current === name;
				const stop = hover.stop(i, lines);
				const mark = chartMarkProps({ label: `${named}: ${spoken}`, focusable: true });
				const buttonProps =
					select === undefined
						? { 'aria-current': picked ? ('true' as const) : undefined }
						: { role: 'button' as const, 'aria-pressed': picked, onClick: () => choose(name), onKeyDown: (e: React.KeyboardEvent<SVGGElement>) => onRowKey(e, name), className: `cursor-pointer ${mark.className ?? ''}`.trim() };
				return (
					<g key={name} data-row={name} {...stop} {...mark} {...buttonProps}>
						{picked ? <rect data-selected="true" x={0} y={top} width={drawnWidth} height={rowHeight} rx={4} className="pointer-events-none fill-primary/15" /> : null}
						{hover.hi === i ? <ChartHoverBand x={0} width={drawnWidth} top={top} height={rowHeight} /> : null}
						<ChartHitArea x={0} y={top} width={drawnWidth} height={rowHeight} />
						{StatusIcon === undefined ? null : (
							<g data-mark="status" aria-hidden="true" className="text-content" transform={`translate(${Math.max(0, labelWidth - 10 - label.length * CHAR_WIDTH - ICON_ROOM)} ${mid - ICON_SIZE / 2})`}>
								<StatusIcon className="h-3.5 w-3.5" />
							</g>
						)}
						<ChartAxisText x={labelWidth - 10} y={mid + 4} anchor="end" strong>
							{label}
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
			{nowInside === undefined ? null : (
				<g data-mark="now" role="img" aria-label="Now" className="pointer-events-none">
					<line x1={x(nowInside)} x2={x(nowInside)} y1={TOP} y2={gridBottom} strokeWidth={1.5} className="stroke-primary" />
				</g>
			)}
		</ChartSvg>
	);
	if (ignoredEndTexts > 0) {
		reportAuthoringMistakeByKey('Gantt.endText', () => `Gantt: ${ignoredEndTexts} endText values are not drawn: only the solid bar that ends last in a row writes its endText.`);
	}
	const hidden = rows.size - (cap ?? rows.size);
	return (
		<ChartFrame
			hover={hover}
			frameRef={frameRef}
			className="relative w-full"
			legend={
				capped ? (
					<div className="mt-1 flex items-center gap-2">
						<Button variant="ghost" size="xs" aria-expanded={expanded} aria-controls={chartId} onClick={() => setExpanded(open => !open)}>
							{expanded ? 'Show fewer' : `Show ${hidden} more`}
						</Button>
						<p role="status" className="sr-only">
							{expanded ? `Showing all ${rows.size} rows` : `Showing ${shownRows.length} of ${rows.size} rows`}
						</p>
					</div>
				) : undefined
			}
		>
			<div className={`${CHART_CARD} overflow-x-auto`}>{body}</div>
		</ChartFrame>
	);
}
