import React, { useCallback, useMemo, useRef, useState } from 'react';

import { HeaderActionsContext } from './_headerActionsContext.js';

/** The host (the app shell) wraps the page once. It owns no markup. */
export function HeaderActionsProvider({ children }: { children: React.ReactNode }) {
	const [slot, setSlotState] = useState<HTMLElement | null>(null);
	const slotRef = useRef<HTMLElement | null>(null);
	const setSlot = useCallback((el: HTMLElement | null) => {
		slotRef.current = el;
		setSlotState(el);
	}, []);
	const [filledCount, setFilledCount] = useState(0);
	const register = useCallback(() => {
		setFilledCount(count => count + 1);
		return () => setFilledCount(count => count - 1);
	}, []);
	const value = useMemo(() => ({ slot, slotRef, setSlot, filledCount, register }), [slot, setSlot, filledCount, register]);
	return <HeaderActionsContext.Provider value={value}>{children}</HeaderActionsContext.Provider>;
}
