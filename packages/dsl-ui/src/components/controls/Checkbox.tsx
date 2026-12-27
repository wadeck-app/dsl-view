import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Square, SquareCheck, SquareMinus } from 'lucide-react';
import React, { useId, useRef } from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

/** What `onChange` receives: the click that toggled the box, with the new state on `target.checked` (the shape of a native change event, which the previous input-based box gave). */
export interface CheckboxChangeEvent {
	target: { checked: boolean; name: string | undefined; value: string | undefined };
	currentTarget: HTMLButtonElement;
	nativeEvent: Event;
	stopPropagation: () => void;
	preventDefault: () => void;
}

export interface CheckboxProps extends Omit<React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>, 'checked' | 'defaultChecked' | 'onCheckedChange' | 'onChange' | 'children'> {
	/** Text shown beside the box. When set, the whole row is one click target (box + text). */
	label?: string;
	/** The controlled state. Leave it out (with `defaultChecked`) for an uncontrolled box. */
	checked?: boolean;
	/** The initial state of an uncontrolled box. */
	defaultChecked?: boolean;
	/** Called with the new state in `e.target.checked`, after each click or Space. The box does not change by itself when `checked` is set: the host updates it. */
	onChange?: (e: CheckboxChangeEvent) => void;
	/**
	 * The mixed state of a parent box whose children are partly checked: a dash instead of the check, and "mixed" for assistive technology.
	 * It is shown, not computed: the host sets `checked` and `indeterminate` itself, and a click does not clear it by itself (the host does, in `onChange`).
	 * @default false
	 */
	indeterminate?: boolean;
	/**
	 * A click or a key press on the checkbox (and its label) does not reach an ancestor handler (a clickable row, a list that listens to keys): the box is wrapped in
	 * a span of 1.75rem high (`inline-flex`, centred, `shrink-0`) that stops both `click` and `keydown` from bubbling. The box itself still toggles and calls `onChange`.
	 * Only `true` switches it on; off, nothing is wrapped and nothing changes. @default false
	 */
	isolate?: boolean;
	/** The box element (a `button role="checkbox"`, no longer an input), for a page that focuses it or measures it. React only (a function component takes `ref` as a prop). */
	ref?: React.Ref<HTMLButtonElement>;
}

// One icon per state: unchecked (Square), checked (SquareCheck), mixed (SquareMinus). The Radix button stays on top, invisible, so the keyboard, the form and the label
// behave as for any checkbox, and the icon follows its `data-state` by CSS (`peer`), also when the box is uncontrolled. 20px is the line height of the label text.
// @formatter:off
// The button reaches 2px past the 20px box on every side: a 24x24px pointer target (WCAG 2.5.8) with no change to the visible layout. The unchecked box is `text-muted`.
const BUTTON_CLASS = 'peer absolute -inset-0.5 m-0 h-6 w-6 cursor-pointer appearance-none border-0 bg-transparent p-0 opacity-0 disabled:cursor-not-allowed';
const ICON_CLASS = 'pointer-events-none h-5 w-5 peer-disabled:opacity-50';
const OFF_ICON_CLASS = `${ICON_CLASS} block text-muted peer-data-[state=checked]:hidden peer-data-[state=indeterminate]:hidden`;
const ON_ICON_CLASS = `${ICON_CLASS} hidden text-[var(--color-primary-solid)] peer-data-[state=checked]:block`;
const MIXED_ICON_CLASS = `${ICON_CLASS} hidden text-[var(--color-primary-solid)] peer-data-[state=indeterminate]:block`;
const FOCUS_CLASS = 'pointer-events-none absolute inset-0 rounded peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-primary-solid)] peer-focus-visible:ring-offset-1';
// @formatter:on

/**
 * @registryCategory atomic
 * @registryTags checkbox field
 */
export function Checkbox({ className, label, indeterminate, checked, onChange, onClick, id, ref, isolate, ...rest }: CheckboxProps) {
	const autoId = useId();
	const boxId = id ?? autoId;
	// The click that is being handled: Radix reports a state, `onChange` gets an event.
	const lastClick = useRef<React.MouseEvent<HTMLButtonElement> | null>(null);
	// Only the boolean true switches it on: a YAML string like "false" must not half-apply it.
	const mixed = indeterminate === true;
	const state = mixed ? 'indeterminate' : checked;
	const handleCheckedChange = (next: CheckboxPrimitive.CheckedState) => {
		const click = lastClick.current;
		if (!onChange || !click) {
			return;
		}
		onChange({
			target: { checked: next === true, name: rest.name, value: rest.value === undefined ? undefined : String(rest.value) },
			currentTarget: click.currentTarget,
			nativeEvent: click.nativeEvent,
			stopPropagation: () => click.stopPropagation(),
			preventDefault: () => click.preventDefault(),
		});
	};
	const box = (
		<span className={`relative inline-flex h-5 w-5 shrink-0 items-center justify-center${className ? ` ${className}` : ''}`}>
			<CheckboxPrimitive.Root
				ref={ref}
				id={boxId}
				className={BUTTON_CLASS}
				checked={state}
				onCheckedChange={handleCheckedChange}
				onClick={e => {
					lastClick.current = e;
					onClick?.(e);
				}}
				{...rest}
			/>
			<Square className={OFF_ICON_CLASS} aria-hidden="true" />
			<SquareCheck className={ON_ICON_CLASS} aria-hidden="true" />
			<SquareMinus className={MIXED_ICON_CLASS} aria-hidden="true" />
			<span aria-hidden="true" className={FOCUS_CLASS} />
		</span>
	);
	const control = !label ? (
		box
	) : (
		// The padding gives the row a 24px pointer height and the negative margin takes it back: nothing moves.
		<label htmlFor={boxId} className="-my-0.5 inline-flex items-center gap-2 py-0.5 cursor-pointer">
			{box}
			<span className="text-sm text-content">{label}</span>
		</label>
	);
	if (isolate !== undefined && typeof isolate !== 'boolean') {
		reportAuthoringMistake(`[Checkbox] isolate must be true or false; got ${JSON.stringify(isolate)}, ignored.`);
	}
	if (isolate !== true) {
		return control;
	}
	return (
		<span data-checkbox-isolate="" className="inline-flex h-7 shrink-0 items-center" onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
			{control}
		</span>
	);
}
