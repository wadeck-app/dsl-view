import React from 'react';

// Drawn, not native: browsers paint their own ring and dot, which ignore the theme. A checked radio is a primary disc with a surface-coloured
// dot (an inset shadow), an unchecked one a bordered surface disc; the focus ring only shows for the keyboard.
// @formatter:off
const RADIO_CLASS = 'h-4 w-4 shrink-0 cursor-pointer appearance-none rounded-full border border-muted bg-surface transition-colors checked:border-primary checked:bg-primary checked:shadow-[inset_0_0_0_3px_var(--color-surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50';
// @formatter:on

export interface RadioProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {}

/**
 * @registryCategory atomic
 * @registryTags radio field
 */
export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(function Radio(
	{ className, ...rest },
	ref
) {
	return (
		<input
			ref={ref}
			type="radio"
			className={`${RADIO_CLASS}${className ? ` ${className}` : ''}`}
			{...rest}
		/>
	);
});
