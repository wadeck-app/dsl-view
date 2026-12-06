import { ChevronLeft, ChevronRight } from 'lucide-react';
import React from 'react';

import { Button } from '../controls/_Button.js';

/** What a container hands to `RangeNav`: the range shown and whether it can move either way. */
export type RangeNavData = {
    /** The range shown, already formatted (a date range, a page name). */
    label: string;
    /** True when there is nothing before the range shown. */
    atStart: boolean;
    /** True when there is nothing after the range shown. */
    atEnd: boolean;
};

export interface RangeNavProps extends RangeNavData {
    /** Called with -1 for the previous range and 1 for the next one. */
    onShift: (step: -1 | 1) => void;
    /** Called by the "Latest" button. Without it the button is not drawn. */
    onLatest?: () => void;
    /** What one step moves by, used in the accessible name and the disabled reasons: "week", "page". @default 'range' */
    noun?: string;
}

/** The step an arrow key asks for: -1 for the left arrow, 1 for the right arrow, 0 for any other key. */
export function rangeKeyStep(key: string): -1 | 0 | 1 {
    return key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
}

/**
 * A key handler for a chart or list that moves with the arrows: left = earlier, right = later. Other keys, and any key
 * with a modifier, are left alone. A step that would leave the range is swallowed (the default action is prevented, `onShift`
 * is not called). With no `range` (nothing to move through) every key is left alone.
 */
export function rangeKeyHandler(range: Pick<RangeNavData, 'atStart' | 'atEnd'> | null, onShift: (step: -1 | 1) => void): (e: React.KeyboardEvent<HTMLElement>) => void {
    return (e) => {
        if (!range || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) {
            return;
        }
        const step = rangeKeyStep(e.key);
        if (step === 0) {
            return;
        }
        e.preventDefault();
        if (!(step < 0 ? range.atStart : range.atEnd)) {
            onShift(step);
        }
    };
}

/**
 * Previous / the range shown / Next / Latest: moves through a sequence of ranges (weeks, months, pages of a report).
 * It holds no state: the container keeps the range and passes `label`, `atStart` and `atEnd`. Built like `Pagination`.
 * Not in the YAML registry: it takes callbacks only a React caller can give.
 */
export function RangeNav({ label, atStart, atEnd, onShift, onLatest, noun = 'range' }: RangeNavProps) {
    return (
        <div role="group" aria-label={`Move by ${noun}`} className="flex items-center gap-2 text-sm text-muted">
            <Button variant="secondary" size="sm" onClick={() => onShift(-1)} disabled={atStart} disabledReason={atStart ? `This is the first ${noun}.` : undefined} className="disabled:opacity-30">
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
            </Button>
            <span aria-live="polite" className="text-content">
                {label}
            </span>
            <Button variant="secondary" size="sm" onClick={() => onShift(1)} disabled={atEnd} disabledReason={atEnd ? `This is the last ${noun}.` : undefined} className="disabled:opacity-30">
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            {onLatest ? (
                <Button variant="secondary" size="sm" onClick={onLatest} disabled={atEnd} disabledReason={atEnd ? `You are on the latest ${noun}.` : undefined} className="disabled:opacity-30">
                    Latest
                </Button>
            ) : null}
        </div>
    );
}
