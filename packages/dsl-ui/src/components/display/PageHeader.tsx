import React from 'react';

import { resolveIconProp } from './iconByName.js';
import type { IconComponent, IconName } from './iconByName.js';
import { HeaderActions, useHasHeaderActionsSlot } from '../layout/HeaderActions.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';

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

// Each layout renders only some of the props. Dropping the others silently hides authoring mistakes, so say so once.
function warnIgnored(layout: string, ignored: string[]): void {
	if (ignored.length > 0) {
		reportAuthoringMistake(`[PageHeader] ${layout} does not render ${ignored.join(', ')}: it is ignored.`);
	}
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

function TrailPlacement(props: PageHeaderProps) {
	const hasSlot = useHasHeaderActionsSlot();
	if (!hasSlot) {
		return <InPlaceHeader {...props} />;
	}
	return (
		<HeaderActions>
			<TrailRow {...props} />
		</HeaderActions>
	);
}

// One flex row: icon, the h1, the subtitle, then the actions pushed to the end. No margins: the host owns the spacing.
function TrailRow({ title, subtitle, icon, headerActions }: PageHeaderProps) {
	const Icon = resolveIconProp(icon, 'PageHeader');
	return (
		<div className="flex min-w-0 flex-1 items-center gap-2">
			{Icon && <Icon className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />}
			<h1 className="max-w-[70%] shrink-0 truncate text-lg font-semibold text-content">{title}</h1>
			{subtitle && <p className="min-w-0 truncate text-sm text-muted">{subtitle}</p>}
			{headerActions && <div className="ml-auto flex items-center gap-2">{headerActions}</div>}
		</div>
	);
}

function InPlaceHeader({ title, subtitle, icon, headerActions, size = 'default', level }: PageHeaderProps) {
	const Icon = resolveIconProp(icon, 'PageHeader');
	if (size === 'sm') {
		warnIgnored('size "sm"', Icon ? ['icon'] : []);
		const Heading = level === 1 ? 'h1' : 'h2';
		const heading = <Heading className="shrink-0 text-base font-semibold text-content">{title}</Heading>;
		if (!subtitle && !headerActions) {
			return heading;
		}
		return (
			<div className="flex min-w-0 items-center gap-2">
				{heading}
				{subtitle && <p className="min-w-0 truncate text-sm text-muted">{subtitle}</p>}
				{headerActions && <div className="ml-auto flex items-center gap-2">{headerActions}</div>}
			</div>
		);
	}
	warnIgnored('a header that is not size "sm"', level === undefined ? [] : ['level']);
	if (Icon) {
		warnIgnored('an icon header', headerActions ? ['headerActions'] : []);
		return (
			<div className="mb-3 flex items-center gap-2">
				<Icon className="h-5 w-5 text-muted" aria-hidden="true" />
				<h1 className="text-lg font-semibold text-content">{title}</h1>
				{subtitle && <p className="text-sm text-muted">{subtitle}</p>}
			</div>
		);
	}
	if (headerActions) {
		warnIgnored('a header with headerActions', subtitle ? ['subtitle'] : []);
		return (
			<div className="mb-6 flex items-center justify-between">
				<h1 className="text-2xl font-semibold text-content">{title}</h1>
				<div>{headerActions}</div>
			</div>
		);
	}
	return (
		<>
			<h1 className="mb-2 text-2xl font-semibold text-content">{title}</h1>
			{subtitle && <p className="mb-6 text-sm text-muted">{subtitle}</p>}
		</>
	);
}
