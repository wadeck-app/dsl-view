import React from 'react';
import { seriesColor } from './chartFormat.js';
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
    /** `danger` paints the bar and its end text in the danger colour and puts a cross before the text. Default `default`. */
    tone?: 'default' | 'danger';
    /** Any CSS colour of a solid bar. Without it the bar takes the first colour of the theme palette. */
    color?: string;
    /** Text written after the bar (a duration, a count). Not drawn for an outline bar. */
    endText?: string;
    /** Native tooltip of the bar. */
    title?: string;
};

/** The data a container hands to `Gantt`. */
export type GanttData = GanttRecord[];

export interface GanttProps {
    /**
     * One record per bar. `undefined` is "still loading" and shows a skeleton; an empty array shows `emptyMessage`.
     * Rows are listed in the order their first record appears.
     */
    data: ReadonlyArray<Record<string, unknown>> | undefined;
    /** Field that names the row of a record. @default 'row' */
    rowKey?: string;
    /** Field that holds the start of the bar on the axis. @default 'start' */
    startKey?: string;
    /** Field that holds the end of the bar on the axis. @default 'end' */
    endKey?: string;
    /** Axis start. @default 0 */
    min?: number;
    /** Axis end. Default: the largest bar end, or `min + 1`. */
    max?: number;
    /** Labelled vertical grid lines, as values of the axis. */
    ticks?: Array<{ value: number; label: string }>;
    /** Drawing width in px. Pass the measured width of the container. @default 640 */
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
const DANGER = 'var(--color-danger)';
const emptyStateClass = 'flex min-h-32 items-center justify-center rounded-lg border border-border bg-surface text-sm text-muted';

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

/**
 * Horizontal bars on a shared axis: one row per name, each row with one or more spans. A dashed outline (a reference
 * span) sits behind the solid bars of its row. It draws what it is given and knows nothing about the data: the caller
 * maps its records, formats the texts and picks the colours. Not in the YAML registry: its data is an array of records.
 */
export function Gantt({ data, rowKey = 'row', startKey = 'start', endKey = 'end', min = 0, max, ticks = [], width = 640, labelWidth = 160, endRoom = 96, rowHeight = 34, ariaLabel = 'Bars on a shared axis', emptyMessage = 'No data' }: GanttProps) {
    if (data === undefined) {
        return <Skeleton variant="block" height="10rem" />;
    }
    const rows = new Map<string, Bar[]>();
    for (const r of data) {
        const start = Number(r[startKey]);
        const end = Number(r[endKey]);
        if (!Number.isFinite(start) || !Number.isFinite(end) || r[rowKey] === undefined || r[rowKey] === null) {
            continue;
        }
        const name = String(r[rowKey]);
        const bar: Bar = { start, end, outline: r.variant === 'outline', danger: r.tone === 'danger', color: text(r.color), endText: text(r.endText), title: text(r.title) };
        rows.set(name, [...(rows.get(name) ?? []), bar]);
    }
    if (rows.size === 0) {
        return <div className={emptyStateClass}>{emptyMessage}</div>;
    }
    const axisMin = Number.isFinite(min) ? min : 0;
    const ends = Array.from(rows.values()).flatMap((bars) => bars.map((b) => b.end));
    const axisMax = max !== undefined && Number.isFinite(max) ? max : Math.max(...ends, axisMin + 1);
    const span = Math.max(axisMax - axisMin, Number.EPSILON);
    const inner = Math.max(80, width - labelWidth - endRoom);
    const x = (v: number): number => labelWidth + Math.min(1, Math.max(0, (v - axisMin) / span)) * inner;
    const gridBottom = TOP + rows.size * rowHeight;
    const height = gridBottom + TICK_ROOM;
    return (
        <svg width={width} height={height} role="group" aria-label={ariaLabel} className="max-w-full text-content">
            {ticks.filter((t) => Number.isFinite(t.value)).map((t) => (
                <g key={`${t.value}:${t.label}`}>
                    <line x1={x(t.value)} x2={x(t.value)} y1={TOP} y2={gridBottom} className="stroke-border" />
                    <text x={x(t.value)} y={height - 8} textAnchor="middle" className="fill-muted text-xs">{t.label}</text>
                </g>
            ))}
            {Array.from(rows.entries()).map(([name, bars], i) => {
                const top = TOP + i * rowHeight;
                const mid = top + rowHeight / 2;
                const reach = Math.max(...bars.map((b) => x(b.end)));
                return (
                    <g key={name} data-row={name}>
                        <text x={labelWidth - 10} y={mid + 4} textAnchor="end" className="fill-content text-xs font-medium">{name}</text>
                        {bars.filter((b) => b.outline).map((b, k) => (
                            <rect key={`o${k}`} data-bar="outline" x={x(b.start)} y={top + 3} width={Math.max(2, x(b.end) - x(b.start))} height={rowHeight - 6} rx={3} className="fill-none stroke-muted" strokeDasharray="4 3">
                                {b.title ? <title>{b.title}</title> : null}
                            </rect>
                        ))}
                        {bars.filter((b) => !b.outline).map((b, k) => (
                            <g key={`s${k}`}>
                                <rect data-bar="solid" x={x(b.start)} y={top + 7} width={Math.max(2, x(b.end) - x(b.start))} height={rowHeight - 14} rx={3} fill={b.danger ? DANGER : seriesColor(0, b.color)}>
                                    {b.title ? <title>{b.title}</title> : null}
                                </rect>
                                {b.endText ? (
                                    <text x={Math.max(x(b.end), reach) + GAP + (b.danger ? 16 : 0)} y={mid + 4} className={`text-xs ${b.danger ? 'fill-danger' : 'fill-content'}`}>{b.endText}</text>
                                ) : null}
                                {b.danger ? (
                                    <path data-mark="cross" d={`M${Math.max(x(b.end), reach) + GAP} ${mid - 4} l8 8 m0 -8 l-8 8`} className="stroke-danger" strokeWidth={2} fill="none" />
                                ) : null}
                            </g>
                        ))}
                    </g>
                );
            })}
        </svg>
    );
}
