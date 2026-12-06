import React from 'react';

/**
 * The `<svg>` of a chart. A drawing with a `label` is announced to a screen reader (`role="img"`, or `role="group"`
 * for marks that are read one by one). A drawing without a label is decoration (a key, a glyph) and is hidden from it.
 * `decorative` overrides that rule.
 */
export function ChartSvg({ label, role, decorative, children, ...rest }: Omit<React.SVGProps<SVGSVGElement>, 'role' | 'aria-label' | 'aria-hidden'> & { label?: string; role?: 'img' | 'group'; decorative?: boolean; children?: React.ReactNode }) {
    return (
        <svg {...rest} role={role ?? (label !== undefined ? 'img' : undefined)} aria-label={label} aria-hidden={(decorative ?? label === undefined) ? true : undefined}>
            {children}
        </svg>
    );
}

/** A label of an axis. `hot` lights the label of the hovered column; `strong` is a value written above a mark. */
export function ChartAxisText({ x, y, anchor = 'middle', hot = false, strong = false, children }: { x: number; y: number; anchor?: 'start' | 'middle' | 'end'; hot?: boolean; strong?: boolean; children: React.ReactNode }) {
    const tone = hot ? 'fill-content font-bold' : strong ? 'fill-content font-semibold' : 'fill-muted';
    return (
        <text x={x} y={y} textAnchor={anchor} className={`text-xs ${tone}`}>
            {children}
        </text>
    );
}

/**
 * Horizontal grid lines from `x1` to `x2` with the label of each, right-aligned at `labelX`. `y` maps a tick to its
 * height and `format` to its label. A tick is a number or any object the chart already holds.
 */
export function ChartYGrid<T = number>({ ticks, y, x1, x2, labelX, format = String, lineClass = 'stroke-border', textClass = 'fill-muted text-xs' }: { ticks: T[]; y: (t: T) => number; x1: number; x2: number; labelX: number; format?: (t: T) => string; lineClass?: string; textClass?: string }) {
    return (
        <>
            {ticks.map((t, i) => (
                <g key={i} data-tick="">
                    <line x1={x1} x2={x2} y1={y(t)} y2={y(t)} className={lineClass} />
                    <text x={labelX} y={y(t) + 4} textAnchor="end" className={textClass}>
                        {format(t)}
                    </text>
                </g>
            ))}
        </>
    );
}

/** The invisible rectangle that makes a whole column hoverable, not only its marks. */
export function ChartHitArea({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
    return <rect x={x} y={y} width={width} height={height} fill="transparent" />;
}

/** The band behind the hovered column. */
export function ChartHoverBand({ x, width, top, height }: { x: number; width: number; top: number; height: number }) {
    return <rect x={x} y={top} width={width} height={height} rx={4} className="pointer-events-none fill-primary/10" />;
}

/** The list under a chart. Its items are `ChartLegendItem` or free text. */
export function ChartLegend({ className = '', label, children }: { className?: string; label?: string; children: React.ReactNode }) {
    return (
        <ul aria-label={label} className={`m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-muted ${className}`.trim()}>
            {children}
        </ul>
    );
}

/** A legend entry: a colour swatch (any CSS colour, or a class for another shape) and its words. */
export function ChartLegendItem({ color, swatchClass, title, children }: { color?: string; swatchClass?: string; title?: string; children: React.ReactNode }) {
    return (
        <li title={title} tabIndex={title ? 0 : undefined} className="inline-flex items-center gap-1.5">
            {color !== undefined || swatchClass ? <span data-swatch="" className={`inline-block h-3 w-3 rounded-sm ${swatchClass ?? ''}`.trim()} style={color !== undefined ? { background: color } : undefined} /> : null}
            {children}
        </li>
    );
}
