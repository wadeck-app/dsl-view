import React from 'react';

import { ButtonContext, useProvideButtonContext } from '@dsl-ui/components/controls/buttons/buttonContext.js';

export interface DialogFooterProps {
	children: React.ReactNode;
	className?: string;
}

/**
 * @registryCategory disposition
 * @registryTags dialog-footer dialog footer
 */
export function DialogFooter({ children, className = '' }: DialogFooterProps) {
	const ctx = useProvideButtonContext({ size: 'md', lockSize: true, owner: 'DialogFooter' });
	return (
		<ButtonContext.Provider value={ctx}>
			<div className={['flex items-center justify-end gap-3 border-t border-border pt-4', className].filter(Boolean).join(' ')}>
				{children}
			</div>
		</ButtonContext.Provider>
	);
}
