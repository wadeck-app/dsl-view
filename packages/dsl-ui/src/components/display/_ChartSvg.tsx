import React from 'react';

/**
 * The `<svg>` of a chart. A drawing with a `label` is announced to a screen reader (`role="img"`, or `role="group"`
 * for marks that are read one by one). A drawing without a label is decoration (a key, a glyph) and is hidden from it.
 * `decorative` overrides that rule.
 */
export function ChartSvg({
	label,
	role,
	decorative,
	children,
	...rest
}: Omit<React.SVGProps<SVGSVGElement>, 'role' | 'aria-label' | 'aria-hidden'> & { label?: string; role?: 'img' | 'group'; decorative?: boolean; children?: React.ReactNode }) {
	return (
		<svg {...rest} role={role ?? (label !== undefined ? 'img' : undefined)} aria-label={label} aria-hidden={(decorative ?? label === undefined) ? true : undefined}>
			{children}
		</svg>
	);
}
