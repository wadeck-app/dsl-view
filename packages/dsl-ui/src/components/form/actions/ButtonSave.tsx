import React from 'react';

import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { isBlocking, useFormContext } from '../Form.js';

export interface ButtonSaveProps {
	label?: string;
	onClick?: () => void;
	isPending?: boolean;
	hasChanges?: boolean;
	disabledReason?: string;
	/**
	 * How the wait is shown while the save runs: orbit (default: a lit ring turning just outside the border) or none (no effect, for a wrapper that draws its own).
	 * The button keeps the size it has at rest and keeps its label (no "Saving...").
	 * @default 'orbit'
	 */
	loadingStyle?: 'orbit' | 'none';
}

/**
 * @registryCategory atomic
 * @registryTags button form-specific
 */
export function ButtonSave({ label = 'Save', onClick, isPending, hasChanges, disabledReason, loadingStyle }: ButtonSaveProps) {
	const formCtx = useFormContext();
	const resolvedIsPending = isPending ?? formCtx?.isPending ?? false;
	const resolvedHasChanges = hasChanges ?? formCtx?.hasChanges;
	const isInsideForm = formCtx !== null && onClick === undefined;

	// While the save runs the button is `loading` (off, and keeping its look); it is `disabled` only when there is nothing to save.
	// Inside a Form, a blocking message (an invalid or a missing required field) switches the button off and names the field: the cause comes before "No changes".
	const firstError = formCtx?.messages?.find(isBlocking);
	const isDisabled = !resolvedIsPending && (resolvedHasChanges === false || firstError !== undefined);
	const blockingReason = firstError ? (firstError.field ? `${firstError.field}: ${firstError.text}` : firstError.text) : undefined;
	const reason = disabledReason ?? blockingReason ?? (resolvedHasChanges === false ? 'No changes to save' : undefined);

	return (
		<Button
			type={isInsideForm ? 'submit' : 'button'}
			variant="primary"
			disabled={isDisabled}
			loading={resolvedIsPending}
			loadingStyle={loadingStyle}
			disabledReason={reason}
			onClick={isInsideForm ? undefined : onClick}
		>
			{label}
		</Button>
	);
}
