import React, { useState } from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { useOverflowsY } from '@dsl-ui/utils/dom/useOverflowsY.js';
import type { BadgeVariant } from '../labels/Badge.js';

// @formatter:off
// The subtle pairs of Badge, so a view can swap a Badge for a Notice (same `label` and `variant`).
const VARIANT_CLASSES: Record<BadgeVariant, string> = {
	default: 'bg-muted-bg text-muted',
	primary: 'bg-primary-light text-primary',
	success: 'bg-success-bg text-success-text',
	warning: 'bg-warning-bg text-warning-text',
	danger:  'bg-danger-bg text-danger-text',
	info:    'bg-info-bg text-info-text',
};
// @formatter:on

// Written out in full: Tailwind finds classes by scanning the source text.
const LINE_CLAMP: Record<number, string> = {
	1: 'line-clamp-1', 2: 'line-clamp-2', 3: 'line-clamp-3', 4: 'line-clamp-4', 5: 'line-clamp-5',
	6: 'line-clamp-6',
};
const DEFAULT_MAX_LINES = 3;
const MAX_LINES_LIMIT = 6;


export interface NoticeProps {
	/** The message. Named like `Badge.label`. */
	label: string;
	/** Same names as `Badge.variant`. Default `info`. */
	variant?: BadgeVariant;
	/** Label of the button that expands a long message. Default "Show more". */
	showMoreLabel?: string;
	/** Label of the button that collapses it again. Default "Show less". */
	showLessLabel?: string;
	/** Lines shown before "Show more" (1 to 6). Default 3. Raise it for a sentence that lists several names; a value outside 1 to 6 is reported and 3 is used. */
	maxLines?: number;
}

/**
 * A short message that WRAPS: the feedback of an action ("saved, but 1 event was not delivered") in a narrow column, where
 * `Badge` keeps one line and overflows. A message longer than three lines (a replay command, say) is clamped and can be
 * expanded: nothing is cut for good. A danger notice is announced as an alert, the others as a status.
 *
 * For a sentence or two: no actions, no dismissal, no rich content.
 *
 * @registryCategory atomic
 * @registryTags notice message feedback alert banner
 */
export function Notice({ label, variant = 'info', showMoreLabel = 'Show more', showLessLabel = 'Show less', maxLines = DEFAULT_MAX_LINES }: NoticeProps): React.ReactElement | null {
	const [expanded, setExpanded] = useState(false);
	// Measured, not guessed from the length: a short text can wrap past three lines in a narrow column, a long one can fit.
	const { ref, overflows } = useOverflowsY<HTMLParagraphElement>(!expanded, [label]);
	if (!label) {
		return null;
	}
	const linesOk = Number.isInteger(maxLines) && maxLines >= 1 && maxLines <= MAX_LINES_LIMIT;
	if (!linesOk) {
		reportAuthoringMistake(`[Notice] maxLines must be a whole number from 1 to ${MAX_LINES_LIMIT}, got ${String(maxLines)}: using ${DEFAULT_MAX_LINES}.`);
	}
	const clampClass = LINE_CLAMP[linesOk ? maxLines : DEFAULT_MAX_LINES];
	const isLong = overflows || expanded;
	return (
		<div
			role={variant === 'danger' ? 'alert' : 'status'}
			data-variant={Object.prototype.hasOwnProperty.call(VARIANT_CLASSES, variant) ? variant : 'info'}
			className={`min-w-0 break-words rounded px-3 py-2 text-sm leading-snug ${classFor('Notice', 'variant', variant, VARIANT_CLASSES, 'info')}`}
		>
			<p ref={ref} className={`m-0 ${expanded ? '' : clampClass}`}>{label}</p>
			{isLong && (
				// A link-like control inside a tinted box: it keeps the colour of the text.
				<button
					type="button"
					aria-expanded={expanded}
					className="mt-1 cursor-pointer border-0 bg-transparent p-0 text-xs font-medium underline"
					onClick={() => setExpanded(value => !value)}
				>
					{expanded ? showLessLabel : showMoreLabel}
				</button>
			)}
		</div>
	);
}
