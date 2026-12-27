import React from 'react';
import { ChevronDown, LoaderCircle } from 'lucide-react';

export interface SelectTrailingIconProps {
	/** A wait is in progress on the select: the loader takes the place of the chevron (same size, same slot, nothing moves). */
	busy: boolean;
	/** Position and size classes of the chevron slot. */
	className: string;
}

/** The trailing icon of a select: its chevron, or a turning loader while the select waits on a request. Decorative: the wait is announced by the select's `aria-busy`. */
export function SelectTrailingIcon({ busy, className }: SelectTrailingIconProps) {
	if (busy) {
		return <LoaderCircle aria-hidden="true" data-loading-icon="" className={`${className} animate-spin motion-reduce:animate-none`} />;
	}
	return <ChevronDown className={className} aria-hidden="true" />;
}
