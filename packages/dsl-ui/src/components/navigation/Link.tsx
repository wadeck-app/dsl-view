import React from 'react';
import { ExternalLink } from 'lucide-react';
import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';
import { usableLinkTarget } from './AppLink.js';

type LinkVariant = 'default' | 'muted' | 'danger';

export interface LinkProps {
	href: string;
	label: string;
	external?: boolean;
	variant?: LinkVariant;
}

// @formatter:off
const VARIANT_CLASSES: Record<LinkVariant, string> = {
	default: 'text-primary hover:underline',
	muted:   'text-muted hover:text-content',
	danger:  'text-danger hover:underline',
};
// @formatter:on

/**
 * A target that is not usable (`javascript:`, `data:`, a protocol-relative `//host`, a leading space, a non-http scheme when `external`) is reported once
 * and the label is shown as plain text, like every other link-capable component: a bad target never becomes a dangerous or dead anchor.
 *
 * @registryCategory atomic
 * @registryTags link anchor navigation
 */
export function Link({ href, label, external = false, variant = 'default' }: LinkProps) {
	const target = usableLinkTarget(href, external, 'Link');
	if (target === undefined) {
		return <span className="inline-flex items-center text-sm text-muted">{label}</span>;
	}
	return (
		<a
			href={target}
			className={`inline-flex items-center text-sm transition-colors ${classFor('Link', 'variant', variant, VARIANT_CLASSES, 'default')}`}
			{...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
		>
			{label}
			{external && <ExternalLink className="ml-0.5 h-3 w-3 inline" aria-hidden="true" />}
		</a>
	);
}
