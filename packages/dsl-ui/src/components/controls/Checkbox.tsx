import { Square, SquareCheck, SquareMinus } from 'lucide-react';
import React from 'react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
	/** Text shown beside the box. When set, the whole row is one click target (box + text). */
	label?: string;
}

// One icon per state: unchecked (Square), checked (SquareCheck), mixed (SquareMinus, the `indeterminate` property of the input). The real input stays on top, invisible, so the
// keyboard, the form and the label behave as for any checkbox, and the icon follows its state by CSS (`peer`), also when the input is uncontrolled. 20px is the line height of the label text.
// @formatter:off
const INPUT_CLASS = 'peer absolute inset-0 m-0 h-full w-full cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed';
const ICON_CLASS = 'pointer-events-none h-5 w-5 peer-disabled:opacity-50';
const OFF_ICON_CLASS = `${ICON_CLASS} block text-muted peer-checked:hidden peer-[:indeterminate]:hidden`;
const ON_ICON_CLASS = `${ICON_CLASS} hidden text-[var(--color-primary-solid)] peer-[:checked:not(:indeterminate)]:block`;
const MIXED_ICON_CLASS = `${ICON_CLASS} hidden text-[var(--color-primary-solid)] peer-[:indeterminate]:block`;
const FOCUS_CLASS = 'pointer-events-none absolute inset-0 rounded peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-primary-solid)] peer-focus-visible:ring-offset-1';
// @formatter:on

/**
 * @registryCategory atomic
 * @registryTags checkbox field
 */
export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
	{ className, label, ...rest },
	ref
) {
	const box = (
		<span className={`relative inline-flex h-5 w-5 shrink-0 items-center justify-center${className ? ` ${className}` : ''}`}>
			<input ref={ref} type="checkbox" className={INPUT_CLASS} {...rest} />
			<Square className={OFF_ICON_CLASS} aria-hidden="true" />
			<SquareCheck className={ON_ICON_CLASS} aria-hidden="true" />
			<SquareMinus className={MIXED_ICON_CLASS} aria-hidden="true" />
			<span aria-hidden="true" className={FOCUS_CLASS} />
		</span>
	);
	if (!label) {
		return box;
	}
	return (
		<label className="inline-flex items-center gap-2 cursor-pointer">
			{box}
			<span className="text-sm text-content">{label}</span>
		</label>
	);
});
