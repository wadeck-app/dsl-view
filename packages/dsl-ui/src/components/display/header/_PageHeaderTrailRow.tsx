import React from 'react';

import { resolveIconProp } from '../icons/iconByName.js';
import type { PageHeaderProps } from './PageHeader.js';

// One flex row: icon, the h1, the subtitle, then the actions pushed to the end. No margins: the host owns the spacing.
export function TrailRow({ title, subtitle, icon, headerActions }: PageHeaderProps) {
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
