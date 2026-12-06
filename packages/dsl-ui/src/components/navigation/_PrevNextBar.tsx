import { ChevronLeft, ChevronRight } from 'lucide-react';
import React from 'react';

import { Button } from '../controls/_Button.js';

export interface PrevNextBarProps {
	/** Visible text of the first button ("Prev", "Previous"). */
	previousText: string;
	/** Visible text of the second button ("Next"). */
	nextText: string;
	/** Accessible name of the first button when it must say more than its text ("Previous week"); it must contain the text. */
	previousName?: string;
	/** Accessible name of the second button; it must contain the text. */
	nextName?: string;
	atStart: boolean;
	atEnd: boolean;
	onPrevious: () => void;
	onNext: () => void;
	/** Why the first button is off, shown when it is disabled. */
	previousReason?: string;
	/** Why the second button is off, shown when it is disabled. */
	nextReason?: string;
	/** Toolbar scale of the buttons: `xs` (22px) or `sm` (26px). */
	size: 'xs' | 'sm';
	/** The middle: the page or the range shown. */
	children: React.ReactNode;
	/** After the second button (a "Latest" button). */
	after?: React.ReactNode;
	/** Accessible name of the group; without it the bar is not a group. */
	ariaLabel?: string;
	className?: string;
}

/**
 * Previous / the thing shown / Next, the one markup behind `Pagination` and `RangeNav`: two secondary buttons with a chevron each around a
 * label. The disabled look is the button's own.
 */
export function PrevNextBar({
	previousText,
	nextText,
	previousName,
	nextName,
	atStart,
	atEnd,
	onPrevious,
	onNext,
	previousReason,
	nextReason,
	size,
	children,
	after,
	ariaLabel,
	className,
}: PrevNextBarProps) {
	return (
		<div role={ariaLabel === undefined ? undefined : 'group'} aria-label={ariaLabel} className={`flex items-center gap-2 text-sm text-muted${className === undefined ? '' : ` ${className}`}`}>
			<Button variant="secondary" size={size} onClick={onPrevious} disabled={atStart} disabledReason={atStart ? previousReason : undefined} aria-label={previousName}>
				<ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
				{previousText}
			</Button>
			{children}
			<Button variant="secondary" size={size} onClick={onNext} disabled={atEnd} disabledReason={atEnd ? nextReason : undefined} aria-label={nextName}>
				{nextText}
				<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
			</Button>
			{after}
		</div>
	);
}
