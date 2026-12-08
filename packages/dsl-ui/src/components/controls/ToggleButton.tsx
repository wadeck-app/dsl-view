import React from 'react';

import { Button } from './_Button.js';

export interface ToggleButtonProps {
	/** The text of the button. */
	label: string;
	/** Whether the button is on (pressed). On is the filled (primary) button, off the outlined one: it reads as a button in both states. */
	checked: boolean;
	/** Receives the state the click asks for (the opposite of `checked`). */
	onChange: (checked: boolean) => void;
	size?: 'xs' | 'sm' | 'md';
	disabled?: boolean;
	/** Why the button is off; shown in its tooltip while it is. */
	disabledReason?: string;
}

/**
 * A button that is on or off (a log filter, a mode): `aria-pressed`, filled when on, outlined when off. For one choice among several use SegmentedControl;
 * for a small chip in a toolbar use ChipButton; for a setting in a form use Switch.
 *
 * @registryCategory atomic
 * @registryTags toggle boolean
 * @registryBind formData onChange
 */
export function ToggleButton({ label, checked, onChange, size, disabled, disabledReason }: ToggleButtonProps) {
	return (
		<Button
			variant={checked ? 'primary' : 'secondary'}
			size={size}
			aria-pressed={checked}
			disabled={disabled}
			disabledReason={disabledReason}
			onClick={() => onChange(!checked)}
		>
			{label}
		</Button>
	);
}
