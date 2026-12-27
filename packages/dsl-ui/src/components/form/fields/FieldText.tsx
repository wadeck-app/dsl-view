import React from 'react';

import { validatedDataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { booleanOf } from '@dsl-ui/utils/stack/stackSemantics.js';
import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { FIELD_LOOK_CLASS, FIELD_LOOK_INVALID_CLASS, resolveFieldLook } from './fieldLook.js';
import { FieldWrapper } from './FieldWrapper.js';

// sm matches ButtonAction sm (26px): py-1 text-xs.
const SIZE_CLASS = { md: 'py-2 text-sm', sm: 'py-1 text-xs' } as const;
// The closed width vocabulary of SearchBar (10rem, 13rem, 18rem), as a maximum: the field still shrinks in a narrow container. Full class names: Tailwind reads source text.
// @formatter:off
const WIDTH_CLASS = { sm: 'max-w-[10rem]', md: 'max-w-[13rem]', lg: 'max-w-[18rem]', full: 'max-w-full' } as const;
// @formatter:on

export interface FieldTextProps
	extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size'> {
	label: string;
	/** Hides the label visually (it stays the accessible name): for inline filters and fields in a row. */
	hideLabel?: boolean;
	/** `md` (default, 38px) or `sm` (26px, as ButtonAction sm). */
	size?: 'md' | 'sm';
	/** Limits how wide the field grows: `sm` 10rem, `md` 13rem, `lg` 18rem, `full` the whole container. Without it the field fills its container. */
	width?: 'sm' | 'md' | 'lg' | 'full';
	/**
	 * `field` (default): the bordered, filled control. `bare`: no border, no fill and no ring, for a surface the page draws. `inherit`: no border, fill or ring and no text style of its own:
	 * it takes the size, weight and colour of its parent and shows a focus-visible ring only, so it reads as its text; use it with `hideLabel` (the label stays the accessible name) to edit a
	 * text in place. `size` has no effect in `inherit`. Same vocabulary as FieldTextarea. An unknown value is reported and drawn as `field`. @default 'field'
	 */
	look?: 'field' | 'bare' | 'inherit';
	/** Monospace text in the input: identifiers, hashes, paths, commands. Default false. */
	mono?: boolean;
	description?: string;
	/** Small muted text under the field (a format, a hint). It describes the control (aria-describedby). `description` sits above the field. */
	helpText?: string;
	value: string;
	onChange: (v: string) => void;
	readOnly?: boolean;
	/** Marks the field required. Handled by FieldWrapper. */
	required?: boolean;
	/** Validation message. Handled by FieldWrapper. */
	error?: string;
	/** A leading icon inside the field (a search glass, a unit). Decoration: the label stays the accessible name. */
	icon?: React.ReactNode;
	/** A short quiet text at the end of the field, inside it ("3/12" matches of a search): announced politely when it changes, and part of the field's description. */
	counter?: string;
	/** A tooltip on the field, the dsl-ui one (never the native title attribute): what the field does when its label is hidden. */
	title?: string;
	/** The input element, for a page that focuses it or measures it. React only. */
	ref?: React.Ref<HTMLInputElement>;
	/** Called for the keys typed in the input (arrows into a list, Escape). React only. Not set by default. */
	onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
	/** Called when the input loses the focus (validate on leave). React only. Not set by default. */
	onBlur?: React.FocusEventHandler<HTMLInputElement>;
	/**
	 * Data attributes of the input, one `data-<key>` each (a test hook, a value a script reads). Keys are lowercase words joined by dashes; values are
	 * text, numbers or booleans (written as text). A key or a value of another kind is reported and dropped. None by default.
	 */
	data?: Record<string, string | number | boolean>;
	/** Id of an element that describes the input (aria-describedby), added to the ids the field already writes (help text, error, counter). Not set by default. */
	ariaDescribedBy?: string;
	/** Marks the input invalid (`aria-invalid`) and draws the danger border, without drawing any message: for a state the page explains elsewhere. `error` still draws its message and marks the input invalid as before. @default false */
	invalid?: boolean;
	/** Browser spell checking in the input. `false` for identifiers and commands. Unset: the browser decides. */
	spellCheck?: boolean;
	/** The `autocomplete` attribute of the input (`off`, `email`, `one-time-code`...). Unset: no attribute is written, the browser decides. */
	autoComplete?: string;
	/**
	 * Makes the input the text box of a combobox (a suggestion list in another element): `role="combobox"`, `aria-expanded`, `aria-controls`
	 * (the id of the list), `aria-activedescendant` (the id of the highlighted option, when there is one) and `aria-autocomplete` (`list`, `none`,
	 * `both` or `inline`, unset when not given). The list and the keyboard are the host's. Unset: the input stays a plain text box.
	 */
	combobox?: { expanded: boolean; controls: string; activeDescendant?: string; autocomplete?: 'list' | 'none' | 'both' | 'inline' };
}

const COMBOBOX_AUTOCOMPLETE = { list: true, none: true, both: true, inline: true } as const;

