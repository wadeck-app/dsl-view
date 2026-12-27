import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { AppLink, usableLinkTarget } from './AppLink.js';

export interface ExternalSvgLinkProps {
	/** An http:, https: or mailto: URL. Any other target is reported once in the console and the shape is drawn without a link. */
	href: string;
	/** Accessible name of the mark (required: a link with no name is not allowed). The text " (opens an external page)" is added to it. */
	label: string;
	/** The shape or the group the link wraps. */
	children: React.ReactNode;
}

// An SVG anchor has no outline of its own: the ring is drawn on the focused anchor so a keyboard user sees which mark is selected.
const FOCUS_RING = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary';

/**
 * A link around a shape inside an SVG chart, for a mark that opens an external page. A mark cannot hold an icon, so
 * the accessible name says that the page is external. It opens in a new tab with `noopener noreferrer`, like
 * `Link external`. For text, use `Link` with `external`.
 * Not in the YAML registry: it only exists inside an an SVG element the caller draws.
 */
export function ExternalSvgLink({ href, label, children }: ExternalSvgLinkProps) {
	const target = usableLinkTarget(href, true, 'ExternalSvgLink');
	if (target === undefined) {
		return <>{children}</>;
	}
	if (typeof label !== 'string' || label.trim() === '') {
		reportAuthoringMistake('[ExternalSvgLink] label must be a non-empty text (the accessible name of the mark): the shape is drawn without a link.', console.error);
		return <>{children}</>;
	}
	return (
		<AppLink href={target} external aria-label={`${label} (opens an external page)`} className={FOCUS_RING}>
			{children}
		</AppLink>
	);
}
