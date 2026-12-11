import * as RadixProgress from '@radix-ui/react-progress';
import React from 'react';
import { reportAuthoringError } from '@dsl-ui/utils/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';

export type ProgressVariant = 'default' | 'success' | 'danger' | 'warning' | 'muted';

/** One part of a bar split into outcomes. */
export interface ProgressSegment {
    /** How much of `max` this part takes. A negative or non numeric value is ignored and reported. */
    value: number;
    variant?: ProgressVariant;
    /** What the part says in words (`2 running`): the labels of all parts are read together as the value of the bar. */
    label?: string;
}

export interface ProgressProps {
    /** The filled part, 0 to `max`. Give it, or `segments`. */
    value?: number;
    max?: number;
    variant?: ProgressVariant;
    /**
     * Splits the bar into parts side by side, each in its own variant (running, failed, waiting, done), instead of one filled part. The total is
     * capped at `max`; `value` is not used with it (reported). Put the words of each part in its `label`: colour is never the only signal, and a screen
     * reader hears them as the value of the bar.
     */
    segments?: ProgressSegment[];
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

const INDICATOR_CLASSES: Record<ProgressVariant, string> = {
    default: 'bg-[var(--color-primary-solid)]',
    success: 'bg-success',
    danger:  'bg-danger',
    warning: 'bg-warning',
    muted:   'bg-muted',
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

// The parts that can be drawn: a negative or non numeric value is reported and dropped, and the total never goes past max.
function cappedSegments(segments: ProgressSegment[], max: number): ProgressSegment[] {
    const kept: ProgressSegment[] = [];
    let left = max;
    for (const segment of segments) {
        if (typeof segment.value !== 'number' || !Number.isFinite(segment.value) || segment.value < 0) {
            reportAuthoringError(`[Progress] a segment has the value ${String(segment.value)}: a segment takes a number of 0 or more, this one is ignored.`);
            continue;
        }
        const taken = Math.min(segment.value, Math.max(left, 0));
        left -= taken;
        if (taken > 0) {
            kept.push({ ...segment, value: taken });
        }
    }
    return kept;
}

const segmentWords = (segments: ProgressSegment[]): string | undefined => {
    const words = segments.map((segment) => segment.label).filter((label): label is string => typeof label === 'string' && label !== '');
    return words.length === 0 ? undefined : words.join(', ');
};

/**
 * @registryCategory atomic
 * @registryTags progress bar loading
 */
export function Progress({
    value,
    max = 100,
    variant = 'default',
    segments,
    label,
    showValue = false,
    size = 'md',
    layout = 'stacked',
    valueLabel,
}: ProgressProps) {
    if (segments !== undefined && value !== undefined) {
        reportAuthoringError('[Progress] has both value and segments: the segments are drawn, value is ignored. Drop one of them.');
    }
    if (segments === undefined && value === undefined) {
        reportAuthoringError('[Progress] needs a value or segments: the bar is drawn empty.');
    }
    const parts = segments === undefined ? [] : cappedSegments(segments, max);
    const total = segments === undefined ? (value ?? 0) : parts.reduce((sum, part) => sum + part.value, 0);
    // A zero max or a non-numeric value would give NaN% (an invalid width): an unknown fraction draws as empty.
    const rawPct = (total / max) * 100;
    const pct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
    const shownValue = valueLabel ?? `${Math.round(pct)}%`;
    const isInline = layout === 'inline';

    // The track is outlined with the 3:1 token rather than filled with it: a fill that dark would hide the indicator (primary on it is 1.07:1 in the light theme), the outline keeps the extent readable and the fill distinguishable.
    const track = (
        <RadixProgress.Root
            value={total}
            max={max}
            // Radix gives a percentage; a precise label (99.94% available) is what a screen reader should hear, and the words of the parts for a split bar.
            aria-valuetext={valueLabel ?? (segments === undefined ? undefined : segmentWords(segments))}
            className={`${classFor('Progress', 'layout', layout, TRACK_WIDTH, 'stacked')} overflow-hidden rounded-full bg-muted-bg ring-1 ring-progress-track ${classFor('Progress', 'size', size, TRACK_HEIGHT, 'md')}`}
        >
            {segments === undefined ? (
                <RadixProgress.Indicator
                    className={`h-full transition-all duration-300 ${classFor('Progress', 'variant', variant, INDICATOR_CLASSES, 'default')}`}
                    style={{ width: `${pct}%` }}
                />
            ) : (
                <div className="flex h-full w-full">
                    {parts.map((part, index) => (
                        <div
                            key={index}
                            data-progress-segment=""
                            className={`h-full shrink-0 transition-all duration-300 ${classFor('Progress', 'variant', part.variant, INDICATOR_CLASSES, 'default')}`}
                            style={{ width: `${(part.value / max) * 100}%` }}
                        />
                    ))}
                </div>
            )}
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
