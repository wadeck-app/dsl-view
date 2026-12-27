import { createContext } from 'react';
import type React from 'react';

export interface HeaderActionsContextValue {
	// State, so the actions render as soon as the slot exists.
	slot: HTMLElement | null;
	// Set synchronously when the slot attaches: an effect of an actions component can tell "no slot at all" from "slot not rendered yet".
	slotRef: React.MutableRefObject<HTMLElement | null>;
	setSlot: (el: HTMLElement | null) => void;
	// Number of contents currently portaled into the slot.
	filledCount: number;
	// Called by a content while it is mounted in the slot; returns the unregister.
	register: () => () => void;
}

export const HeaderActionsContext = createContext<HeaderActionsContextValue | null>(null);
