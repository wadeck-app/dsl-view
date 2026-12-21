import type { ComponentRegistryEntry } from '@wadeck-app/dsl-renderer';
import { createElement } from 'react';

import { ScrollbarLab } from './forks/ScrollbarLab.tsx';
import { LAB_ENTRY_META } from './scrollbarLab.ts';

/** The registry entries the library ships. The host prefixes the names with the module id: `showcase:ScrollbarLab`. */
export function createShowcaseLibEntries(): ComponentRegistryEntry[] {
	return [
		// @experiment ab-variant 2026-12-21 the throwaway scrollbar lab the user compares variants on, deleted once one is picked
		{
			...LAB_ENTRY_META,
			tags: [...LAB_ENTRY_META.tags],
			knownKeys: [...LAB_ENTRY_META.knownKeys],
			render: () => createElement(ScrollbarLab),
		},
	];
}
