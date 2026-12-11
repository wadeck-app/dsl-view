import { useCallback, useEffect, useRef } from 'react';

/**
 * Remembers which element had the focus when a modal opened and returns a function that gives it back.
 *
 * The opener is read while rendering, before the commit: a field with React's `autoFocus` takes the focus during the commit, so
 * by the time an effect (or Radix's own focus scope) runs, `activeElement` is already inside the modal and the focus would never go back.
 * It starts from "closed" even when the modal mounts already open (a caller that renders it conditionally): that first render counts as "just opened".
 */
export function useOpenerFocus(isOpen: boolean): () => void {
	const openerRef = useRef<Element | null>(null);
	const wasOpenRef = useRef(false);
	if (isOpen && !wasOpenRef.current) {
		openerRef.current = document.activeElement;
	}
	useEffect(() => {
		wasOpenRef.current = isOpen;
	}, [isOpen]);

	return useCallback(() => {
		const opener = openerRef.current;
		if (opener instanceof HTMLElement && opener.isConnected) {
			opener.focus();
		}
	}, []);
}
