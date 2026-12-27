import React from 'react';

/** The look of a highlighted match: the soft warning tint, with the text colour kept. */
const MARK_CLASS = 'rounded-sm bg-warning/40 text-content';
// Not colour alone: the active match is also bold and underlined.
const ACTIVE_MARK_CLASS = 'rounded-sm bg-primary font-semibold text-on-primary underline decoration-2 underline-offset-2';

/** One highlighted match. `active` draws it stronger and gives it `data-active`; `current` adds `aria-current` (only one element of a text should carry it). */
export function HighlightMark({ active = false, current = active, children }: { active?: boolean; current?: boolean; children: React.ReactNode }): React.ReactElement {
	return (
		<mark data-active={active ? 'true' : undefined} aria-current={current ? 'true' : undefined} className={active ? ACTIVE_MARK_CLASS : MARK_CLASS}>
			{children}
		</mark>
	);
}
