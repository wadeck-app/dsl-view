import React from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/devDiagnostics.js';
import { CHART_EMPTY_STATE } from './_chartStates.js';
import { ChartFrame, useChartHover } from './ChartFrame.js';
import { Skeleton } from './Skeleton.js';

// A literal union on purpose (the schema generator reads each file alone); HeatGrid.test checks every name is a Badge variant.
export type HeatGridHue = 'primary' | 'success' | 'warning' | 'danger';

/**
 * One cell of a heat grid. Field names are the defaults of `rowKey`, `columnKey` and `valueKey`. A later record for
 * the same row and column replaces the earlier one.
 */
export type HeatGridRecord = {
	row: string;
	column: string;
	/** Drives the shade: 0 or less is not shaded, `max` is the darkest. A record without a usable value is shown without a shade and reported. */
	value: number;
	/** Text in the cell. Default `String(value)`. */
	text?: string;
	/** Small text after `text`. */
	note?: string;
	/** Colour family of the shade. Default `primary`. The hue is decoration: what it means must also be in `text`, `note` or `title`. */
	hue?: HeatGridHue;
	/** Tooltip of the cell, opened by the pointer and by the keyboard focus (the cell is then a focus stop). */
	title?: string;
};

/** The data a container hands to `HeatGrid`. */
export type HeatGridData = HeatGridRecord[];

/** Header of a row or a column, to fix the order or to add a label. Same shape as a `DataTable` column (`key`, `label`). */
export interface HeatGridHeader {
	/** The value of `rowKey` or `columnKey` it stands for. */
	key: string;
	/** Default: the key. */
	label?: string;
	/** Small text after the label. */
	note?: string;
	/** Tooltip of the header, opened by the pointer and by the keyboard focus. */
	title?: string;
	/** Shades the header and the unshaded cells of the line (a weekend, a closed period). The shade is only a look: say it in the `label` or the `note` ("closed"). */
	muted?: boolean;
}

export interface HeatGridProps {
	/**
	 * One record per cell. `undefined` is "still loading" and shows a skeleton; an empty array shows `emptyMessage`.
	 * A pair of row and column without a record is an empty cell. A record that cannot be placed is skipped and the cause is reported.
	 */
	data: ReadonlyArray<Record<string, unknown>> | undefined;
	/** Field that names the row of a record. @default 'row' */
	rowKey?: string;
	/** Field that names the column of a record. @default 'column' */
	columnKey?: string;
	/** Field that holds the value of the cell: a number, or a text that is a number. @default 'value' */
	valueKey?: string;
	/** Columns in display order, with labels. Default: the columns of the records in order of first appearance. */
	columns?: HeatGridHeader[];
	/** Rows in display order, with labels. Default: the rows of the records in order of first appearance. */
	rows?: HeatGridHeader[];
	/** Value of the darkest shade. Default: the largest finite value. */
	max?: number;
	/** Opacity percent of the lightest shade, for a value just above 0. Kept between 0 and the darkest shade (45). @default 15 */
	minShade?: number;
	/** Text of the top-left corner cell. */
	cornerLabel?: string;
	/** Accessible name of the table. */
	ariaLabel?: string;
	/** @default 'No data' */
	emptyMessage?: string;
}

// @formatter:off
const HUE: Record<HeatGridHue, string> = {
	primary: 'var(--color-primary-solid)',
	success: 'var(--color-success)',
	warning: 'var(--color-warning)',
	danger:  'var(--color-danger)',
};
const FOCUS_RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';
// @formatter:on

/** The hue names at run time, from the table above. */
export const HEAT_GRID_HUES = Object.keys(HUE) as HeatGridHue[];

/**
 * The darkest shade, in percent of the hue over the surface. The text of a cell stays `text-content`: above this the ink would not reach 4.5:1 on every
 * hue in both themes (the dark success and warning are the limit: 46%). `HeatGrid.test` computes the ratio from `theme.css` and fails when a theme changes it.
 */
export const HEAT_MAX_SHADE = 45;

/** The background of a cell: `hue` mixed into transparent, from `minShade` percent (value just above 0) to `HEAT_MAX_SHADE` percent (value `max`). Undefined when there is nothing to shade. */
export function heatShade(value: number, max: number, hue: HeatGridHue = 'primary', minShade = 15): string | undefined {
	if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(max) || max <= 0) {
		return undefined;
	}
	const low = Math.min(HEAT_MAX_SHADE, Math.max(0, Number.isFinite(minShade) ? minShade : 15));
	const pct = Math.round(low + Math.min(1, value / max) * (HEAT_MAX_SHADE - low));
	return `color-mix(in srgb, ${HUE[hue] ?? HUE.primary} ${pct}%, transparent)`;
}

