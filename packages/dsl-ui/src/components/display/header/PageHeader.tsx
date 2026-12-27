import React from 'react';

import { InPlaceHeader } from './_PageHeaderInPlace.js';
import { TrailPlacement } from './_PageHeaderTrailPlacement.js';
import type { IconComponent, IconName } from '../icons/iconByName.js';

export interface PageHeaderProps {
	title: string;
	subtitle?: string;
	/** Icon to render left of the title (compact mode, text-lg): a Lucide component, or an icon name when written in YAML (see iconByName). @iconProp */
	icon?: IconComponent | IconName;
	// Actions rendered to the right of the title (e.g. a button). ButtonAction carries
	// tag:action in addition to tag:button - both must be allowed here.
	/** @slot tag:button, tag:action */
	headerActions?: React.ReactNode;
	/**
	 * 'sm' = compact header (text-base font-semibold, no margin) on one line with its subtitle and `headerActions`; an h2 unless `level` says 1.
	 * Default = page-level (text-2xl).
	 */
	size?: 'default' | 'sm';
	/**
	 * Size 'sm' only: the heading level, 1 when the header is the one title of its page, 2 for a section.
	 * @default 2
	 */
	level?: 1 | 2;
	/** 'page' (default) renders in the page. 'trail' moves the whole header into the host's HeaderActionsSlot as one row; without a slot it renders in the page. */
	placement?: 'page' | 'trail';
}

/**
 * @registryCategory composite
 * @registryTags header
 * @requiresContextWhen HeaderActionsContext placement=trail
 */
export function PageHeader({ placement = 'page', ...props }: PageHeaderProps) {
	// The slot lookup lives in a child: a PageHeader works without any provider, so it must not register as requiring one.
	return placement === 'trail' && props.size !== 'sm' ? <TrailPlacement {...props} /> : <InPlaceHeader {...props} />;
}
