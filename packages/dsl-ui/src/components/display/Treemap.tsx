import React from 'react';

/** One box of the treemap. */
export interface TreemapItem {
    id: string;
    label: string;
    /** Size of the item. Items whose value is not a positive finite number are not drawn. */
    value: number;
    /** CSS colour of the box (e.g. `var(--color-hue-blue-text)` or `#3b82f6`). Default `var(--color-primary)`. */
    color?: string;
    /** Opacity of the box, 0 to 1. Default 0.9. */
    opacity?: number;
    /** Tooltip and accessible name of the box. Default: the label and the formatted value. */
    title?: string;
}

/** The data a container hands to `Treemap`. */
export interface TreemapData {
    items: TreemapItem[];
}

export interface TreemapBox {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface TreemapProps extends TreemapData {
    /** Drawing width in px. Pass the measured width of the container. Default 640. */
    width?: number;
    height?: number;
    /** Maps a value to the area it gets. Default `Math.sqrt`, which keeps small items visible next to large ones. */
    weight?: (value: number) => number;
    /** Formats the value written in a box. Default `String`. */
    formatValue?: (value: number) => string;
    /** Id of the item drawn with a heavy outline. */
    selectedId?: string | null;
    /** Makes the boxes buttons. Called with the item on a click, Enter or Space. */
    onSelect?: (item: TreemapItem) => void;
    ariaLabel?: string;
    /** Shown instead of the chart when no item can be drawn. */
    emptyText?: string;
}

const drawable = (i: TreemapItem): boolean => Number.isFinite(i.value) && i.value > 0;

/**
 * Splits the rectangle among `items`: the list is cut in two halves of about the same weight, along the longer side,
 * down to one box. The order of the items is kept. Items that are not drawable (see `TreemapItem.value`) get no box.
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

/** `text` cut with "..." to fit a box `width` wide (about 7 px a letter at the size used in the boxes). Empty when even 1 letter does not fit. */
export function fitTreemapLabel(text: string, width: number): string {
    const room = Math.floor((width - 16) / 7);
    return text.length <= room ? text : room <= 3 ? '' : `${text.slice(0, room - 3)}...`;
}

const MIN_W = 70;
const MIN_H = 40;

/**
 * Boxes whose area follows `weight(value)`. It draws what it is given: the caller maps its records to items, formats the
 * values and picks the colours. Not in the YAML registry: its props are arrays of objects. Use it from React code.
 */
export function Treemap({ items, width = 640, height = 240, weight = Math.sqrt, formatValue = String, selectedId = null, onSelect, ariaLabel = 'Boxes sized by value', emptyText = 'Nothing to show.' }: TreemapProps) {
    const byId = new Map(items.filter(drawable).map((i) => [i.id, i]));
    const boxes = layoutTreemap(Array.from(byId.values()), weight, 0, 0, width, height);
    if (boxes.length === 0) {
        return <p className="text-sm text-muted">{emptyText}</p>;
    }
    return (
        <svg width={width} height={height} role="group" aria-label={ariaLabel} className="max-w-full">
            {boxes.map((b) => {
                const item = byId.get(b.id)!;
                const on = selectedId === item.id;
                const title = item.title ?? `${item.label}: ${formatValue(item.value)}`;
                const interactive = onSelect
                    ? {
                          role: 'button' as const,
                          tabIndex: 0,
                          'aria-label': title,
                          'aria-pressed': on,
                          className: 'cursor-pointer outline-none focus-visible:opacity-80',
                          onClick: () => onSelect(item),
                          onKeyDown: (e: React.KeyboardEvent) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  onSelect(item);
                              }
                          },
                      }
                    : {};
                return (
                    <g key={item.id} data-box={item.id} {...interactive}>
                        <title>{title}</title>
                        <rect
                            x={b.x + 1}
                            y={b.y + 1}
                            width={Math.max(0, b.w - 2)}
                            height={Math.max(0, b.h - 2)}
                            rx={4}
                            fill={item.color ?? 'var(--color-primary)'}
                            opacity={item.opacity ?? 0.9}
                            stroke={on ? 'var(--color-content)' : 'var(--color-surface)'}
                            strokeWidth={on ? 3 : 1}
                        />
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
