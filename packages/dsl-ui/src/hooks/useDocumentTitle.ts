import { useEffect } from 'react';

/**
 * Sets the browser tab title while the component is mounted; the previous title comes back on unmount or when the title changes.
 * An empty, whitespace-only, `null` or `undefined` title leaves the tab as it is.
 */
export function useDocumentTitle(title: string | null | undefined): void {
	useEffect(() => {
		const next = (title ?? '').trim();
		if (next === '' || typeof document === 'undefined') {
			return;
		}
		const before = document.title;
		document.title = next;
		return () => {
			document.title = before;
		};
	}, [title]);
}
