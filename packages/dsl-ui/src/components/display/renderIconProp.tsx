import type React from 'react';

import { iconByName } from './iconByName.js';

/**
 * The `icon` prop of a component that draws it as a child (a button): a node from a React caller is kept as it is, a string from a YAML page is
 * an icon NAME (one vocabulary with Badge and Section) and becomes the icon, an unknown name is reported by `iconByName`. An empty string is no icon.
 * Without this a name reached React as a string and was drawn as text next to the label.
 */
export function renderIconProp(icon: React.ReactNode, where: string, className = 'h-4 w-4'): React.ReactNode {
	if (typeof icon !== 'string') {
		return icon;
	}
	return icon === '' ? undefined : iconByName(icon, where, className);
}
