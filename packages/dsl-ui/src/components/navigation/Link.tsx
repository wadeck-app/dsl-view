import React from 'react';
import { ExternalLink } from 'lucide-react';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { usableLinkTarget } from './AppLink.js';

type LinkVariant = 'default' | 'muted' | 'danger' | 'inherit';
type LinkSize = 'sm' | 'inherit';

export interface LinkProps {
	href: string;
	label: string;
	external?: boolean;
	/** With `external`: draws the small arrow icon after the label. `false` opens the new tab without it (a link inside a line of text). @default true */
	externalIcon?: boolean;
	/** With `external`: the absolute address opens in the current tab instead of a new one (an address whose response does the work without leaving the page, like an endpoint that opens a file on the machine). Without `external` it is reported and ignored. @default false */
	sameTab?: boolean;
	variant?: LinkVariant;
	/** `sm` (default) is small text; `inherit` takes the text size of the line around it (a link inside a log line or a sentence). */
	size?: LinkSize;
	/**
	 * What is drawn in the anchor instead of `label` (the label with a search match marked). `label` stays the plain text: it is what is shown when the target is not usable.
	 * @slot tag:atomic
	 */
	children?: React.ReactNode;
}

// @formatter:off
const VARIANT_CLASSES: Record<LinkVariant, string> = {
	default: 'text-primary hover:underline',
	muted:   'text-muted hover:text-content',
	danger:  'text-danger hover:underline',
	// Inside a line of text (a log line): the colour of the line, underlined, a little dimmer until hovered.
	inherit: 'text-inherit underline opacity-80 hover:opacity-100',
};
const SIZE_CLASSES: Record<LinkSize, string> = { sm: 'text-sm', inherit: 'text-[length:inherit]' };
// @formatter:on

/**
 * A target that is not usable (`javascript:`, `data:`, a protocol-relative `//host`, a leading space, a non-http scheme when `external`) is reported once
 * and the label is shown as plain text, like every other link-capable component: a bad target never becomes a dangerous or dead anchor.
 *
 * @registryCategory atomic
 * @registryTags link anchor navigation
 */
export function Link({ href, label, external = false, externalIcon = true, sameTab = false, variant = 'default', size = 'sm', children }: LinkProps) {
	const target = usableLinkTarget(href, external, 'Link');
	if (sameTab && !external) {
		reportAuthoringMistake('[Link] sameTab needs external: a page address already opens in the current tab. It is ignored.');
	}
	if (target === undefined) {
		return <span className="inline-flex items-center text-sm text-muted">{label}</span>;
	}
	return (
		<a
			href={target}
			className={`inline-flex items-center ${classFor('Link', 'size', size, SIZE_CLASSES, 'sm')} transition-colors ${classFor('Link', 'variant', variant, VARIANT_CLASSES, 'default')}`}
			{...(external ? { ...(sameTab ? {} : { target: '_blank' }), rel: 'noopener noreferrer' } : {})}
		>
			{children ?? label}
			{external && externalIcon && <ExternalLink className="ml-0.5 h-3 w-3 inline" aria-hidden="true" />}
		</a>
	);
}
