import React from 'react';

import type { TooltipProps } from './Tooltip.js';

// Full class names: Tailwind reads the source text.
const CLAMP = { 1: 'line-clamp-1', 2: 'line-clamp-2', 3: 'line-clamp-3', 4: 'line-clamp-4' } as const;

export function TooltipDetails({ rows, content }: Pick<TooltipProps, 'rows' | 'content'>) {
	const hasRows = rows !== undefined && rows.length > 0;
	return (
		<>
			{hasRows && (
				<dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-left">
					{rows.map(row => (
						<React.Fragment key={row.label}>
							<dt className="text-white/70">{row.label}</dt>
							<dd className={['min-w-0 text-left [overflow-wrap:anywhere]', row.clamp ? CLAMP[row.clamp] : ''].filter(Boolean).join(' ')}>{row.value}</dd>
						</React.Fragment>
					))}
				</dl>
			)}
			{content !== undefined && content !== null && <div className={hasRows ? 'mt-1.5' : 'text-center'}>{content}</div>}
		</>
	);
}
