import type React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { ICON_NAMES, iconByName, unknownIconAdvice } from './iconByName.js';

/**
 * The `icon` prop of a component that draws it as a child (a button): a node from a React caller is kept as it is, a string that is an icon NAME
 * (the list of Badge and Section) becomes the icon, an empty string is no icon. Any other string is kept as the text it always was drawn as (callers
 * passed a glyph such as "+" until the names existed) and reported once with the supported names: replacing it with another icon changed a
 * production screen in silence.
 */
export function renderIconProp(icon: React.ReactNode, where: string, className = 'h-4 w-4'): React.ReactNode {
	if (typeof icon !== 'string') {
		return icon;
	}
	if (icon === '') {
		return undefined;
	}
	if ((ICON_NAMES as string[]).includes(icon)) {
		return iconByName(icon, where, className);
	}
	reportAuthoringMistake(`[${where}] icon "${icon}" is not an icon name, so it is drawn as text.${unknownIconAdvice(icon)} Supported icons: ${ICON_NAMES.join(', ')}. For a text glyph pass an element.`, console.error);
	return icon;
}
