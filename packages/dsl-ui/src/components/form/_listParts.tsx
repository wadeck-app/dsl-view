import { ChevronDown } from 'lucide-react';
import { useLayoutEffect, useState } from 'react';

// What the fields with a suggestion list share, so that every list closes the same obvious ways (a visible chevron, Escape, a press outside, leaving
// the field, a pick) and none covers the actions of its dialog (user, 2026-12-24).

// The list is at most 15rem high and never taller than the room Radix finds inside its boundary (see `modalBodyOf`): it scrolls inside.
// Written in full: Tailwind reads the source text.
export const LIST_CONTENT_CLASS = 'z-50 w-[var(--radix-popover-trigger-width)] bg-surface border border-border rounded shadow-md max-h-[min(15rem,var(--radix-popover-content-available-height))] overflow-y-auto';

/** The body of the Dialog or Drawer a field sits in (marked `data-modal-body`): the boundary of its list, which then stays clear of the footer. */
export function modalBodyOf(element: Element | null | undefined): Element | undefined {
	return element?.closest('[data-modal-body]') ?? undefined;
}

/**
 * The side a list opens on. In the body of a dialog the room below a field near the bottom can be a single row while there is plenty above: the list
 * then opens above. Decided when the list opens; outside a dialog it is always below (Radix still flips it when the viewport has no room).
 */
export function useListSide(open: boolean, anchor: Element | null): 'top' | 'bottom' {
	const [side, setSide] = useState<'top' | 'bottom'>('bottom');
	useLayoutEffect(() => {
		if (!open || anchor === null) {
			return;
		}
		const body = modalBodyOf(anchor);
		if (body === undefined) {
			setSide('bottom');
			return;
		}
		const room = body.getBoundingClientRect();
		const field = anchor.getBoundingClientRect();
		const below = room.bottom - field.bottom;
		const above = field.top - room.top;
		setSide(below < 180 && above > below ? 'top' : 'bottom');
	}, [open, anchor]);
	return side;
}

// Full class names: Tailwind reads the source text.
const CHEVRON_BUTTON_CLASS = 'absolute top-1/2 -translate-y-1/2 rounded p-1 text-muted hover:text-content focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:opacity-50 disabled:cursor-not-allowed';

export interface ListChevronProps {
	open: boolean;
	/** The id of the list while it is open (aria-controls). */
	listId: string;
	disabled?: boolean;
	onToggle: () => void;
	/** Where it sits in the field: the right offset class (`right-1` by default; `right-8` next to a clear button). */
	rightClass?: string;
}

/**
 * The chevron at the end of a field with a list: it shows the list or closes it. It never takes the focus from the field (mouse down is cancelled)
 * and stays out of the tab order, since the keyboard has ArrowDown and Escape. The parent is `relative`.
 */
export function ListChevron({ open, listId, disabled, onToggle, rightClass = 'right-1' }: ListChevronProps) {
	return (
		<button
			type="button"
			tabIndex={-1}
			disabled={disabled}
			aria-label={open ? 'Hide options' : 'Show options'}
			aria-expanded={open}
			aria-controls={open ? listId : undefined}
			onMouseDown={e => e.preventDefault()}
			onClick={onToggle}
			className={`${CHEVRON_BUTTON_CLASS} ${rightClass}`}
		>
			<ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} />
		</button>
	);
}
