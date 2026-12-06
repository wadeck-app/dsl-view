import React from 'react';

/** One bar of a row: a span on the shared axis. */
export interface GanttBar {
    /** Where the bar starts on the axis (same unit as `max`). */
    start: number;
    /** Where the bar ends. A bar shorter than 2 px is still drawn 2 px wide. */
    end: number;
    /** `solid` fills the bar; `outline` draws a dashed outline behind the solid bars of the row (a reference run). */
    variant?: 'solid' | 'outline';
    /** `danger` paints the bar and its end text in the danger colour and puts a cross before the text. */
    tone?: 'default' | 'danger';
    /** Tailwind fill class for a solid bar, written out in full (e.g. `fill-hue-blue-text`). Default `fill-primary`. */
    fillClass?: string;
    /** Text written after the bar (a duration, a count). Skipped for an outline bar. */
    endText?: string;
    /** Native tooltip of the bar. */
    title?: string;
}

export interface GanttRow {
    id: string;
    label: string;
    bars: GanttBar[];
    /** Written in the row when it has no bar at all. */
    emptyText?: string;
}

/** The data a container hands to `Gantt`: rows of spans on one axis, plus the axis bounds and labelled grid lines. */
export interface GanttData {
    rows: GanttRow[];
    /** Axis end. Default: the largest bar end of the rows, or `min + 1`. */
    max?: number;
    /** Axis start. Default 0. */
    min?: number;
    /** Labelled vertical grid lines, as values of the axis. */
    ticks?: Array<{ value: number; label: string }>;
}

export interface GanttProps extends GanttData {
    /** Drawing width in px. Pass the measured width of the container. Default 640. */
    width?: number;
    /** Width of the label column in px. Default 160. */
    labelWidth?: number;
    /** Room right of the axis for `endText`. Default 96. */
    endRoom?: number;
    rowHeight?: number;
    /** Accessible name of the chart. */
    ariaLabel?: string;
    /** Shown instead of the chart when there is no row. */
    emptyText?: string;
}

const TOP = 8;
const TICK_ROOM = 30;
const GAP = 8;

const finite = (n: number): boolean => Number.isFinite(n);

/**
 * Horizontal bars on a shared axis: one row per item, each row with one or more spans. A row can hold a dashed
 * outline (a reference span) behind its solid bars. It draws only what it is given and knows nothing about the data:
 * the caller maps its records to rows, formats the texts and picks the colours.
 *
 * Not in the YAML registry: its props are arrays of objects, which a page cannot write. Use it from React code.
 */
export function Gantt({ rows, width = 640, max, min = 0, ticks = [], labelWidth = 160, endRoom = 96, rowHeight = 34, ariaLabel = 'Bars on a shared axis', emptyText = 'Nothing to show.' }: GanttProps) {
    if (rows.length === 0) {
        return <p className="text-sm text-muted">{emptyText}</p>;
    }
    const ends = rows.flatMap((r) => r.bars.map((b) => b.end)).filter(finite);
    const axisMax = max !== undefined && finite(max) ? max : Math.max(...ends, min + 1);
    const span = Math.max(axisMax - min, Number.EPSILON);
    const inner = Math.max(80, width - labelWidth - endRoom);
    const x = (v: number): number => labelWidth + Math.min(1, Math.max(0, (v - min) / span)) * inner;
    const height = TOP + rows.length * rowHeight + TICK_ROOM;
    const gridBottom = TOP + rows.length * rowHeight;
    return (
        <svg width={width} height={height} role="group" aria-label={ariaLabel} className="max-w-full text-content">
            {ticks.filter((t) => finite(t.value)).map((t) => (
                <g key={`${t.value}:${t.label}`}>
                    <line x1={x(t.value)} x2={x(t.value)} y1={TOP} y2={gridBottom} className="stroke-border" />
                    <text x={x(t.value)} y={height - 8} textAnchor="middle" className="fill-muted text-xs">{t.label}</text>
                </g>
            ))}
            {rows.map((row, i) => {
                const top = TOP + i * rowHeight;
                const mid = top + rowHeight / 2;
                const bars = row.bars.filter((b) => finite(b.start) && finite(b.end));
                const solid = bars.filter((b) => b.variant !== 'outline');
                const reach = Math.max(...bars.map((b) => x(b.end)), labelWidth);
                return (
                    <g key={row.id} data-row={row.id}>
                        <text x={labelWidth - 10} y={mid + 4} textAnchor="end" className="fill-content text-xs font-medium">{row.label}</text>
                        {bars.filter((b) => b.variant === 'outline').map((b, k) => (
                            <rect key={`o${k}`} data-bar="outline" x={x(b.start)} y={top + 3} width={Math.max(2, x(b.end) - x(b.start))} height={rowHeight - 6} rx={3} className="fill-none stroke-muted" strokeDasharray="4 3">
                                {b.title ? <title>{b.title}</title> : null}
                            </rect>
                        ))}
                        {solid.map((b, k) => {
                            const danger = b.tone === 'danger';
                            return (
                                <g key={`s${k}`}>
                                    <rect data-bar="solid" x={x(b.start)} y={top + 7} width={Math.max(2, x(b.end) - x(b.start))} height={rowHeight - 14} rx={3} className={danger ? 'fill-danger' : (b.fillClass ?? 'fill-primary')}>
                                        {b.title ? <title>{b.title}</title> : null}
                                    </rect>
                                    {b.endText ? (
                                        <text x={Math.max(x(b.end), reach) + GAP + (danger ? 16 : 0)} y={mid + 4} className={`text-xs ${danger ? 'fill-danger' : 'fill-content'}`}>{b.endText}</text>
                                    ) : null}
                                    {danger ? (
                                        <path data-mark="cross" d={`M${Math.max(x(b.end), reach) + GAP} ${mid - 4} l8 8 m0 -8 l-8 8`} className="stroke-danger" strokeWidth={2} fill="none" />
                                    ) : null}
                                </g>
                            );
                        })}
                        {solid.length === 0 && row.emptyText ? <text x={labelWidth + 6} y={mid + 4} className="fill-muted text-xs">{row.emptyText}</text> : null}
                    </g>
                );
            })}
        </svg>
    );
}
