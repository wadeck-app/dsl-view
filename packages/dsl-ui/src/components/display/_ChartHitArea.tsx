import React from 'react';

/** The invisible rectangle that makes a whole column hoverable, not only its marks. */
export function ChartHitArea({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
	return <rect x={x} y={y} width={width} height={height} fill="transparent" />;
}
