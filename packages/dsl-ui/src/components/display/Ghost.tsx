import { Loader2 } from 'lucide-react';
import React from 'react';

/** The shape of the content that is on its way. */
export type GhostShape = 'panel' | 'table' | 'cards' | 'chart' | 'lines' | 'bar';

export interface GhostProps {
    /** What is loading, in a few words: "the orders". Written as "Loading the orders..." and used as the accessible name. */
    what: string;
    /** @default 'panel' */
    shape?: GhostShape;
    /** Rows of a `table`, cards of `cards` (at least 3), lines of `lines`. @default 5 */
    rows?: number;
    /** Replaces the grey shape with your own placeholder, usually a real component inside a `GhostScope`. */
    layout?: React.ReactNode;
}

// The same pulse and tint as `Skeleton`: motion that stops for users who asked for less of it, a theme token for the colour.
const BAR = 'block animate-pulse motion-reduce:animate-none rounded bg-muted-bg';

function Bar({ width = '100%', height = 12 }: { width?: string; height?: number | string }) {
    return <span aria-hidden="true" data-ghost-bar="" className={BAR} style={{ width, height }} />;
}

const TABLE_HEAD = [18, 12, 10, 10, 14, 10];
const TABLE_ROW = [22, 10, 8, 8, 12, 8];
const CHART_BARS = [40, 62, 35, 80, 55, 70, 48, 90];

function GhostShapeView({ shape, rows }: { shape: GhostShape; rows: number }) {
    switch (shape) {
        case 'table':
            return (
                <div data-ghost-shape="table" className="flex flex-col gap-2">
                    <div className="flex gap-3 border-b border-border pb-2">
                        {TABLE_HEAD.map((w, i) => <Bar key={i} width={`${w}%`} height={11} />)}
                    </div>
                    {Array.from({ length: rows }, (_, r) => (
                        <div key={r} data-ghost-row="" className="flex gap-3">
                            {TABLE_ROW.map((w, i) => <Bar key={i} width={`${w - (r % 3)}%`} />)}
                        </div>
                    ))}
                </div>
            );
        case 'cards':
            return (
                <div data-ghost-shape="cards" className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
                    {Array.from({ length: Math.max(3, rows) }, (_, i) => (
                        <div key={i} data-ghost-card="" className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3">
                            <Bar width="55%" height={11} />
                            <Bar width="40%" height={26} />
                            <Bar width="70%" height={11} />
                            <Bar height={24} />
                        </div>
                    ))}
                </div>
            );
        case 'chart':
            return (
                <div data-ghost-shape="chart" className="flex h-32 items-end gap-2">
                    {CHART_BARS.map((h, i) => (
                        <span key={i} aria-hidden="true" data-ghost-bar="" className={`${BAR} flex-1`} style={{ height: `${h}%` }} />
                    ))}
                </div>
            );
        case 'bar':
            return <Bar height={34} />;
        case 'lines':
            return (
                <div data-ghost-shape="lines" className="flex flex-col gap-2">
                    {Array.from({ length: rows }, (_, i) => <Bar key={i} width={`${Math.max(20, 92 - i * 11)}%`} />)}
                </div>
            );
        case 'panel':
        default:
            return (
                <div data-ghost-shape="panel" className="flex flex-col gap-2">
                    <Bar width="38%" height={16} />
                    <Bar width="70%" />
                    <Bar width="92%" />
                    <Bar width="84%" />
                </div>
            );
    }
}

/**
 * The ghost of a content that is on its way: its shape as grey blocks, and "Loading ...". It is announced once to a
 * screen reader (`role="status"`). It never shows an error: waiting is not failing.
 */
export function Ghost({ what, shape = 'panel', rows = 5, layout }: GhostProps) {
    return (
        <div role="status" aria-busy="true" aria-label={`Loading ${what}`} className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                <span>Loading {what}...</span>
            </div>
            {layout ?? <GhostShapeView shape={shape} rows={Number.isFinite(rows) ? Math.max(0, Math.floor(rows)) : 5} />}
        </div>
    );
}

const GhostContext = React.createContext(false);

/** True under a `GhostScope`: the component draws itself as a ghost (its structure, grey bars where the data goes). */
export const useGhost = (): boolean => React.useContext(GhostContext);

export interface GhostScopeProps {
    /** Switches the scope off without unmounting the children. @default true */
    on?: boolean;
    children?: React.ReactNode;
}

/**
 * Everything under it is a ghost: real components rendered on a placeholder view. A component reads `useGhost()` and
 * draws a grey bar where its data goes. The wrapper hides the ghost from a screen reader and from the keyboard (`inert`).
 * A scope inside a scope adds nothing: the page, a tab and a component can all open one.
 */
export function GhostScope({ on = true, children }: GhostScopeProps) {
    const inherited = useGhost();
    if (!on || inherited) {
        return <GhostContext.Provider value={inherited || on}>{children}</GhostContext.Provider>;
    }
    return (
        <GhostContext.Provider value>
            <div data-ghost-scope="" aria-hidden="true" inert className="pointer-events-none select-none">
                {children}
            </div>
        </GhostContext.Provider>
    );
}

/** The rows a table draws: its own, or `count` placeholder rows when it is a ghost with no row. */
export function useGhostRows<T extends { id: string }>(rows: T[], count = 5): T[] {
    const ghost = useGhost();
    return ghost && rows.length === 0 ? Array.from({ length: count }, (_, i) => ({ id: `ghost-${i}` }) as T) : rows;
}
