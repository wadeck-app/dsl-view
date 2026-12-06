import React from 'react';
import { seriesColor } from './chartFormat.js';
import { Skeleton } from './Skeleton.js';

/**
 * One box of a treemap. Field names are the defaults of `labelKey` and `valueKey`.
 */
export type TreemapRecord = {
    label: string;
    /** Size of the box. A record whose value is not a positive finite number gets no box. */
    value: number;
    /** Any CSS colour. Without it the box takes the next colour of the theme palette. */
    color?: string;
    /** Tooltip and accessible name of the box. Default: the label and the formatted value. */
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
     * shows `emptyMessage`. The order of the records is the order of the boxes.
     */
    data: ReadonlyArray<Record<string, unknown>> | undefined;
    /** Field that holds the name of the box. @default 'label' */
    labelKey?: string;
    /** Field that holds the size of the box. @default 'value' */
    valueKey?: string;
    /** Drawing width in px. Pass the measured width of the container. @default 640 */
    width?: number;
    /** @default 240 */
    height?: number;
    /** Maps a value to the area it gets. Default `Math.sqrt`, which keeps small boxes visible next to large ones. */
    weight?: (value: number) => number;
    /** Formats the value written in a box. @default String */
    formatValue?: (value: number) => string;
    /** Label of the box drawn with a heavy outline. */
    selected?: string | null;
    /** Makes the boxes buttons. Called with the record on a click, Enter or Space. */
    onRowClick?: (row: Record<string, unknown>) => void;
    /** Accessible name of the chart. */
    ariaLabel?: string;
    /** @default 'No data' */
    emptyMessage?: string;
}

/**
 * Splits the rectangle among `items`: the list is cut in two halves of about the same weight, along the longer side,
 * down to one box. The order of the items is kept. Items whose value is not a positive finite number get no box.
 */
export function layoutTreemap(items: Array<{ id: string; value: number }>, weight: (value: number) => number, x: number, y: number, w: number, h: number): TreemapBox[] {
    const rows = items.filter((i) => Number.isFinite(i.value) && i.value > 0);
    if (rows.length === 0) {
        return [];
    }
    if (rows.length === 1) {
        return [{ id: rows[0]!.id, x, y, w, h }];
    }
    const total = rows.reduce((s, r) => s + weight(r.value), 0) || 1;
    let acc = 0;
    let cut = 1;
    for (let i = 0; i < rows.length - 1; i++) {
        acc += weight(rows[i]!.value);
        cut = i + 1;
        if (acc >= total / 2) {
            break;
        }
    }
    const first = rows.slice(0, cut);
    const share = first.reduce((s, r) => s + weight(r.value), 0) / total;
    const rest = rows.slice(cut);
    return w >= h
        ? [...layoutTreemap(first, weight, x, y, w * share, h), ...layoutTreemap(rest, weight, x + w * share, y, w * (1 - share), h)]
        : [...layoutTreemap(first, weight, x, y, w, h * share), ...layoutTreemap(rest, weight, x, y + h * share, w, h * (1 - share))];
}

/** `text` cut with "..." to fit a box `width` wide (about 7 px a letter at the size used in the boxes). Empty when even a few letters do not fit. */
export function fitTreemapLabel(text: string, width: number): string {
    const room = Math.floor((width - 16) / 7);
    return text.length <= room ? text : room <= 3 ? '' : `${text.slice(0, room - 3)}...`;
}

const MIN_W = 70;
const MIN_H = 40;
const emptyStateClass = 'flex min-h-32 items-center justify-center rounded-lg border border-border bg-surface text-sm text-muted';

interface Item {
    id: string;
    label: string;
    value: number;
    color: string;
    title: string | undefined;
    row: Record<string, unknown>;
}

/**
 * Boxes whose area follows `weight(value)`. It draws what it is given: the caller maps its records, formats the values
 * and picks the colours. Not in the YAML registry: its data is an array of records.
 */
export function Treemap({ data, labelKey = 'label', valueKey = 'value', width = 640, height = 240, weight = Math.sqrt, formatValue = String, selected = null, onRowClick, ariaLabel = 'Boxes sized by value', emptyMessage = 'No data' }: TreemapProps) {
    if (data === undefined) {
        return <Skeleton variant="block" height={`${height}px`} />;
    }
    const items: Item[] = [];
    data.forEach((row, index) => {
        const value = Number(row[valueKey]);
        if (!Number.isFinite(value) || value <= 0) {
            return;
        }
        const color = typeof row.color === 'string' ? row.color : undefined;
        items.push({ id: String(index), label: String(row[labelKey] ?? ''), value, color: seriesColor(items.length, color), title: typeof row.title === 'string' && row.title !== '' ? row.title : undefined, row });
    });
    const byId = new Map(items.map((i) => [i.id, i]));
    const boxes = layoutTreemap(items, weight, 0, 0, width, height);
    if (boxes.length === 0) {
        return <div className={emptyStateClass}>{emptyMessage}</div>;
    }
    return (
        <svg width={width} height={height} role="group" aria-label={ariaLabel} className="max-w-full">
            {boxes.map((b) => {
                const item = byId.get(b.id)!;
                const on = selected !== null && selected === item.label;
                const title = item.title ?? `${item.label}: ${formatValue(item.value)}`;
                const interactive = onRowClick
                    ? {
                          role: 'button' as const,
                          tabIndex: 0,
                          'aria-label': title,
                          'aria-pressed': on,
                          className: 'cursor-pointer outline-none focus-visible:opacity-80',
                          onClick: () => onRowClick(item.row),
                          onKeyDown: (e: React.KeyboardEvent) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onRowClick(item.row);
                              }
                          },
                      }
                    : {};
                return (
                    <g key={item.id} data-box={item.label} {...interactive}>
                        <title>{title}</title>
                        <rect x={b.x + 1} y={b.y + 1} width={Math.max(0, b.w - 2)} height={Math.max(0, b.h - 2)} rx={4} fill={item.color} opacity={0.9} stroke={on ? 'var(--color-content)' : 'var(--color-surface)'} strokeWidth={on ? 3 : 1} />
                        {b.w > MIN_W && b.h > MIN_H ? (
                            <>
                                <text x={b.x + 8} y={b.y + 20} className="fill-surface text-xs font-medium">{fitTreemapLabel(item.label, b.w)}</text>
                                <text x={b.x + 8} y={b.y + 36} className="fill-surface text-xs">{formatValue(item.value)}</text>
                            </>
                        ) : null}
                    </g>
                );
            })}
        </svg>
    );
}
