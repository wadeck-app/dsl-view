import React from 'react';
import { Skeleton } from './Skeleton.js';

export type HeatGridHue = 'primary' | 'success' | 'warning' | 'danger';

/**
 * One cell of a heat grid. Field names are the defaults of `rowKey`, `columnKey` and `valueKey`. A later record for
 * the same row and column replaces the earlier one.
 */
export type HeatGridRecord = {
    row: string;
    column: string;
    /** Drives the shade: 0 or less is not shaded, `max` is the darkest. A value that is not finite is not shaded. */
    value: number;
    /** Text in the cell. Default `String(value)`. */
    text?: string;
    /** Small text after `text`. */
    note?: string;
    /** Colour family of the shade. Default `primary`. */
    hue?: HeatGridHue;
    /** Native tooltip of the cell. */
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
    /** Native tooltip of the header. */
    title?: string;
    /** Shades the header and the unshaded cells of the line (a weekend, a closed period). */
    muted?: boolean;
}

export interface HeatGridProps {
    /**
     * One record per cell. `undefined` is "still loading" and shows a skeleton; an empty array shows `emptyMessage`.
     * A pair of row and column without a record is an empty cell.
     */
    data: ReadonlyArray<Record<string, unknown>> | undefined;
    /** Field that names the row of a record. @default 'row' */
    rowKey?: string;
    /** Field that names the column of a record. @default 'column' */
    columnKey?: string;
    /** Field that holds the value of the cell. @default 'value' */
    valueKey?: string;
    /** Columns in display order, with labels. Default: the columns of the records in order of first appearance. */
    columns?: HeatGridHeader[];
    /** Rows in display order, with labels. Default: the rows of the records in order of first appearance. */
    rows?: HeatGridHeader[];
    /** Value of the darkest shade. Default: the largest finite value. */
    max?: number;
    /** Opacity percent of the lightest shade, for a value just above 0. @default 15 */
    minShade?: number;
    /** Text of the top-left corner cell. */
    cornerLabel?: string;
    /** Accessible name of the table. */
    ariaLabel?: string;
    /** @default 'No data' */
    emptyMessage?: string;
}

const HUE: Record<HeatGridHue, string> = {
    primary: 'var(--color-primary-solid)',
    success: 'var(--color-success)',
    warning: 'var(--color-warning)',
    danger: 'var(--color-danger)',
};

const emptyStateClass = 'flex min-h-32 items-center justify-center rounded-lg border border-border bg-surface text-sm text-muted';

/** The background of a cell: `hue` mixed into transparent, from `minShade` percent (value just above 0) to 100 percent (value `max`). Undefined when there is nothing to shade. */
export function heatShade(value: number, max: number, hue: HeatGridHue = 'primary', minShade = 15): string | undefined {
    if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(max) || max <= 0) {
        return undefined;
    }
    const low = Math.min(100, Math.max(0, minShade));
    const pct = Math.round(low + Math.min(1, value / max) * (100 - low));
    return `color-mix(in srgb, ${HUE[hue] ?? HUE.primary} ${pct}%, transparent)`;
}

interface Cell {
    value: number;
    text: string;
    note: string | undefined;
    hue: HeatGridHue | undefined;
    title: string | undefined;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v !== '' ? v : undefined);
const isHue = (v: unknown): v is HeatGridHue => typeof v === 'string' && Object.prototype.hasOwnProperty.call(HUE, v);

/**
 * A table of cells shaded by value: rows and columns with labels, one hue family per cell. It draws what it is given:
 * the caller maps its records and formats every text. Not in the YAML registry: its data is an array of records.
 */
export function HeatGrid({ data, rowKey = 'row', columnKey = 'column', valueKey = 'value', columns, rows, max, minShade = 15, cornerLabel = '', ariaLabel = 'Values by row and column', emptyMessage = 'No data' }: HeatGridProps) {
    if (data === undefined) {
        return <Skeleton variant="block" height="10rem" />;
    }
    const cells = new Map<string, Cell>();
    const seenRows: string[] = [];
    const seenColumns: string[] = [];
    for (const r of data) {
        if (r[rowKey] === undefined || r[rowKey] === null || r[columnKey] === undefined || r[columnKey] === null) {
            continue;
        }
        const row = String(r[rowKey]);
        const column = String(r[columnKey]);
        const value = Number(r[valueKey]);
        if (!seenRows.includes(row)) {
            seenRows.push(row);
        }
        if (!seenColumns.includes(column)) {
            seenColumns.push(column);
        }
        cells.set(JSON.stringify([row, column]), { value, text: str(r.text) ?? String(r[valueKey]), note: str(r.note), hue: isHue(r.hue) ? r.hue : undefined, title: str(r.title) });
    }
    if (cells.size === 0) {
        return <div className={emptyStateClass}>{emptyMessage}</div>;
    }
    const rowHeaders: HeatGridHeader[] = rows ?? seenRows.map((key) => ({ key }));
    const columnHeaders: HeatGridHeader[] = columns ?? seenColumns.map((key) => ({ key }));
    const top = max !== undefined && Number.isFinite(max) ? max : Math.max(0, ...Array.from(cells.values()).map((c) => c.value).filter(Number.isFinite));
    return (
        <div className="overflow-x-auto">
            <table aria-label={ariaLabel} className="border-collapse text-xs text-content">
                <thead>
                    <tr>
                        <th scope="col" className="px-2 py-1 text-left font-normal text-muted">{cornerLabel}</th>
                        {columnHeaders.map((c) => (
                            <th key={c.key} scope="col" title={c.title} className={`px-2 py-1 text-right font-medium ${c.muted ? 'bg-muted-bg' : ''}`}>
                                {c.label ?? c.key}
                                {c.note ? <span className="ml-1 font-normal text-muted">{c.note}</span> : null}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rowHeaders.map((r) => (
                        <tr key={r.key}>
                            <th scope="row" title={r.title} className={`whitespace-nowrap px-2 py-1 text-left font-medium ${r.muted ? 'bg-muted-bg' : ''}`}>
                                {r.label ?? r.key}
                                {r.note ? <span className="ml-1 font-normal text-muted">{r.note}</span> : null}
                            </th>
                            {columnHeaders.map((c) => {
                                const cell = cells.get(JSON.stringify([r.key, c.key]));
                                const shade = cell ? heatShade(cell.value, top, cell.hue, minShade) : undefined;
                                return (
                                    <td key={c.key} title={cell?.title} data-shaded={shade ? 'true' : 'false'} style={shade ? { background: shade } : undefined} className={`border border-border px-2 py-1 text-right tabular-nums ${!shade && (c.muted || r.muted) ? 'bg-muted-bg' : ''}`}>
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
        </div>
    );
}
