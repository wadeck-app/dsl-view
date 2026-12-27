import React from 'react';

import { ButtonContext, useProvideButtonContext } from '@dsl-ui/components/controls/buttons/buttonContext.js';

export interface ActionBarProps {
	/** @slot tag:action-bar-item */
	children: React.ReactNode;
	className?: string;
}

/**
 * @registryCategory disposition
 * @registryTags action-bar
 */
export function ActionBar({ children, className = '' }: ActionBarProps) {
	const ctx = useProvideButtonContext({ size: 'sm', lockSize: true, owner: 'ActionBar' });
	return (
		<ButtonContext.Provider value={ctx}>
			<div className={['flex items-center gap-4 mt-8', className].filter(Boolean).join(' ')}>
				{children}
			</div>
		</ButtonContext.Provider>
	);
}
