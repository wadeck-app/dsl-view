import React from 'react';

import { resolveIconProp } from '../icons/iconByName.js';
import type { PageHeaderProps } from './PageHeader.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

// Each layout renders only some of the props. Dropping the others silently hides authoring mistakes, so say so once.
function warnIgnored(layout: string, ignored: string[]): void {
	if (ignored.length > 0) {
		reportAuthoringMistake(`[PageHeader] ${layout} does not render ${ignored.join(', ')}: it is ignored.`);
	}
}

export function InPlaceHeader({ title, subtitle, icon, headerActions, size = 'default', level }: PageHeaderProps) {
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
