import React from 'react';

import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

export interface SurfaceLevelProps {
	/** Depth of the container: 0 is the surface itself, 4 the deepest. Everything inside it that is `bg-surface` (headers, buttons, footers, inputs) follows. A literal union: the page compiler rejects any other value. @default 1 */
	level?: 0 | 1 | 2 | 3 | 4;
	/** Extra layout classes for the container (a margin, a width) from TSX; a YAML page has no such key. The container already has its padding, rounding and a column gap. Do not set a background: the level is the background. */
	className?: string;
	children: React.ReactNode;
}

// The level written out, so Tailwind keeps the lookup readable and an unknown value is reported by classFor.
const LEVEL_NAMES: Record<NonNullable<SurfaceLevelProps['level']>, string> = { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4' };

/**
 * A container painted one step deeper than the surface (`--color-surface-N`, the step is the user setting `--surface-step`): the way to give a page region depth
 * without choosing a colour. Nest it to go deeper: `level` is absolute, the nearest container wins. Muted text, `bg-muted-bg` and the hover tint inside it follow the level.
 * A code block inside is `bg-surface-deeper` (the next level), never a fixed colour. Sets `data-surface-level` on a plain `div`, so it never sits on the element
 * that carries the theme class: put it inside a `ThemeScope`, not on it.
 *
 * @registryCategory disposition
 * @registryTags surface depth level container
 */
export function SurfaceLevel({ level = 1, className, children }: SurfaceLevelProps) {
	const name = classFor('SurfaceLevel', 'level', String(level), LEVEL_NAMES as Record<string, string>, '1');
	return (
		<div data-surface-level={name} className={`flex flex-col gap-3 rounded-lg p-4${className === undefined ? '' : ` ${className}`}`}>
			{children}
		</div>
	);
}
