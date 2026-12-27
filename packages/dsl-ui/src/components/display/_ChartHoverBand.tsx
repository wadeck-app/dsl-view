import React from 'react';

/** The band behind the hovered column. */
export function ChartHoverBand({ x, width, top, height }: { x: number; width: number; top: number; height: number }) {
	return <rect x={x} y={top} width={width} height={height} rx={4} className="pointer-events-none fill-primary/10" />;
}
