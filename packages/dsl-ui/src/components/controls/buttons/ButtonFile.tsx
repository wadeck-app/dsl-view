import { useRef } from 'react';

import { ButtonAction } from './ButtonAction.js';
import { IconButton } from './IconButton.js';

export interface ButtonFileProps {
	/** The name of the button: its visible text, or its accessible name and tooltip with `iconOnly`. */
	label: string;
	/** Called with the chosen files (never with an empty list: a cancelled dialog calls nothing). */
	onFiles: (files: File[]) => void;
	/** The kinds of file the chooser offers: mime types or extensions (`image/png`, `.jpg`). Without it every file is offered. */
	accept?: string[];
	/** Lets the user choose several files at once. @default false */
	multiple?: boolean;
	disabled?: boolean;
	/** Draw only an icon (a paperclip), `label` stays the accessible name and the tooltip. @default false */
	iconOnly?: boolean;
	/** The icon name; with `iconOnly` it defaults to `paperclip`. */
	icon?: string;
	/** With `iconOnly`: a text longer than the label for the tooltip. */
	tooltip?: string;
	/** With `iconOnly`: a count on the corner of the button ("2/5"). */
	badge?: number | string;
	/** The accessible name of the file chooser itself. @default the label */
	inputLabel?: string;
	variant?: 'primary' | 'secondary' | 'ghost';
}

/**
 * A button that opens the file chooser of the browser and hands the chosen files to the page. Code only (a YAML page cannot hold a `File`).
 */
export function ButtonFile({ label, onFiles, accept, multiple = false, disabled = false, iconOnly = false, icon, tooltip, badge, inputLabel, variant = 'secondary' }: ButtonFileProps) {
	const picker = useRef<HTMLInputElement>(null);
	const open = () => picker.current?.click();
	return (
		<>
			<input
				ref={picker}
				type="file"
				hidden
				multiple={multiple}
				{...(accept === undefined ? {} : { accept: accept.join(',') })}
				aria-label={inputLabel ?? label}
				onChange={event => {
					const files = Array.from(event.target.files ?? []);
					event.target.value = '';
					if (files.length > 0) {
						onFiles(files);
					}
				}}
			/>
			{iconOnly ? (
				<IconButton aria-label={label} icon={icon ?? 'paperclip'} variant="ghost" disabled={disabled} onClick={open} {...(tooltip === undefined ? {} : { tooltip })} {...(badge === undefined ? {} : { badge })} />
			) : (
				<ButtonAction label={label} variant={variant} disabled={disabled} onClick={open} {...(icon === undefined ? {} : { icon })} />
			)}
		</>
	);
}