interface Cell {
	value: number | undefined;
	text: string;
	note: string | undefined;
	hue: HeatGridHue | undefined;
	title: string | undefined;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
const isHue = (v: unknown): v is HeatGridHue => typeof v === 'string' && Object.prototype.hasOwnProperty.call(HUE, v);
const received = (v: unknown): string => JSON.stringify(v) ?? String(v);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function numberOf(v: unknown): number | undefined {
	if (typeof v === 'number') {
		return Number.isFinite(v) ? v : undefined;
	}
	if (typeof v === 'string' && v.trim() !== '') {
		const n = Number(v);
		return Number.isFinite(n) ? n : undefined;
	}
	return undefined;
}

/** The headers it can use: objects with a text key, the first one of a repeated key. What it drops is reported. */
function usableHeaders(headers: unknown, which: 'rows' | 'columns'): HeatGridHeader[] | undefined {
	if (headers === undefined) {
		return undefined;
	}
	if (!Array.isArray(headers)) {
		reportAuthoringMistakeByKey(`HeatGrid.${which}`, () => `HeatGrid: ${which} must be a list of { key, label } objects, received ${received(headers)}; they are taken from the records.`);
		return undefined;
	}
	const seen = new Set<string>();
	const kept: HeatGridHeader[] = [];
	let dropped = 0;
	for (const h of headers) {
		if (!isRecord(h) || typeof h.key !== 'string' || seen.has(h.key)) {
			dropped += 1;
			continue;
		}
		seen.add(h.key);
		kept.push(h as unknown as HeatGridHeader);
	}
	if (dropped > 0) {
		reportAuthoringMistakeByKey(`HeatGrid.${which}.entries`, () => `HeatGrid: ${dropped} of ${headers.length} ${which} are dropped: each needs an object with a text "key", and a key can appear once.`);
	}
	return kept;
}

/**
 * A table of cells shaded by value: rows and columns with labels, one hue family per cell. It draws what it is given:
 * the caller maps its records and formats every text. The value is always written in the cell, the shade only helps to scan.
 * A cell or a header with a `title` is a focus stop and opens the tooltip of the other charts. Not in the YAML registry: its data is an array of records.
 */
export function HeatGrid({
	data,
	rowKey = 'row',
	columnKey = 'column',
	valueKey = 'value',
	columns,
	rows,
	max,
	minShade = 15,
	cornerLabel = '',
	ariaLabel = 'Values by row and column',
	emptyMessage = 'No data',
}: HeatGridProps) {
	const hover = useChartHover();
	if (data === undefined) {
		return <Skeleton variant="block" height="10rem" />;
	}
	if (!Array.isArray(data)) {
		reportAuthoringMistakeByKey('HeatGrid.data', () => `HeatGrid: data must be a list of records (or undefined while loading), received ${received(data)}.`);
		return <div className={`${CHART_EMPTY_STATE} min-h-32`}>{emptyMessage}</div>;
	}
	const cells = new Map<string, Cell>();
	const seenRows: string[] = [];
	const seenColumns: string[] = [];
	let skipped = 0;
	let firstSkip: string | undefined;
	let unusable = 0;
	let firstUnusable: string | undefined;
	let unknownHue: string | undefined;
	data.forEach((r, index) => {
		if (!isRecord(r)) {
			skipped += 1;
			firstSkip ??= `record ${index} is ${received(r)}, not an object`;
			return;
		}
		if (r[rowKey] === undefined || r[rowKey] === null || r[columnKey] === undefined || r[columnKey] === null) {
			skipped += 1;
			firstSkip ??= `record ${index} has no "${r[rowKey] === undefined || r[rowKey] === null ? rowKey : columnKey}" (rowKey="${rowKey}", columnKey="${columnKey}"; its fields are ${Object.keys(r).map(k => `"${k}"`).join(', ') || 'none'})`;
			return;
		}
		const row = String(r[rowKey]);
		const column = String(r[columnKey]);
		const value = numberOf(r[valueKey]);
		if (value === undefined) {
			unusable += 1;
			firstUnusable ??= `record ${index} has ${received(r[valueKey])} in "${valueKey}" (valueKey="${valueKey}")`;
		}
		if (r.hue !== undefined && !isHue(r.hue)) {
			unknownHue ??= received(r.hue);
		}
		if (!seenRows.includes(row)) {
			seenRows.push(row);
		}
		if (!seenColumns.includes(column)) {
			seenColumns.push(column);
		}
		cells.set(JSON.stringify([row, column]), {
			value,
			text: str(r.text) ?? (value === undefined ? '' : String(r[valueKey])),
			note: str(r.note),
			hue: isHue(r.hue) ? r.hue : undefined,
			title: str(r.title),
		});
	});
	if (skipped > 0) {
		reportAuthoringMistakeByKey('HeatGrid.records', () => `HeatGrid: ${skipped} of ${data.length} records are not drawn, first: ${firstSkip}.`);
	}
	if (unusable > 0) {
		reportAuthoringMistakeByKey('HeatGrid.value', () => `HeatGrid: ${unusable} cells have no usable value and are drawn without a shade, first: ${firstUnusable}. A value is a number or a text that is a number.`);
	}
	if (unknownHue !== undefined) {
		reportAuthoringMistakeByKey('HeatGrid.hue', () => `HeatGrid: unknown hue ${unknownHue}; use ${HEAT_GRID_HUES.map(h => `"${h}"`).join(', ')}. The cell uses "primary".`);
	}
	if (cells.size === 0) {
		return <div className={`${CHART_EMPTY_STATE} min-h-32`}>{emptyMessage}</div>;
	}
	const rowHeaders: HeatGridHeader[] = usableHeaders(rows, 'rows') ?? seenRows.map(key => ({ key }));
	const columnHeaders: HeatGridHeader[] = usableHeaders(columns, 'columns') ?? seenColumns.map(key => ({ key }));
	const shadeMin = typeof minShade === 'number' && Number.isFinite(minShade) ? minShade : 15;
	if (shadeMin !== minShade) {
		reportAuthoringMistakeByKey('HeatGrid.minShade', () => `HeatGrid: minShade must be a finite number, received ${received(minShade)}; using 15.`);
	}
	const top = max !== undefined && Number.isFinite(max) ? max : Math.max(0, ...Array.from(cells.values()).flatMap(c => (c.value === undefined ? [] : [c.value])));
	if (max !== undefined && !Number.isFinite(max)) {
		reportAuthoringMistakeByKey('HeatGrid.max', () => `HeatGrid: max must be a finite number, received ${received(max)}; using the largest value.`);
	}
	// A header or a cell with a title is a focus stop that opens the shared tooltip, with the id of the tooltip as its description.
	let stop = 0;
	const tipProps = (title: string | undefined, lines: string[]) => {
		if (title === undefined) {
			return {};
		}
		const index = stop++;
		return { tabIndex: 0, 'aria-describedby': hover.tipId, ...hover.over(index, [...lines, title]), ...hover.focus(index, [...lines, title]) };
	};
	return (
		<ChartFrame hover={hover} className="relative overflow-x-auto">
			<table aria-label={ariaLabel} className="border-collapse text-xs text-content">
				<thead>
					<tr>
						<th scope="col" className="px-2 py-1 text-left font-normal text-muted">
							{cornerLabel}
						</th>
						{columnHeaders.map(c => (
							<th key={c.key} scope="col" {...tipProps(c.title, [])} className={`px-2 py-1 text-right font-medium ${FOCUS_RING}${c.muted ? ' bg-muted-bg' : ''}`}>
								{c.label ?? c.key}
								{c.note ? <span className="ml-1 font-normal text-muted">{c.note}</span> : null}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rowHeaders.map(r => (
						<tr key={r.key}>
							<th scope="row" {...tipProps(r.title, [])} className={`whitespace-nowrap px-2 py-1 text-left font-medium ${FOCUS_RING}${r.muted ? ' bg-muted-bg' : ''}`}>
								{r.label ?? r.key}
								{r.note ? <span className="ml-1 font-normal text-muted">{r.note}</span> : null}
							</th>
							{columnHeaders.map(c => {
								const cell = cells.get(JSON.stringify([r.key, c.key]));
								const shade = cell && cell.value !== undefined ? heatShade(cell.value, top, cell.hue, shadeMin) : undefined;
								return (
									<td
										key={c.key}
										{...tipProps(cell?.title, [`${r.label ?? r.key} / ${c.label ?? c.key}`])}
										data-shaded={shade ? 'true' : 'false'}
										style={shade ? { background: shade } : undefined}
										className={`border border-border px-2 py-1 text-right tabular-nums ${FOCUS_RING}${!shade && (c.muted || r.muted) ? ' bg-muted-bg' : ''}`}
									>
										{cell ? (
											<>
												<strong className="font-medium">{cell.text}</strong>
												{cell.note ? <span className="ml-1 text-muted">{cell.note}</span> : null}
											</>
										) : null}
									</td>
								);
							})}
						</tr>
					))}
				</tbody>
			</table>
		</ChartFrame>
	);
}
