import * as RadixProgress from '@radix-ui/react-progress';
import React from 'react';
import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';

export interface ProgressProps {
    value: number;
    max?: number;
    variant?: 'default' | 'success' | 'danger';
    label?: string;
    showValue?: boolean;
    size?: 'sm' | 'md';
    /**
     * 'stacked' (default) fills its container and puts the label above the bar.
     *
     * 'inline' keeps label, bar and value on one line with a bounded bar, for a dense row
     * where a full-width block does not fit. A consumer skipped this component and left a bare
     * percentage as text because there was no such form.
     */
    layout?: 'stacked' | 'inline';
    /**
     * Exact text for the value, replacing the rounded percentage.
     *
     * Rounding hides the precision that makes a number worth showing: 99.94% availability is
     * not 100%.
     */
    valueLabel?: string;
}

const INDICATOR_CLASSES: Record<NonNullable<ProgressProps['variant']>, string> = {
    default: 'bg-[var(--color-primary-solid)]',
    success: 'bg-success',
    danger:  'bg-danger',
};

const TRACK_HEIGHT: Record<NonNullable<ProgressProps['size']>, string> = {
    sm: 'h-1.5',
    md: 'h-2.5',
};

// Bounded rather than w-full: an inline bar shares its row, so it cannot claim all of it.
const TRACK_WIDTH: Record<NonNullable<ProgressProps['layout']>, string> = {
    stacked: 'w-full',
    inline: 'w-16',
};

/**
 * @registryCategory atomic
 * @registryTags progress bar loading
 */
export function Progress({
    value,
    max = 100,
    variant = 'default',
    label,
    showValue = false,
    size = 'md',
    layout = 'stacked',
    valueLabel,
}: ProgressProps) {
    // A zero max or a non-numeric value would give NaN% (an invalid width): an unknown fraction draws as empty.
    const rawPct = (value / max) * 100;
    const pct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
    const shownValue = valueLabel ?? `${Math.round(pct)}%`;
    const isInline = layout === 'inline';

    // The track is outlined with the 3:1 token rather than filled with it: a fill that dark would hide the indicator (primary on it is 1.07:1 in the light theme), the outline keeps the extent readable and the fill distinguishable.
    const track = (
        <RadixProgress.Root
            value={value}
            max={max}
            // Radix gives a percentage; a precise label (99.94% available) is what a screen reader should hear.
            aria-valuetext={valueLabel}
            className={`${classFor('Progress', 'layout', layout, TRACK_WIDTH, 'stacked')} overflow-hidden rounded-full bg-muted-bg ring-1 ring-progress-track ${classFor('Progress', 'size', size, TRACK_HEIGHT, 'md')}`}
        >
            <RadixProgress.Indicator
                className={`h-full transition-all duration-300 ${classFor('Progress', 'variant', variant, INDICATOR_CLASSES, 'default')}`}
                style={{ width: `${pct}%` }}
            />
        </RadixProgress.Root>
    );

    if (isInline) {
        // Text sized with the bar: a dense row uses text-xs, and md keeps text-sm.
        const textCls = size === 'sm' ? 'text-xs' : 'text-sm';
        return (
            <div className="flex items-center gap-2">
                {label && <span className={`${textCls} text-content`}>{label}</span>}
                {track}
                {showValue && <span className={`${textCls} text-muted`}>{shownValue}</span>}
            </div>
        );
    }

    return (
        <div className="w-full">
            {(label || showValue) && (
                <div className="flex justify-between mb-1">
                    {label && <span className="text-sm text-content">{label}</span>}
                    {showValue && <span className="text-sm text-muted">{shownValue}</span>}
                </div>
            )}
            {track}
        </div>
    );
}
