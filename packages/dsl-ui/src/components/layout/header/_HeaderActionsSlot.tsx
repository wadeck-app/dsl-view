import React, { useCallback, useContext, useEffect } from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { HeaderActionsContext } from './_headerActionsContext.js';

export interface HeaderActionsSlotProps {
	/** Placement is the host's: put it in the title row, and add `sticky`/`top-*` classes for the breadcrumb row. */
	className?: string;
}

/** Rendered by the host where the page's header actions go (the title row). A flex row; one slot per provider. */
export function HeaderActionsSlot({ className }: HeaderActionsSlotProps) {
	const ctx = useContext(HeaderActionsContext);
	const setSlot = ctx?.setSlot;
	const attach = useCallback((el: HTMLDivElement | null) => setSlot?.(el), [setSlot]);
	useEffect(() => {
		if (!ctx) {
			reportAuthoringMistake('[HeaderActionsSlot] no HeaderActionsProvider above it: the actions of a page cannot reach it. Wrap the shell in <HeaderActionsProvider>.');
		}
	}, [ctx]);
	return <div ref={attach} data-testid="header-actions-slot" data-filled={ctx ? String(ctx.filledCount > 0) : 'false'} className={['flex items-center gap-2', className].filter(Boolean).join(' ')} />;
}
