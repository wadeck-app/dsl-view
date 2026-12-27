import React from 'react';

// A scrolled bar draws the icons at two thirds of their size (a 24px logo becomes 16px), whatever size the host gave
// them: `zoom` scales layout too and animates, where a width would have to know the icon's natural size.
export const SCROLLED_ICON_SCALE = 2 / 3;
const ICON_BOX = 'inline-flex shrink-0 items-center transition-[zoom] duration-200 ease-out motion-reduce:transition-none';

export function TabIcon({ scaled, children }: { scaled: boolean; children: React.ReactNode }): React.ReactElement | null {
	if (children === undefined || children === null || children === false) {
		return null;
	}
	return (
		<span className={ICON_BOX} style={{ zoom: scaled ? SCROLLED_ICON_SCALE : 1 }}>
			{children}
		</span>
	);
}
