import React, { useContext, useEffect } from 'react';
import { createPortal } from 'react-dom';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { HeaderActionsContext } from './_headerActionsContext.js';

export { HeaderActionsProvider } from './_HeaderActionsProvider.js';
export { HeaderActionsSlot } from './_HeaderActionsSlot.js';
export type { HeaderActionsSlotProps } from './_HeaderActionsSlot.js';

/** True while something is portaled into the slot, so the shell can hide its own crumb or change its row layout only then. False without a provider. */
export function useHeaderActionsFilled(): boolean {
	const ctx = useContext(HeaderActionsContext);
	return (ctx?.filledCount ?? 0) > 0;
}

/** True when a provider is above and its slot is mounted. Internal: lets a component choose between the slot and its own place. */
export function useHasHeaderActionsSlot(): boolean {
	return useContext(HeaderActionsContext)?.slot != null;
}

/**
 * Rendered by a page or module: its children appear in the host's `HeaderActionsSlot` (in the title row), with no measuring and
 * no fixed offsets. Nothing is rendered where this component is written. Without a provider or a slot nothing is shown, and that
 * is reported once in development.
 */
export function HeaderActions({ children }: { children: React.ReactNode }) {
	const ctx = useContext(HeaderActionsContext);
	const slotRef = ctx?.slotRef;
	useEffect(() => {
		if (!ctx) {
			reportAuthoringMistake('[HeaderActions] no HeaderActionsProvider above it: the actions are not shown. The host must wrap the shell in <HeaderActionsProvider> and render a <HeaderActionsSlot> in the title row.');
		} else if (!slotRef?.current) {
			reportAuthoringMistake('[HeaderActions] no HeaderActionsSlot is mounted: the actions are not shown. The host must render a <HeaderActionsSlot> in the title row.');
		}
	}, [ctx, slotRef]);
	const register = ctx?.register;
	const hasSlot = ctx?.slot != null;
	useEffect(() => (hasSlot ? register?.() : undefined), [hasSlot, register]);
	if (!ctx?.slot) {
		return null;
	}
	return createPortal(children, ctx.slot);
}
