import React, { useEffect } from 'react';

// The page behind a modal does not scroll. Radix locks it through react-remove-scroll, which inserts a <style> element: a host whose CSP says
// `style-src 'self'` blocks it. So the modals of dsl-ui draw their own backdrop (this component, instead of `RadixDialog.Overlay`) and lock the
// scroll through the CSSOM (`element.style.x = ...`), which a CSP allows. Focus trap, aria-hidden on the rest, Escape and outside-press stay Radix's.
// Nested modals share one lock: the first to open saves the body styles, the last to close restores them.
let lockCount = 0;
let saved: { overflow: string; paddingRight: string } | null = null;

function lockBodyScroll(): void {
	if (lockCount === 0) {
		const body = document.body;
		saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
		// The scrollbar leaves with the overflow: its width is added as padding so the page does not jump sideways.
		const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
		if (scrollbarWidth > 0) {
			body.style.paddingRight = `${(Number.parseFloat(getComputedStyle(body).paddingRight) || 0) + scrollbarWidth}px`;
		}
		body.style.overflow = 'hidden';
	}
	lockCount += 1;
}

function unlockBodyScroll(): void {
	lockCount -= 1;
	if (lockCount === 0 && saved !== null) {
		document.body.style.overflow = saved.overflow;
		document.body.style.paddingRight = saved.paddingRight;
		saved = null;
	}
}

/** Locks the scroll of the page while `active` (default) and the caller is mounted. */
export function useBodyScrollLock(active = true): void {
	useEffect(() => {
		if (!active) {
			return undefined;
		}
		lockBodyScroll();
		return unlockBodyScroll;
	}, [active]);
}

export interface ModalBackdropProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'style'> {
	/** The page behind is locked only while this holds (a drawer that is sliding out no longer locks it). @default true */
	locked?: boolean;
	inert?: boolean;
}

/**
 * The backdrop of a modal: a plain element, not `RadixDialog.Overlay`. It takes the pointer events that the Radix content switches off on the page, so a
 * press on it reaches the dismiss handler of the dialog and a wheel over it does not scroll anything behind.
 */
export function ModalBackdrop({ locked = true, children, ...rest }: ModalBackdropProps) {
	useBodyScrollLock(locked);
	return (
		<div {...rest} style={{ pointerEvents: 'auto' }}>
			{children}
		</div>
	);
}
