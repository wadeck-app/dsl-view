import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { MAX_WIDTH_CLASSES, type PageContentMaxWidth } from '../layout/sections/PageContent.js';

export interface BackLinkProps {
	/** Target path. Defaults to one path segment up from the current location. */
	to?: string;
	label?: string;
	/** The link alone, without its sticky row and its bottom margin: for a row of crumbs the page draws itself (the link, then the names of its parents). @default false */
	inline?: boolean;
	/**
	 * What follows the link in its row (the names of the parents of the page, as text): the row stays sticky, with the page background and its bleed into the page padding.
	 * Not with `inline`. @slot tag:atomic, tag:composite
	 */
	children?: React.ReactNode;
	/** The content of the row (the link and its children) follows a centred column of this width (the names of `PageContent`) while the row keeps the page background across the whole width. Unset: the full width. */
	maxWidth?: PageContentMaxWidth;
}

// Exported so any page header that needs its own layout still sits at the same offsets. A
// consumer grew a second, hand-rolled back link with different padding, which put its arrow
// 9px above every other page's; sharing the strings is what makes that impossible rather
// than merely fixed.
// @formatter:off
/**
 * The row wrapper: sticky, page-background, and the vertical padding every header shares.
 *
 * `flex` is load-bearing. Left as a block, the inline-flex link sits on a text line whose
 * strut pushes it a pixel below the padding edge, while a header that wraps its crumbs in a
 * flex row gets the exact offset -- measured at y=65 against y=64 in the browser. Making
 * every header lay out the same way is what removes that pixel rather than compensating for
 * it somewhere.
 */
export const BACK_ROW_CLS  = 'sticky top-[var(--app-shell-bar-height,0px)] z-10 bg-bg py-2 -mx-4 px-4 flex items-center';
/** The link itself, without the bottom margin a single-line header needs. */
export const BACK_LINK_CLS = 'inline-flex items-center gap-1 text-sm text-muted hover:text-content';
// @formatter:on

const CLS = `${BACK_LINK_CLS} mb-4`;

/**
 * @registryCategory atomic
 * @registryTags back navigation link
 */
export function BackLink({ to, label = 'Back', inline = false, children, maxWidth }: BackLinkProps) {
	const location = useLocation();
	// When no explicit `to`, go up one path segment: /jobs/foo/logs -> /jobs/foo
	const resolvedTo = to ?? (location.pathname.split('/').slice(0, -1).join('/') || '/');
	if (inline) {
		if (children !== undefined && children !== null) {
			reportAuthoringMistake('[BackLink] inline is the link alone: children and maxWidth are ignored. Remove inline to draw the crumbs after the link.');
		}
		return (
			<Link to={resolvedTo} className={BACK_LINK_CLS}>
				<ArrowLeft size={14} />{label}
			</Link>
		);
	}
	const hasCrumbs = children !== undefined && children !== null;
	const knownWidth = maxWidth !== undefined && Object.prototype.hasOwnProperty.call(MAX_WIDTH_CLASSES, maxWidth);
	if (maxWidth !== undefined && !knownWidth) {
		reportAuthoringMistake(`[BackLink] unknown maxWidth "${String(maxWidth)}". Valid widths: ${Object.keys(MAX_WIDTH_CLASSES).join(', ')}. The row is not narrowed.`, console.error);
	}
	if (hasCrumbs || knownWidth) {
		return (
			<div className={BACK_ROW_CLS}>
				<div className={`flex w-full min-w-0 items-center gap-2${knownWidth ? ` mx-auto ${MAX_WIDTH_CLASSES[maxWidth]}` : ''}`}>
					<Link to={resolvedTo} className={BACK_LINK_CLS}>
						<ArrowLeft size={14} />{label}
					</Link>
					{children}
				</div>
			</div>
		);
	}
	return (
		<div className={BACK_ROW_CLS}>
			<Link to={resolvedTo} className={CLS}>
				<ArrowLeft size={14} />{label}
			</Link>
		</div>
	);
}
