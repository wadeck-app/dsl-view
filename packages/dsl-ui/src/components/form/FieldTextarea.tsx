import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { dataAttributesOf, usableRef } from '@dsl-ui/utils/stackSemantics.js';
import { FIELD_LOOK_CLASS, FIELD_LOOK_INVALID_CLASS, resolveFieldLook } from './fieldLook.js';
import type { FieldLook } from './fieldLook.js';
import { FieldWrapper } from './FieldWrapper.js';

// What the textarea adds to the look it shares with FieldText (fieldLook.ts). Full class names: Tailwind reads source text.
const TEXTAREA_LOOK = {
	field: 'mt-1 block w-full py-2 text-sm resize-none disabled:opacity-50 disabled:cursor-not-allowed',
	bare: 'block w-full py-1.5 text-base resize-none disabled:opacity-60 disabled:cursor-not-allowed',
	inherit: 'block w-full resize-none disabled:opacity-60 disabled:cursor-not-allowed',
} as const satisfies Record<FieldLook, string>;
const DEFAULT_MAX_ROWS = 8;
// Text size line-height of the two looks, in rem, to add the padding of the box to the cap on its lines.
const PADDING_REM = { field: 1, bare: 0.75, inherit: 0 } as const;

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
	/** The older spelling of `look: bare`: no border, no fill and no focus ring, the field sits inside a surface the page draws (a chat composer row). With a `look` that says something else the two disagree: it is reported and `look` wins. @default false */
	bare?: boolean;
	/**
	 * `field` (default): the bordered, filled control. `bare`: no border, no fill and no ring, for a surface the page draws (a chat composer row). `inherit`: no border, fill or ring and no text
	 * style of its own: it takes the size, weight and colour of its parent and shows a focus-visible ring only, so it reads as its text; use it with `hideLabel` (the label stays the accessible name)
	 * to edit a text in place. Same vocabulary as FieldText. An unknown value is reported and drawn as `field`. @default 'field'
	 */
	look?: 'field' | 'bare' | 'inherit';
	/** The most characters the field accepts (a whole number, 1 or more): the browser stops further typing and pasting. An invalid value is reported and no limit is written. */
	maxLength?: number;
	/** Marks the control invalid (`aria-invalid`) and draws the danger border (in the `field` look; the other looks have no border), without drawing any message: for a state the page explains elsewhere. `error` still draws its message and marks it invalid. Same meaning as on FieldText. @default false */
	invalid?: boolean;
	/** A wait is in progress on this field (saving, checking): writes `aria-busy`. The text stays editable; use `disabled` or `readOnly` to stop edits. @default false */
	busy?: boolean;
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
	look,
	maxLength,
	invalid,
	busy,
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
	const resolvedLook = resolveFieldLook('FieldTextarea', look, bare);
	const padding = PADDING_REM[resolvedLook];
	const usableMaxLength = typeof maxLength === 'number' && Number.isInteger(maxLength) && maxLength >= 1 ? maxLength : undefined;
	if (maxLength !== undefined && maxLength !== null && usableMaxLength === undefined) {
		reportAuthoringMistake(`[FieldTextarea] maxLength must be a whole number, 1 or more (received ${typeof maxLength === 'number' ? String(maxLength) : typeof maxLength}): no limit is written.`);
	}
	const flagged = (name: 'invalid' | 'busy', flag: unknown): boolean => {
		if (flag !== undefined && flag !== null && typeof flag !== 'boolean') {
			reportAuthoringMistake(`[FieldTextarea] ${name} expects true or false (received ${typeof flag}): it is ignored.`);
		}
		return flag === true;
	};
	const isInvalid = flagged('invalid', invalid);
	const isBusy = flagged('busy', busy);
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
				maxLength={usableMaxLength}
				// FieldWrapper adds aria-invalid for an error and leaves this one alone otherwise.
				aria-invalid={isInvalid ? true : undefined}
				aria-busy={isBusy ? true : undefined}
				onKeyDown={onKeyDown}
				onPaste={onPaste}
				className={[(isInvalid ? FIELD_LOOK_INVALID_CLASS : FIELD_LOOK_CLASS)[resolvedLook], TEXTAREA_LOOK[resolvedLook], mono && 'font-mono', autoGrow && '[field-sizing:content] overflow-y-auto'].filter(Boolean).join(' ')}
				style={autoGrow ? { maxHeight: `calc(${usableMaxRows}lh + ${padding}rem)` } : undefined}
				{...dataAttributesOf(rest)}
			/>
		</FieldWrapper>
	);
}
