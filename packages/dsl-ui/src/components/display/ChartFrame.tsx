import React from 'react';
import { createPortal } from 'react-dom';

/** Where the pointer is and what the tooltip says. The first line is the title. */
export interface ChartTipData {
    /** Pointer position in the viewport (`clientX` and `clientY`). */
    x: number;
    y: number;
    lines: string[];
}

/** The column under the pointer or the focus, and the tooltip that follows the pointer. One per chart. */
export interface ChartHover {
    /** Index of the lit column, or null. */
    hi: number | null;
    tip: ChartTipData | null;
    /** Pointer props for a column: lights it and opens its tooltip. */
    over: (index: number, lines: string[]) => { onMouseMove: (e: React.MouseEvent) => void };
    /** Focus props for a mark: lights its column while it has the keyboard focus. */
    focus: (index: number) => { onFocus: () => void; onBlur: () => void };
    leave: () => void;
}

export function useChartHover(): ChartHover {
    const [hi, setHi] = React.useState<number | null>(null);
    const [tip, setTip] = React.useState<ChartTipData | null>(null);
    return {
        hi,
        tip,
        over: (index, lines) => ({
            onMouseMove: (e) => {
                setHi(index);
                setTip({ x: e.clientX, y: e.clientY, lines });
            },
        }),
        focus: (index) => ({ onFocus: () => setHi(index), onBlur: () => setHi(null) }),
        leave: () => {
            setHi(null);
            setTip(null);
        },
    };
}

/** The tooltip that follows the pointer, drawn in the body so no chart clips it. Renders nothing for `null` or no line. */
export function ChartTip({ tip }: { tip: ChartTipData | null }) {
    if (!tip || tip.lines.length === 0 || typeof document === 'undefined') {
        return null;
    }
    const flip = typeof window !== 'undefined' && tip.x > window.innerWidth / 2;
    return createPortal(
        <div role="tooltip" style={{ left: tip.x + (flip ? -14 : 14), top: tip.y + 14, transform: flip ? 'translateX(-100%)' : undefined }} className="pointer-events-none fixed z-50 max-w-xs rounded border border-border bg-surface px-2 py-1 text-xs text-content shadow-md">
            {tip.lines.map((line, i) => (
                <div key={i} className={i === 0 ? 'font-medium' : 'text-muted'}>
                    {line}
                </div>
            ))}
        </div>,
        document.body,
    );
}

export interface ChartFrameProps {
    hover?: ChartHover;
    className?: string;
    style?: React.CSSProperties;
    /** Above the drawing. */
    note?: React.ReactNode;
    /** Under the drawing. */
    legend?: React.ReactNode;
    /** Ref of the frame: pass the ref of a width hook to draw the chart at the real width of the frame. */
    frameRef?: React.Ref<HTMLDivElement>;
    children: React.ReactNode;
}

/**
 * The box around a chart: it clears the hover when the pointer leaves, shows the tooltip, and holds a `note` above and
 * a `legend` under the drawing. It does not measure itself: pass a ref from a width hook as `frameRef` and give the
 * width to the drawing.
 */
export function ChartFrame({ hover, className = 'relative', style, note, legend, frameRef, children }: ChartFrameProps) {
    return (
        <div ref={frameRef} className={className} style={style} onMouseLeave={hover?.leave}>
            {note}
            {children}
            {legend}
            {hover ? <ChartTip tip={hover.tip} /> : null}
        </div>
    );
}

/**
 * Props that make a mark reachable without a mouse. With `onOpen` it is a link (Enter opens it); otherwise it is
 * focusable only when `focusable` says so. `label` is what a screen reader reads: the caller writes it.
 */
export function chartMarkProps({ onOpen, label, focusable = !!onOpen, role }: { onOpen?: () => void; label?: string; focusable?: boolean; role?: 'link' | 'img' }): React.SVGProps<SVGGElement> {
    return {
        className: onOpen ? 'cursor-pointer' : undefined,
        tabIndex: focusable ? 0 : undefined,
        role: role ?? (onOpen ? 'link' : undefined),
        'aria-label': label,
        onClick: onOpen ? () => onOpen() : undefined,
        onKeyDown: onOpen ? (e) => (e.key === 'Enter' ? onOpen() : undefined) : undefined,
    };
}
