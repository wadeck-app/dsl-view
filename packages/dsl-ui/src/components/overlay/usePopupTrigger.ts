import { useEffect, useRef } from 'react';

const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Radix anchors a popup on a wrapper span around the trigger. The wrapper cannot take focus and is not what
 * assistive technology lands on, so two things go wrong without help: closing the popup returns focus to the
 * wrapper (the user ends up on <body>), and `aria-expanded` / `aria-haspopup` sit on the wrapper instead of on the
 * control (and so does `aria-controls`, copied from the wrapper, where Radix writes the content id only while open). A trigger is often a component that forwards no props (a kebab button), so the attributes are set on the
 * DOM node of the focusable control inside the wrapper.
 *
 * Spread `ref` on the wrapper span and pass `onCloseAutoFocus` to the Radix `Content`.
 */
export function usePopupTrigger(open: boolean, popup: 'menu' | 'dialog') {
	const ref = useRef<HTMLSpanElement>(null);
	// The content id this hook wrote on the control: a control that sets its own aria-controls keeps it.
	const written = useRef<string | null>(null);

	function control() {
		return ref.current?.querySelector<HTMLElement>(FOCUSABLE) ?? null;
	}

	// No dependency list on purpose: the trigger element can be swapped by a parent render without `open` changing.
	useEffect(() => {
		const element = ref.current?.querySelector<HTMLElement>(FOCUSABLE);
		element?.setAttribute('aria-haspopup', popup);
		element?.setAttribute('aria-expanded', String(open));
		if (element === undefined || element === null) {
			return;
		}
		const contentId = ref.current?.getAttribute('aria-controls');
		const current = element.getAttribute('aria-controls');
		if (open && contentId && (current === null || current === written.current)) {
			element.setAttribute('aria-controls', contentId);
			written.current = contentId;
		} else if (current !== null && current === written.current) {
			element.removeAttribute('aria-controls');
			written.current = null;
		}
	});

	return {
		ref,
		onCloseAutoFocus: (event: Event) => {
			event.preventDefault();
			// Only hand focus back when it has nowhere else to be: on <body> (the content that held it is gone) or still inside
			// the closing content. When the user just clicked another control (the trigger of another popup that is now
			// opening), taking focus from it would make that popup read "focus left me" and close at once.
			const active = document.activeElement;
			const closing = event.target instanceof Node ? event.target : null;
			if (active === null || active === document.body || closing?.contains(active)) {
				control()?.focus();
			}
		},
	};
}