// What `combobox` writes on the input. A malformed value is reported and writes nothing, so the input stays a plain text box.
function comboboxAttributes(combobox: FieldTextProps['combobox']): Record<string, unknown> {
	if (combobox === undefined || combobox === null) {
		return {};
	}
	if (typeof combobox !== 'object' || typeof combobox.controls !== 'string' || combobox.controls === '') {
		reportAuthoringMistake('[FieldText] combobox must be { expanded, controls, activeDescendant?, autocomplete? } with `controls` the id of the list; ignored, the input stays a plain text box.');
		return {};
	}
	warnUnknownChoice('FieldText', 'combobox.autocomplete', combobox.autocomplete, COMBOBOX_AUTOCOMPLETE);
	return {
		role: 'combobox',
		'aria-expanded': combobox.expanded === true,
		'aria-controls': combobox.controls,
		'aria-activedescendant': combobox.activeDescendant || undefined,
		'aria-autocomplete': combobox.autocomplete !== undefined && Object.prototype.hasOwnProperty.call(COMBOBOX_AUTOCOMPLETE, combobox.autocomplete) ? combobox.autocomplete : undefined,
	};
}

/**
 * @registryCategory atomic
 * @registryTags field
 * @registryBind formData onChange
 */
export function FieldText({ label, description, helpText, value, onChange, readOnly, required, error, className, hideLabel, size, width, mono = false, icon, counter, title, ariaDescribedBy, invalid: invalidGiven, data, combobox, look, ...rest }: FieldTextProps) {
	const counterId = React.useId();
	warnUnknownChoice('FieldText', 'width', width, WIDTH_CLASS);
	const widthClass = typeof width === 'string' && Object.prototype.hasOwnProperty.call(WIDTH_CLASS, width) ? WIDTH_CLASS[width] : undefined;
	const resolvedLook = resolveFieldLook('FieldText', look);
	if (resolvedLook === 'inherit' && size !== undefined && size !== null) {
		reportAuthoringMistake('[FieldText] look "inherit" has no text size of its own: size is ignored.');
	}
	const invalid = booleanOf('FieldText', 'invalid', invalidGiven, 'it is ignored.') === true;
	// `inherit` has no text style of its own: the size of the parent is the size.
	const sizeClass = resolvedLook === 'inherit' ? '' : ` ${SIZE_CLASS[size ?? 'md'] ?? SIZE_CLASS.md}`;
	const inputClass = `${hideLabel ? '' : 'mt-1 '}block w-full ${(invalid ? FIELD_LOOK_INVALID_CLASS : FIELD_LOOK_CLASS)[resolvedLook]}${sizeClass}${mono ? ' font-mono' : ''}${icon ? ' pl-9' : ''}${counter === undefined ? '' : ' pr-14'}`;
	// The limit sits on the outermost element of the control: the tooltip wrapper, else the icon/counter box, else the input.
	const wrapped = icon || counter !== undefined || title !== undefined;
	const classes = `${inputClass}${className ? ` ${className}` : ''}${widthClass && !wrapped ? ` ${widthClass}` : ''}`;
	// An id the caller gave is the control's id (the label points at it); the wrapper adds ARIA state without erasing the caller's.
	return (
		<FieldWrapper empty={typeof value !== 'string' || value.trim() === ''} label={label} description={description} helpText={helpText} required={required} error={error} hideLabel={hideLabel} id={rest.id}>
			{control => {
				const given = Object.fromEntries(Object.entries(control).filter(([, value]) => value !== undefined));
				const aria = {
					...rest,
					...given,
					...validatedDataAttributes('FieldText', data),
					...comboboxAttributes(combobox),
					// `invalid` only adds: a message-less invalid state, while `error` keeps its own aria-invalid.
					...(invalid ? { 'aria-invalid': true } : {}),
					'aria-describedby': [rest['aria-describedby'], ariaDescribedBy, control['aria-describedby'], counter === undefined ? undefined : counterId].filter(Boolean).join(' ') || undefined,
				};
				const input = readOnly ? (
					<input readOnly value={value} className={classes} {...aria} />
				) : (
					<input type="text" value={value} onChange={e => onChange(e.target.value)} className={classes} {...aria} />
				);
					const decorated =
						icon || counter !== undefined ? (
							<div className={`relative${widthClass && title === undefined ? ` ${widthClass}` : ''}`}>
								{icon && (
									<span aria-hidden="true" className={`pointer-events-none absolute left-3 flex items-center text-muted ${hideLabel ? 'inset-y-0' : 'bottom-0 top-1'}`}>
										{icon}
									</span>
								)}
								{input}
								{counter !== undefined && (
									<span id={counterId} role="status" className={`pointer-events-none absolute right-3 flex items-center text-xs text-muted ${hideLabel ? 'inset-y-0' : 'bottom-0 top-1'}`}>
										{counter}
									</span>
								)}
							</div>
						) : (
							input
						);
					return title === undefined ? (
						decorated
					) : (
						<Tooltip content={title} className={`w-full${widthClass ? ` ${widthClass}` : ''}`}>
							{decorated}
						</Tooltip>
					);
				}}
			</FieldWrapper>
		);
}
