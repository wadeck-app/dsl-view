import * as RadixProgress from '@radix-ui/react-progress';
import React from 'react';
import { reportAuthoringError } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { hueVariables, usableHue } from '@dsl-ui/utils/colors/hueColors.js';

export type ProgressVariant = 'default' | 'success' | 'danger' | 'warning' | 'muted';

/** One part of a bar split into outcomes. */
export interface ProgressSegment {
    /** How much of `max` this part takes. A negative or non numeric value is ignored and reported. */
    value: number;
    variant?: ProgressVariant;
    /** A colour from data, 0 to 360 (a hue angle): the part is drawn in it instead of the variant. With `variant` too the hue wins (reported). Out of range wraps modulo 360 (reported), not a number is ignored (reported). */
    hue?: number;
    /** What the part says in words (`2 running`): the labels of all parts are read together as the value of the bar. */
    label?: string;
}

export interface ProgressProps {
    /** The filled part, 0 to `max`. Give it, or `segments`. */
    value?: number;
    max?: number;
    /**
     * Where the filled part starts (0 to `value`), so the bar covers a span of the total: a step that ran from 20 s to 60 s of a 100 s run.
     * `value` is then the END of the span. A `from` that is negative, not a number or not below `value` is reported (the first two are ignored,
     * the last draws an empty bar); it is not used with `segments` (reported).
     */
    from?: number;
    variant?: ProgressVariant;
    /**
     * A colour computed from data (a step's colour from its order), 0 to 360 (a hue angle, the OKLCH hue): the filled part is drawn in it instead of the
     * variant, readable on the page in both themes (3:1 or more). With `variant` too the hue wins (reported). 360 is the same hue as 0; any other number
     * outside 0..360 wraps modulo 360 (reported); a value that is not a number is ignored (reported). With `segments` put the hue on each segment
     * (a top-level one is reported and not used).
     */
    hue?: number;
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

// Written out in full: Tailwind reads source text. The colour itself comes from the inline --hue-fill (hueColors.ts).
const HUE_FILL_CLASS = 'bg-[var(--hue-fill)]';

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
            const hue = usableHue('Progress', segment.hue);
            if (hue !== undefined && segment.variant !== undefined) {
                reportAuthoringError('[Progress] a segment has both hue and variant: the hue is drawn, variant is ignored. Drop one of them.');
            }
            kept.push({ ...segment, value: taken, hue });
        }
    }
    return kept;
}

// A start the bar can use: a finite number of 0 or more. Anything else is reported and ignored; a start not below the end is reported too (the span is empty).
function usableStart(from: number | undefined, value: number | undefined): number | undefined {
    if (from === undefined) {
        return undefined;
    }
    if (typeof from !== 'number' || !Number.isFinite(from) || from < 0) {
        reportAuthoringError(`[Progress] from is ${String(from)}: it takes a number of 0 or more, it is ignored.`);
        return undefined;
    }
    if (from >= (value ?? 0)) {
        reportAuthoringError(`[Progress] from (${from}) is not below value (${value ?? 0}): the span is empty, nothing is drawn.`);
    }
    return from;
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
    from,
    variant: variantProp,
    hue,
    segments,
    label,
    showValue = false,
    size = 'md',
    layout = 'stacked',
    valueLabel,
}: ProgressProps) {
    const variant = variantProp ?? 'default';
    const usableBarHue = segments === undefined ? usableHue('Progress', hue) : undefined;
    if (segments !== undefined && hue !== undefined && hue !== null) {
        reportAuthoringError('[Progress] hue is not used with segments: put a hue on each segment, this one is ignored.');
    }
    if (usableBarHue !== undefined && variantProp !== undefined) {
        reportAuthoringError('[Progress] has both hue and variant: the hue is drawn, variant is ignored. Drop one of them.');
    }
    if (segments !== undefined && value !== undefined) {
        reportAuthoringError('[Progress] has both value and segments: the segments are drawn, value is ignored. Drop one of them.');
    }
    if (segments === undefined && value === undefined) {
        reportAuthoringError('[Progress] needs a value or segments: the bar is drawn empty.');
    }
    if (from !== undefined && segments !== undefined) {
        reportAuthoringError('[Progress] from is not used with segments: it is ignored.');
    }
    const usableFrom = segments === undefined ? usableStart(from, value) : undefined;
    const parts = segments === undefined ? [] : cappedSegments(segments, max);
    const total = segments === undefined ? (value ?? 0) : parts.reduce((sum, part) => sum + part.value, 0);
    // A zero max or a non-numeric value would give NaN% (an invalid width): an unknown fraction draws as empty.
    const rawPct = (total / max) * 100;
    const pct = Number.isFinite(rawPct) ? Math.min(100, Math.max(0, rawPct)) : 0;
    const fromPct = usableFrom === undefined || !Number.isFinite((usableFrom / max) * 100) ? 0 : Math.min(100, (usableFrom / max) * 100);
    const spanEmpty = usableFrom !== undefined && usableFrom >= (value ?? 0);
    const shownValue = valueLabel ?? `${Math.round(pct)}%`;
    const isInline = layout === 'inline';

    // The track is outlined with the 3:1 token rather than filled with it: a fill that dark would hide the indicator (primary on it is 1.07:1 in the light theme), the outline keeps the extent readable and the fill distinguishable.
    const track = (
        <RadixProgress.Root
            value={total}
            max={max}
            // The label shown above the bar is also its accessible name.
            aria-label={typeof label === 'string' && label !== '' ? label : undefined}
            // Radix gives a percentage; a precise label (99.94% available) is what a screen reader should hear, and the words of the parts for a split bar.
            aria-valuetext={valueLabel ?? (segments === undefined ? (usableFrom === undefined ? undefined : `from ${usableFrom} to ${value ?? 0} of ${max}`) : segmentWords(segments))}
            className={`${classFor('Progress', 'layout', layout, TRACK_WIDTH, 'stacked')} overflow-hidden rounded-full bg-muted-bg ring-1 ring-progress-track ${classFor('Progress', 'size', size, TRACK_HEIGHT, 'md')}`}
        >
            {segments === undefined ? (
                <RadixProgress.Indicator
                    className={`h-full transition-all duration-300 ${usableBarHue === undefined ? classFor('Progress', 'variant', variant, INDICATOR_CLASSES, 'default') : HUE_FILL_CLASS}`}
                    style={{ ...(usableBarHue === undefined ? undefined : hueVariables(usableBarHue)), ...(usableFrom === undefined ? { width: `${pct}%` } : { marginLeft: `${fromPct}%`, width: `${spanEmpty ? 0 : Math.max(0, pct - fromPct)}%` }) }}
                />
            ) : (
                <div className="flex h-full w-full">
                    {parts.map((part, index) => (
                        <div
                            key={index}
                            data-progress-segment=""
                            className={`h-full shrink-0 transition-all duration-300 ${part.hue === undefined ? classFor('Progress', 'variant', part.variant, INDICATOR_CLASSES, 'default') : HUE_FILL_CLASS}`}
                            style={{ ...(part.hue === undefined ? undefined : hueVariables(part.hue)), width: `${(part.value / max) * 100}%` }}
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
