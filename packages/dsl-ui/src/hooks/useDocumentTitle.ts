import { useEffect } from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

interface TitleClaim {
	title: string;
}

// The claims of the mounted components, oldest first: the newest one is the tab title. What the tab showed before the first claim comes back
// when the last one goes. A stack, not a saved copy per hook, so components that unmount out of order never restore a stale title.
const claims: TitleClaim[] = [];
let original: string | undefined;

function apply(): void {
	const top = claims[claims.length - 1];
	if (top !== undefined) {
		document.title = top.title;
	} else if (original !== undefined) {
		document.title = original;
		original = undefined;
	}
}

/**
 * Sets the browser tab title while the component is mounted; the previous title comes back on unmount or when the title changes. When several
 * components set one, the most recently mounted wins, and each unmount hands the title to the one under it. An empty, whitespace-only, `null`
 * or `undefined` title leaves the tab as it is; any other non-text value is reported once and treated the same way.
 */
export function useDocumentTitle(title: string | null | undefined): void {
	useEffect(() => {
		if (title !== null && title !== undefined && typeof title !== 'string') {
			reportAuthoringMistakeByKey('useDocumentTitle', () => `useDocumentTitle: the title must be a text, received ${typeof title}; the tab title is left as it is.`);
			return;
		}
		const next = (title ?? '').trim();
		if (next === '' || typeof document === 'undefined') {
			return;
		}
		if (claims.length === 0) {
			original = document.title;
		}
		const claim: TitleClaim = { title: next };
		claims.push(claim);
		apply();
		return () => {
			claims.splice(claims.indexOf(claim), 1);
			apply();
		};
	}, [title]);
}
