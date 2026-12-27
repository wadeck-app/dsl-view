import React from 'react';

import { HeaderActions, useHasHeaderActionsSlot } from '@dsl-ui/components/layout/header/HeaderActions.js';
import { InPlaceHeader } from './_PageHeaderInPlace.js';
import { TrailRow } from './_PageHeaderTrailRow.js';
import type { PageHeaderProps } from './PageHeader.js';

export function TrailPlacement(props: PageHeaderProps) {
	const hasSlot = useHasHeaderActionsSlot();
	if (!hasSlot) {
		return <InPlaceHeader {...props} />;
	}
	return (
		<HeaderActions>
			<TrailRow {...props} />
		</HeaderActions>
	);
}
