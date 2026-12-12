import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { dataAttributesOf, usableRef } from '@dsl-ui/utils/stackSemantics.js';
import { FieldWrapper } from './FieldWrapper.js';

const textareaClass =
	'mt-1 block w-full rounded border border-border bg-surface text-content px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary resize-none disabled:opacity-50 disabled:cursor-not-allowed';
// Inside a surface the page draws (a chat composer row): no border, no fill, no ring, the text a little larger.
const bareClass =
	'block w-full min-w-0 bg-transparent text-content px-1 py-1.5 text-base placeholder:text-muted focus:outline-none resize-none disabled:opacity-60 disabled:cursor-not-allowed';
const DEFAULT_MAX_ROWS = 8;
// Text size line-height of the two looks, in rem, to add the padding of the box to the cap on its lines.
const PADDING_REM = { field: 1, bare: 0.75 } as const;

export interface FieldTextareaProps {
	label: string;
	description?: string;
	/** Small muted text under the field (a format, a hint). It describes the control (aria-describedby). `description` sits above the field. */
	helpText?: string;
	value: string;
	onChange: (v: string) => void;
	rows?: number;
	/** Monospace text, for code, JSON and other pasted payloads. */
	mono?: boolean;
	placeholder?: string;
	/** Not editable but still focusable and submitted; onChange is never called. */
	readOnly?: boolean;
	disabled?: boolean;
	/** Marks the field required. Handled by FieldWrapper. */
	required?: boolean;
	/** Validation message. Handled by FieldWrapper. */
	error?: string;
	/** Hides the label visually; it stays the accessible name (a field in a row, a chat composer). @default false */
	hideLabel?: boolean;
	/** No border, no fill and no focus ring: the field sits inside a surface the page draws (a chat composer row). @default false */
	bare?: boolean;
	/** The field is as tall as its text (one line when empty), up to `maxRows` lines, then it scrolls. `rows` is then ignored. @default false */
	autoGrow?: boolean;
	/** With `autoGrow`: the number of lines after which the field scrolls instead of growing (a whole number, 1 or more). @default 8 */
	maxRows?: number;
	/** Code only: key events of the field (send on Enter, history on the arrows). */
	onKeyDown?: React.KeyboardEventHandler<HTMLTextAreaElement>;
	/** Code only: paste events of the field (an image pasted into the composer). */
	onPaste?: React.ClipboardEventHandler<HTMLTextAreaElement>;
	/** Code only: receives the textarea (to focus it, to measure it). A ref object or a callback. */
	elementRef?: React.Ref<HTMLTextAreaElement>;
	/** Data attributes (`data-testid`...) are passed to the textarea. */
	[dataAttribute: `data-${string}`]: string | undefined;
}

/**
 * @registryCategory atomic
 * @registryTags field
 * @registryBind formData onChange
 */
export function FieldTextarea({
	label,
	description,
	helpText,
	value,
	onChange,
	rows = 4,
	mono = false,
	placeholder,
	readOnly,
	disabled,
	required,
	error,
	hideLabel = false,
	bare = false,
	autoGrow = false,
	maxRows,
	onKeyDown,
	onPaste,
	elementRef,
	...rest
}: FieldTextareaProps) {
	const usableMaxRows = typeof maxRows === 'number' && Number.isInteger(maxRows) && maxRows >= 1 ? maxRows : DEFAULT_MAX_ROWS;
	if (autoGrow && maxRows !== undefined && usableMaxRows !== maxRows) {
		reportAuthoringMistake(`[FieldTextarea] maxRows ${String(maxRows)}: a whole number of lines, 1 or more, is expected. ${DEFAULT_MAX_ROWS} is used.`);
	}
	const padding = bare ? PADDING_REM.bare : PADDING_REM.field;
	return (
		<FieldWrapper label={label} description={description} helpText={helpText} required={required} error={error} hideLabel={hideLabel}>
			<textarea
				ref={usableRef('FieldTextarea', elementRef) as React.Ref<HTMLTextAreaElement> | undefined}
				rows={autoGrow ? 1 : rows}
				value={value}
				// Like FieldText: a read-only field has no change path at all, whatever fires the event.
				onChange={readOnly ? undefined : e => onChange(e.target.value)}
				placeholder={placeholder}
				readOnly={readOnly}
				disabled={disabled}
				onKeyDown={onKeyDown}
				onPaste={onPaste}
				className={[bare ? bareClass : textareaClass, mono && 'font-mono', autoGrow && '[field-sizing:content] overflow-y-auto'].filter(Boolean).join(' ')}
				style={autoGrow ? { maxHeight: `calc(${usableMaxRows}lh + ${padding}rem)` } : undefined}
				{...dataAttributesOf(rest)}
			/>
		</FieldWrapper>
	);
}
