import React from 'react';
import { X } from 'lucide-react';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { reportAuthoringError } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { hueVariables, usableHue } from '@dsl-ui/utils/colors/hueColors.js';

export interface TagProps {
    label: string;
    color?: 'default' | 'blue' | 'green' | 'red' | 'yellow' | 'purple';
    onRemove?: () => void;
    /**
     * A hue angle from 0 to 360, for a colour computed from data (a step's order): the tint, a 1px border and the ink of that hue, readable in both
     * themes. Same drawing as the numeric `hue` of Badge; it wins over `color` (reported when both are written). 360 is the same hue as 0; another
     * number wraps modulo 360 (reported); a value that is not a number is ignored (reported).
     */
    hue?: number;
    /** The border is dashed: a step that is planned, optional or not run yet. Needs a numeric `hue`: without one it is reported and ignored. Default false. */
    dashed?: boolean;
}

// A hue given as a number: the colours come from the inline --hue-* variables (hueColors.ts), the class names stay written out in full.
const NUMERIC_HUE_CLASSES = 'border border-[var(--hue-fill)] bg-[var(--hue-tint)] text-[var(--hue-ink)]';

const REMOVE_BTN_CLASS = 'ml-0.5 rounded-full hover:opacity-70 focus:outline-none focus:ring-1 focus:ring-current';

// violations-suppress: tailwind/no-raw-color-class intentional tag palette - semantic distinction, not status colors
const COLOR_CLASSES: Record<NonNullable<TagProps['color']>, string> = {
    default: 'bg-muted-bg text-muted',
    blue:    'bg-blue-100 text-blue-800',
    green:   'bg-green-100 text-green-800',
    red:     'bg-red-100 text-red-800',
    yellow:  'bg-yellow-100 text-yellow-800',
    purple:  'bg-purple-100 text-purple-800',
};

/**
 * @registryCategory atomic
 * @registryTags tag chip label
 */
export function Tag({ label, color, hue: hueProp, dashed = false, onRemove }: TagProps) {
    const numericHue = usableHue('Tag', hueProp);
    if (numericHue !== undefined && color !== undefined) {
        reportAuthoringError(`[Tag] "${label}" has both hue and color: the hue is drawn, color is ignored. Drop one of them.`);
    }
    if (dashed === true && numericHue === undefined) {
        reportAuthoringError(`[Tag] "${label}" has dashed without a numeric hue: the dashed border belongs to a hue given as a number (0 to 360), it is ignored.`);
    }
    const tone = numericHue === undefined
        ? classFor('Tag', 'color', color ?? 'default', COLOR_CLASSES, 'default')
        : `${NUMERIC_HUE_CLASSES}${dashed === true ? ' border-dashed' : ''}`;
    return (
        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`} style={numericHue === undefined ? undefined : hueVariables(numericHue)}>
            {label}
            {onRemove && (
                <button
                    type="button"
                    onClick={onRemove}
                    aria-label={`Remove ${label}`}
                    className={REMOVE_BTN_CLASS}
                >
                    <X size={10} />
                </button>
            )}
        </span>
    );
}
