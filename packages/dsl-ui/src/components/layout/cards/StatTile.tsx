import React from 'react';
import { Skeleton } from '@dsl-ui/components/display/feedback/Skeleton.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { fillClasses, joinClasses } from '@dsl-ui/utils/colors/fillClasses.js';
import { AppLink, usableLinkTarget } from '@dsl-ui/components/navigation/AppLink.js';

export interface StatTileTrend {
    value: number;
    direction: 'up' | 'down' | 'neutral';
    label?: string;
}

export interface StatTileProps {
    label: string;
    value: string | number;
    trend?: StatTileTrend;
    icon?: React.ReactNode;
    /**
     * Skeleton instead of the value. Unset, it follows the page: true until the page's first load of `$sources` has finished.
     * @ctxDefault $initialLoading
     */
    loading?: boolean;
    className?: string;
    /**
     * Makes the whole tile a link (a drill-down from the number): an app path such as
     * `/modules/queue/history?status=failed`, navigated through the router without a page load. Ignored, with an
     * error in the console, when it is not an absolute app path (or an http(s)/mailto URL with `external`).
     */
    href?: string;
    /** Opens `href` as an external URL in a new tab. */
    external?: boolean;
    /**
     * Keeps the figure on ONE line, a unit included ("68.6 kg"): it is cut with an ellipsis, and the full text stays in
     * the tooltip, when the tile is too narrow. Off by default because a long text value should wrap.
     * @default false
     */
    nowrap?: boolean;
    /**
     * Tighter padding and a smaller figure, for a tile one or two grid rows high.
     * @default false
     */
    compact?: boolean;
    /**
     * Takes the height its parent gives it (a dashboard tile) instead of the height of its content. The parent needs a
     * definite height.
     * @default false
     */
    fill?: boolean;
}

const TREND_COLOR: Record<StatTileTrend['direction'], string> = {
    up: 'text-success-text',
    down: 'text-danger-text',
    neutral: 'text-muted',
};

const TREND_ICON: Record<StatTileTrend['direction'], string> = {
    up: '\u2191',
    down: '\u2193',
    neutral: '\u2192',
};

// A link tile keeps the tile's look; hover and keyboard focus are the only additions.
const LINK_CLASSES =
    'no-underline transition-colors hover:border-primary hover:bg-bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-solid)]';

/**
 * @registryCategory disposition
 * @registryTags stat kpi metric dashboard
 */
export function StatTile({ label, value, trend, icon, loading = false, className = '', href, external = false, nowrap = false, compact = false, fill = false }: StatTileProps) {
    const base = joinClasses('rounded-lg bg-surface border border-border shadow-sm flex flex-col', compact ? 'p-2.5 gap-1' : 'p-4 gap-2', fillClasses(fill), className);
    const target = usableLinkTarget(href, external, 'StatTile');

    if (loading) {
        return (
            <div className={base} data-testid="stat-tile-loading">
                <Skeleton width="1.5rem" height="1.5rem" variant="block" />
                <Skeleton width="60%" height="0.75rem" />
                <Skeleton width="40%" height="1.5rem" />
                <Skeleton width="50%" height="0.75rem" />
            </div>
        );
    }

    const valueText = (
        <p className={joinClasses('font-bold text-content', compact ? 'text-xl' : 'text-2xl', nowrap && 'min-w-0 whitespace-nowrap overflow-hidden text-ellipsis')}>
            {value}
        </p>
    );

    const content = (
        <>
            {icon && (
                <div className="text-muted w-6 h-6 flex items-center justify-center">
                    {icon}
                </div>
            )}
            <p className="text-sm text-muted">{label}</p>
            {/* A cut value shows in full in the tooltip; it repeats the visible text, so it is not announced twice. The wrapper may shrink (min-w-0) so the value still truncates. */}
            {nowrap ? (
                <Tooltip content={String(value)} describe={false} className="min-w-0">
                    {valueText}
                </Tooltip>
            ) : (
                valueText
            )}
            {trend && (
                <div className={`flex items-center gap-1 text-sm font-medium ${TREND_COLOR[trend.direction]}`}>
                    <span aria-hidden="true">{TREND_ICON[trend.direction]}</span>
                    <span>{trend.value}%</span>
                    {trend.label && <span className="text-muted font-normal">{trend.label}</span>}
                </div>
            )}
        </>
    );

    if (target) {
        return (
            <AppLink href={target} external={external} aria-label={`${label}: ${value}`} className={`${base} ${LINK_CLASSES}`}>
                {content}
            </AppLink>
        );
    }
    return <div className={base}>{content}</div>;
}
