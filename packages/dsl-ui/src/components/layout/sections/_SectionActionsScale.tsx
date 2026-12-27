import React from 'react';

import { ButtonContext, useProvideButtonContext } from '@dsl-ui/components/controls/buttons/buttonContext.js';

// The buttons of the actions slot share one scale, the one of CardActions.
export function ActionsScale({ children }: { children: React.ReactNode }) {
	const ctx = useProvideButtonContext({ size: 'sm', lockSize: true, owner: 'Section' });
	return <ButtonContext.Provider value={ctx}>{children}</ButtonContext.Provider>;
}
