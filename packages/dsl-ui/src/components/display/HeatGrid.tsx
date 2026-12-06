import React from 'react';

export type HeatGridHue = 'primary' | 'success' | 'warning' | 'danger';

export interface HeatGridColumn {
    id: string;
    label: string;
    /** Small text after the label. */
    note?: string;
    /** Native tooltip of the column header. */
    title?: string;
    /** Shades the header and every cell of the column (a weekend, a closed period). */
    muted?: boolean;
}

export interface HeatGridCell {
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
}

export interface HeatGridRow {
    id: string;
    label: string;
    note?: string;
    title?: string;
    /** One entry per column, in column order. `null` or a missing entry is an empty cell. */
    cells: Array<HeatGridCell | null>;
}

/** The data a container hands to `HeatGrid`. */
export interface HeatGridData {
    columns: HeatGridColumn[];
    rows: HeatGridRow[];
    /** Value of the darkest shade. Default: the largest finite cell value. */
    max?: number;
}

export interface HeatGridProps extends HeatGridData {
    /** Accessible name of the table. */
    ariaLabel?: string;
    /** Text of the top-left corner cell. Default empty. */
    cornerLabel?: string;
    /** Opacity percent of the lightest shade, for a value just above 0. Default 15. */
    minShade?: number;
    /** Shown instead of the grid when there is no row or no column. */
    emptyText?: string;
}

const HUE: Record<HeatGridHue, string> = {
    primary: 'var(--color-primary-solid)',
    success: 'var(--color-success)',
    warning: 'var(--color-warning)',
    danger: 'var(--color-danger)',
};

/** The background of a cell: `hue` mixed into transparent, from `minShade` percent (value just above 0) to 100 percent (value `max`). Undefined when there is nothing to shade. */
export function heatShade(value: number, max: number, hue: HeatGridHue = 'primary', minShade = 15): string | undefined {
    if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(max) || max <= 0) {
        return undefined;
    }
    const low = Math.min(100, Math.max(0, minShade));
    const pct = Math.round(low + Math.min(1, value / max) * (100 - low));
    return `color-mix(in srgb, ${HUE[hue]} ${pct}%, transparent)`;
}

/**
 * A table of cells shaded by value: rows and columns with labels, one hue family per cell. It draws what it is given:
 * the caller maps its records to rows and cells and formats every text. Not in the YAML registry: its props are arrays
 * of objects. Use it from React code.
 */
export function HeatGrid({ columns, rows, max, ariaLabel = 'Values by row and column', cornerLabel = '', minShade = 15, emptyText = 'Nothing to show.' }: HeatGridProps) {
    if (rows.length === 0 || columns.length === 0) {
        return <p className="text-sm text-muted">{emptyText}</p>;
    }
    const values = rows.flatMap((r) => r.cells.map((c) => c?.value)).filter((v): v is number => v !== undefined && Number.isFinite(v));
    const top = max !== undefined && Number.isFinite(max) ? max : Math.max(0, ...values);
    return (
        <div className="overflow-x-auto">
            <table aria-label={ariaLabel} className="border-collapse text-xs text-content">
                <thead>
                    <tr>
                        <th scope="col" className="px-2 py-1 text-left font-normal text-muted">{cornerLabel}</th>
                        {columns.map((c) => (
                            <th key={c.id} scope="col" title={c.title} className={`px-2 py-1 text-right font-medium ${c.muted ? 'bg-muted-bg' : ''}`}>
                                {c.label}
                                {c.note ? <span className="ml-1 font-normal text-muted">{c.note}</span> : null}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((r) => (
                        <tr key={r.id}>
                            <th scope="row" title={r.title} className="whitespace-nowrap px-2 py-1 text-left font-medium">
                                {r.label}
                                {r.note ? <span className="ml-1 font-normal text-muted">{r.note}</span> : null}
                            </th>
                            {columns.map((c, j) => {
                                const cell = r.cells[j] ?? null;
                                const shade = cell ? heatShade(cell.value, top, cell.hue, minShade) : undefined;
                                return (
                                    <td key={c.id} title={cell?.title} data-shaded={shade ? 'true' : 'false'} style={shade ? { background: shade } : undefined} className={`border border-border px-2 py-1 text-right tabular-nums ${!shade && c.muted ? 'bg-muted-bg' : ''}`}>
                                        {cell ? (
                                            <>
                                                <strong className="font-medium">{cell.text ?? String(cell.value)}</strong>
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
