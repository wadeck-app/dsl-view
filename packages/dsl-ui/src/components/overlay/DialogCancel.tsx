import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { textOf } from '@dsl-ui/utils/stack/stackSemantics.js';
import { Button } from '../controls/buttons/_Button.js';
import { DIALOG_LOCKED_REASON, useDialogRequestClose } from './Dialog.js';

export interface DialogCancelProps {
	/** @default 'Cancel' */
	label?: string;
	disabled?: boolean;
	/** Why the button is disabled; shown as a tooltip while it is. */
	disabledReason?: string;
}

/**
 * The Cancel of a Dialog's `actions`: it asks to leave the way Escape, the backdrop and the header close button do. A `dirty` dialog asks
 * "Discard changes?" first, a clean one closes. While the dialog is locked (`dismissible: false`) it is off, with the reason the close
 * button gives. `DialogButton` without an action closes at once without asking: use it for a button that has already decided.
 *
 * @registryCategory atomic
 * @registryTags button dialog-action action-bar-item
 */
export function DialogCancel({ label, disabled, disabledReason }: DialogCancelProps) {
	const request = useDialogRequestClose();
	const outside = request === null;
	const text = textOf('DialogCancel', 'label', label) ?? 'Cancel';
	React.useEffect(() => {
		if (outside) {
			reportAuthoringMistake(`[DialogCancel] "${text}" is not inside a Dialog: it has nothing to request the close of and stays disabled. Put it in the \`actions\` of a Dialog.`);
		}
	}, [outside, text]);

	const locked = request !== null && !request.dismissible;
	return (
		<Button
			type="button"
			variant="secondary"
			onClick={() => request?.requestClose()}
			disabled={disabled || outside || locked}
			disabledReason={outside ? 'Not inside a dialog' : locked ? DIALOG_LOCKED_REASON : disabledReason}
		>
			{text}
		</Button>
	);
}
