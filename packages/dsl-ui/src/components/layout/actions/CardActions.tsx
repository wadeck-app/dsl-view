import React from 'react';

import { ButtonContext, useProvideButtonContext } from '@dsl-ui/components/controls/buttons/buttonContext.js';

export interface CardActionsProps {
	children: React.ReactNode;
	className?: string;
}

/**
 * @registryCategory disposition
 * @registryTags card-actions card actions
 */
export function CardActions({ children, className = '' }: CardActionsProps) {
	const ctx = useProvideButtonContext({ size: 'sm', lockSize: true, owner: 'CardActions' });
	return (
		<ButtonContext.Provider value={ctx}>
			<div className={['flex items-center justify-end gap-2', className].filter(Boolean).join(' ')}>
				{children}
			</div>
		</ButtonContext.Provider>
	);
}
