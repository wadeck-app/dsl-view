import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { PageSection as RealPageSection } from './sections/PageSection.js';
import type { PageSectionProps } from './sections/PageSection.js';

export type { PageSectionProps };

/**
 * Compatibility path only. This file was named `PageHeader.tsx` although it holds `PageSection` (the registry's
 * `PageHeader` is `display/PageHeader`). Generated entries committed by consumers before the rename deep-import
 * `dist/components/layout/PageHeader.js`; keep this so they still build. No `@registryCategory` here on purpose:
 * the registry entry is `layout/sections/PageSection`.
 *
 * @deprecated import from `layout/sections/PageSection.js` (regenerate `src/generated/entries.tsx`).
 */
export function PageSection(props: PageSectionProps) {
	reportAuthoringMistake(
		'[PageSection] imported from "dsl-ui/dist/components/layout/PageHeader.js", a deprecated path: regenerate src/generated/entries.tsx (it now imports "layout/sections/PageSection.js"). This path will be removed.',
	);
	return <RealPageSection {...props} />;
}
