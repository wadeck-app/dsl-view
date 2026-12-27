import React from 'react';

/** A label of an axis. `hot` lights the label of the hovered column; `strong` is a value written above a mark. */
export function ChartAxisText({
	x,
	y,
	anchor = 'middle',
	hot = false,
	strong = false,
	children,
}: {
	x: number;
	y: number;
	anchor?: 'start' | 'middle' | 'end';
	hot?: boolean;
	strong?: boolean;
	children: React.ReactNode;
}) {
	const tone = hot ? 'fill-content font-bold' : strong ? 'fill-content font-semibold' : 'fill-muted';
	return (
		<text x={x} y={y} textAnchor={anchor} className={`text-xs ${tone}`}>
			{children}
		</text>
	);
}
