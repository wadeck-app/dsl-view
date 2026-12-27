import React from 'react';
import {
	Area,
	Bar,
	CartesianGrid,
	ComposedChart,
	DefaultTooltipContent,
	Legend,
	Line,
	Rectangle,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from 'recharts';
import { CHART_CARD, CHART_EMPTY_STATE } from './_chartStates.js';
import { formatXTick, formatYTick, seriesColor, yAxisWidthFor } from './chartFormat.js';
import { FloatingTip } from './_ChartTip.js';
import type { ChartXFormat, ChartYFormat } from './chartFormat.js';
import { AppLink } from '@dsl-ui/components/navigation/AppLink.js';
import { useDateFormat } from '@dsl-ui/dates/DateFormatContext.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { fillClasses, joinClasses } from '@dsl-ui/utils/colors/fillClasses.js';
import { linkTargetProblem } from '@dsl-ui/utils/format/linkTarget.js';

// What a `fill` chart keeps when its parent gives it no usable height (a ResponsiveContainer measuring 0 draws nothing).
const FILL_FALLBACK_HEIGHT = 64;
const DEFAULT_HEIGHT = 300;

// @formatter:off
const compactContainerClass = 'rounded-lg border border-border bg-surface p-2';
// @formatter:on

const TICK_STYLE = { fontSize: 12, fill: 'var(--color-muted)' };
const LEGEND_STYLE = { fontSize: 12, color: 'var(--color-muted)' };

export interface ChartSeriesConfig {
	key: string;
	name: string;
	/** Any CSS colour. Without it the series takes the next colour of the theme palette. */
	color?: string;
	/** @default 'line' */
	type: 'line' | 'bar' | 'area';
	/** @default 'left' */
	yAxisId: 'left' | 'right';
	/**
	 * Bar series only: one url for every bar of the series, each bar becomes a link. An app path (`/runs?status=failed`) or
	 * an `http(s)` url; anything else (`javascript:`, `//host`, a relative path) is reported and the bar stays plain.
	 * `hrefKey` wins when both are set.
	 */
	href?: string;
	/**
	 * Bar series only: name of the row field holding the url of each bar (same rules as `href`). A row where the field is
	 * empty or missing draws a plain, unlinked bar.
	 */
	hrefKey?: string;
	/**
	 * Bar series only: name of the row field holding the accessible name of each linked bar. Without it (or when the row has
	 * none) the name is "<series name>, <x value>: <value>".
	 */
	labelKey?: string;
	/**
	 * Bar series only: a bar whose value is 0 keeps its column and draws a 2px high line in the series colour instead of
	 * nothing. A missing value (null, empty) still draws nothing.
	 * @default false
	 */
	baseline?: boolean;
}

// What recharts hands a custom bar `shape` (only the fields used here).
interface BarShapeProps {
	x?: number;
	y?: number;
	width?: number;
	height?: number;
	fill?: string;
	payload?: Record<string, unknown>;
}

const BASELINE_HEIGHT = 2;

// A link target a chart bar may carry: an app path (single leading "/") or an http(s) url. mailto: is not a place to go from a bar.
function barLinkProblem(href: string): string | null {
	if (/^https?:/i.test(href)) {
		return null;
	}
	return linkTargetProblem(href, false);
}

// The custom shape of a bar series (links and/or baseline), `undefined` when the default bar is all it needs.
function makeBarShape(
	s: ChartSeriesConfig,
	xAxisKey: string,
	formatX: (value: unknown) => string,
): ((props: unknown) => React.ReactElement) | undefined {
	const linked = s.href !== undefined || s.hrefKey !== undefined;
	if (!linked && s.baseline !== true) {
		return undefined;
	}
	return function BarShape(raw: unknown) {
		const props = raw as BarShapeProps;
		const row = props.payload ?? {};
		const value = row[s.key];
		const bar = value === 0 && s.baseline === true
			? <rect x={props.x} y={(props.y ?? 0) - BASELINE_HEIGHT} width={props.width} height={BASELINE_HEIGHT} fill={props.fill} />
			: <Rectangle {...props} />;
		const target: unknown = s.hrefKey !== undefined ? row[s.hrefKey] : s.href;
		if (target === undefined || target === null || target === '') {
			return bar;
		}
		if (typeof target !== 'string') {
			reportAuthoringMistake(`[Chart] series "${s.key}": the link of a bar must be a string, got ${typeof target}; a plain bar is drawn.`);
			return bar;
		}
		const problem = barLinkProblem(target);
		if (problem !== null) {
			reportAuthoringMistake(`[Chart] series "${s.key}": bar link ignored, ${problem}; a plain bar is drawn.`);
			return bar;
		}
		const counts = `${s.name}, ${formatX(row[xAxisKey])}: ${String(value)}`;
		const named = s.labelKey !== undefined ? row[s.labelKey] : undefined;
		const name = typeof named === 'string' && named !== '' ? named : counts;
		const content = (
			<>
				<title>{counts}</title>
				{bar}
			</>
		);
		// An http(s) url is a plain link; an app path goes through the router like every other dsl-ui link (AppLink).
		if (/^https?:/i.test(target)) {
			return <a href={target} aria-label={name}>{content}</a>;
		}
		return <AppLink href={target} aria-label={name}>{content}</AppLink>;
	};
}

export interface ChartProps {
	/** Raw rows from $sources */
	data: unknown[] | undefined;
	/**
	 * Why the chart has nothing to draw (the failure of its source: bind it to the source's error text). A non-empty text replaces the loading
	 * skeleton and the chart with the message, in the danger tone, so a failed source never leaves a skeleton that pulses forever.
	 */
	error?: string;
	/** Text shown when `data` is an empty list. @default 'No data' */
	emptyMessage?: string;
	xAxisKey: string;
	xAxisType: 'time' | 'category';
	/**
	 * How `xAxisType: time` ticks render: date (5 Jan), time (HH:MM) or datetime, in the language, clock and time zone of the date settings
	 * (`DateFormatProvider`; English `en-GB`, local zone by default). Has no effect on a category axis (a console warning says so).
	 * @default 'date'
	 */
	xFormat?: ChartXFormat;
	/**
	 * Y tick labels. `bytes` (default, historical) renders 1753 as "1.7 KB"; use `number` for counts
	 * (1753 -> "1.8K").
	 * @default 'bytes'
	 */
	yFormat?: ChartYFormat;
	/** Suffix appended to every Y tick label, e.g. "%" or " ms". */
	yUnit?: string;
	/**
	 * `sparkline` is the compact widget look: no grid, no axes, no legend, the tooltip is kept.
	 * @default 'default'
	 */
	variant?: 'default' | 'sparkline';
	/** Show the legend. Defaults to true, and to false for `variant: sparkline`. */
	showLegend?: boolean;
	/**
	 * Height in pixels. With `fill` it is only the floor under the room the parent gives (64 unless set).
	 * @default 300
	 */
	height?: number;
	/**
	 * Takes the height its parent gives it (a dashboard tile) instead of a fixed `height`: the plot uses what is left
	 * once any sibling that does not fill has taken its share. The parent needs a definite height, otherwise the chart
	 * stays at its floor (`height`, 64 by default).
	 * @default false
	 */
	fill?: boolean;
	/** Accessible name of the whole chart (a one-sentence summary: "Runs of the week: 4 completed, 1 failed"). The chart becomes a `group` with this name; without it the chart has no role. */
	ariaLabel?: string;
	/**
	 * Name of the row field holding the text of each x tick. `xAxisKey` stays the unique column id, so rows that repeat a label
	 * (T, T, S, S) never merge into one column. A row without the field shows its formatted `xAxisKey` value.
	 */
	xLabelKey?: string;
	/** Name of the row field holding the heading of the tooltip (a full date under a short tick). Without it, or on a row where it is empty, the heading is the tick text. */
	tooltipTitleKey?: string;
	/** Name of the row field holding one note line shown under the values in the tooltip. Nothing is shown on a row where it is empty. */
	tooltipNoteKey?: string;
	/** Draws the y axis. `false` keeps the x labels and the grid and drops the y labels (a compact tile). @default true */
	showYAxis?: boolean;
	/** `all` draws every x label (no automatic skipping, they may overlap on a narrow chart); `auto` lets the chart skip labels that do not fit. @default 'auto' */
	xTickInterval?: 'auto' | 'all';
	/** `false` gives whole-number y ticks only (a count that is at most 1 would otherwise read 0, 0.3, 0.5). @default true */
	yAllowDecimals?: boolean;
	series: ChartSeriesConfig[];
}

/**
 * @registryCategory composite
 * @registryTags chart
 * @registryLazy
 */
export function Chart({
	data,
	error,
	emptyMessage,
	xAxisKey,
	xAxisType,
	xFormat,
	yFormat = 'bytes',
	yUnit,
	variant = 'default',
	showLegend,
	height,
	fill: fillProp = false,
	ariaLabel,
	xLabelKey,
	tooltipTitleKey,
	tooltipNoteKey,
	showYAxis = true,
	xTickInterval = 'auto',
	yAllowDecimals = true,
	series,
}: ChartProps) {
	const dates = useDateFormat();
	// Only the boolean true switches it on: a YAML string like "yes" must not half-apply the layout.
	const fill = fillProp === true;
	// The floor in `fill` mode, the plot height otherwise.
	const sizeHint = height ?? (fill ? FILL_FALLBACK_HEIGHT : DEFAULT_HEIGHT);
	// Fixed: an exact height. Fill: the parent's room, never below the floor.
	const boxStyle = fill ? { minHeight: sizeHint } : { height: sizeHint };
	const hasRightAxis = series.some(s => s.yAxisId === 'right');
	const sparkline = variant === 'sparkline';
	const legend = showLegend ?? !sparkline;
	// The pointer in the viewport (read by the tooltip, which is drawn outside the chart so no card clips it) and the chart's own box.
	const pointer = React.useRef<{ x: number; y: number } | null>(null);
	const hostRef = React.useRef<HTMLDivElement>(null);

	React.useEffect(() => {
		if (xFormat !== undefined && xAxisType !== 'time') {
			reportAuthoringMistake(`[Chart] xFormat "${xFormat}" has no effect with xAxisType "${xAxisType}": use xAxisType: time with real timestamps.`);
		}
	}, [xFormat, xAxisType]);

	React.useEffect(() => {
		for (const s of series) {
			const barOnly = s.href !== undefined || s.hrefKey !== undefined || s.labelKey !== undefined || s.baseline !== undefined;
			if (barOnly && s.type !== 'bar') {
				reportAuthoringMistake(`[Chart] series "${s.key}": href, hrefKey, labelKey and baseline only apply to bar series (type is "${s.type ?? 'line'}"); they are ignored.`);
			}
			if (s.href !== undefined && s.hrefKey !== undefined) {
				reportAuthoringMistake(`[Chart] series "${s.key}" sets both href and hrefKey: hrefKey is used, href is ignored.`);
			}
		}
	}, [series]);

	// A failed source: the cause, in place (a skeleton would pulse forever and say nothing).
	if (typeof error === 'string' && error.trim() !== '') {
		return (
			<div className={joinClasses('flex items-center justify-center rounded-lg border border-danger bg-danger-bg px-3 text-center text-sm text-danger-text', fillClasses(fill))} style={boxStyle} role="alert">
				{error}
			</div>
		);
	}

	// Loading skeleton
	if (data === undefined) {
		return (
			<div
				className={joinClasses('animate-pulse motion-reduce:animate-none rounded-lg bg-bg-secondary', fillClasses(fill))}
				style={boxStyle}
				role="status"
				aria-busy="true"
				aria-label="Loading chart"
			/>
		);
	}

	// Empty state
	if (data.length === 0) {
		return (
			<div
				className={joinClasses(CHART_EMPTY_STATE, fillClasses(fill))}
				style={boxStyle}
			>
				{typeof emptyMessage === 'string' && emptyMessage.trim() !== '' ? emptyMessage : 'No data'}
			</div>
		);
	}

	const rowsData = data as Array<Record<string, unknown> | undefined>;
	const textOf = (row: Record<string, unknown> | undefined, key: string | undefined): string => {
		const value = key === undefined ? undefined : row?.[key];
		return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
	};
	const plainTickX = (value: unknown): string => formatXTick(value, xAxisType, xFormat, dates);
	// The label field wins for a tick; the row is found by position (the category value is not unique when labels repeat).
	const tickX = (value: unknown, index?: number): string => {
		const label = index === undefined ? '' : textOf(rowsData[index], xLabelKey);
		return label !== '' ? label : plainTickX(value);
	};
	const tickY = (value: unknown): string => formatYTick(value, yFormat, yUnit);
	// The tooltip heading carries the full moment when the axis only shows the time of day.
	const tooltipX = (value: unknown): string => formatXTick(value, xAxisType, xFormat === 'time' ? 'datetime' : xFormat, dates);
	// The heading of the tooltip: its own field, else the tick label field, else the full moment.
	const tooltipHeading = (value: unknown, payload?: ReadonlyArray<{ payload?: Record<string, unknown> }>): string => {
		const row = payload?.[0]?.payload;
		const own = textOf(row, tooltipTitleKey);
		if (own !== '') {
			return own;
		}
		const tick = textOf(row, xLabelKey);
		return tick !== '' ? tick : tooltipX(value);
	};
	// The tooltip is drawn in a portal at the pointer: an ancestor with overflow hidden (a card) cannot cut it. Without a pointer (keyboard) it hangs
	// from the top of the chart.
	const tooltipContent = (props: Record<string, any>) => {
		if (props['active'] !== true || !Array.isArray(props['payload']) || props['payload'].length === 0) {
			return null;
		}
		const note = textOf(props['payload'][0]?.payload, tooltipNoteKey);
		const box = hostRef.current?.getBoundingClientRect();
		const at = pointer.current ?? { x: (box?.left ?? 0) + (box?.width ?? 0) / 2, y: box?.top ?? 0 };
		return (
			<FloatingTip x={at.x} y={at.y} host={hostRef.current}>
				<DefaultTooltipContent {...props} contentStyle={{ border: 'none', background: 'transparent', padding: 0 }} />
				{note !== '' && <p style={{ margin: 0, paddingTop: 4, color: 'var(--color-muted)' }}>{note}</p>}
			</FloatingTip>
		);
	};
	// Each y axis is as wide as its labels need, not a fixed 90px that leaves a third of a small chart empty.
	const axisWidth = (axis: 'left' | 'right'): number => {
		const values = series.filter(s => (s.yAxisId ?? 'left') === axis).flatMap(s => rowsData.map(row => Number(row?.[s.key])));
		return yAxisWidthFor(values, v => tickY(v));
	};

	const plot = (
		<ComposedChart data={data as Record<string, unknown>[]} margin={sparkline ? { top: 4, right: 4, bottom: 4, left: 4 } : undefined}>
					{!sparkline && <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />}
					<XAxis dataKey={xAxisKey} hide={sparkline} tickFormatter={tickX} tick={TICK_STYLE} tickLine={false} interval={xTickInterval === 'all' ? 0 : undefined} />
					<YAxis
						yAxisId="left"
						allowDecimals={yAllowDecimals}
						hide={sparkline || !showYAxis}
						width={sparkline ? 0 : axisWidth('left')}
						tickFormatter={tickY}
						tick={TICK_STYLE}
						tickLine={false}
						axisLine={false}
					/>
					{hasRightAxis && (
						<YAxis
							yAxisId="right"
							orientation="right"
							allowDecimals={yAllowDecimals}
							hide={sparkline || !showYAxis}
							width={sparkline ? 0 : axisWidth('left')}
							tickFormatter={tickY}
							tick={TICK_STYLE}
							tickLine={false}
							axisLine={false}
						/>
					)}
					<Tooltip
						formatter={(value: unknown, name: string) => [`${String(value)}${yUnit ?? ''}`, name]}
						labelFormatter={tooltipHeading}
						content={tooltipContent}
					/>
					{legend && <Legend wrapperStyle={LEGEND_STYLE} />}
					{series.map((s, index) => {
						const color = seriesColor(index, s.color);
						const { key, ...restProps } = {
							key: s.key,
							dataKey: s.key,
							name: s.name,
							stroke: color,
							fill: color,
							yAxisId: s.yAxisId ?? 'left',
						};
						if (s.type === 'bar') {
							return <Bar key={key} {...restProps} shape={makeBarShape(s, xAxisKey, tooltipX)} />;
						}
						if (s.type === 'area') {
							return <Area key={key} {...restProps} fillOpacity={0.2} dot={false} />;
						}
						// default: line
						return <Line key={key} {...restProps} dot={false} />;
					})}
				</ComposedChart>
	);

	return (
		<div
			ref={hostRef}
			onPointerMoveCapture={e => {
				pointer.current = { x: e.clientX, y: e.clientY };
			}}
			className={joinClasses(sparkline ? compactContainerClass : CHART_CARD, fill && 'flex flex-col', fillClasses(fill))}
			{...(ariaLabel === undefined ? {} : { role: 'group', 'aria-label': ariaLabel })}
		>
			{fill ? (
				// The plot's own box: it takes what the card leaves (`flex-1 min-h-0`) but never less than the floor, and gives the
				// ResponsiveContainer the definite height it needs to measure (a percentage of an auto-height parent is 0).
				<div className="min-h-0 w-full flex-1" style={{ minHeight: sizeHint }}>
					<ResponsiveContainer width="100%" height="100%">
						{plot}
					</ResponsiveContainer>
				</div>
			) : (
				<ResponsiveContainer width="100%" height={sizeHint}>
					{plot}
				</ResponsiveContainer>
			)}
		</div>
	);
}
