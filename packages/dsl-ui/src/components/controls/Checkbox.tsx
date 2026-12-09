import { Square, SquareCheck, SquareMinus } from 'lucide-react';
import React, { useCallback, useEffect, useRef } from 'react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
	/** Text shown beside the box. When set, the whole row is one click target (box + text). */
	label?: string;
	/**
	 * The mixed state of a parent box whose children are partly checked: a dash instead of the check, and "mixed" for assistive technology.
	 * It is shown, not computed: the host sets `checked` and `indeterminate` itself, and a click does not clear it by itself (the host does, in `onChange`).
	 * @default false
	 */
	indeterminate?: boolean;
	/** The input element, for a page that focuses it or measures it. React only (a function component takes `ref` as a prop). */
	ref?: React.Ref<HTMLInputElement>;
}

// One icon per state: unchecked (Square), checked (SquareCheck), mixed (SquareMinus, the `indeterminate` property of the input). The real input stays on top, invisible, so the
// keyboard, the form and the label behave as for any checkbox, and the icon follows its state by CSS (`peer`), also when the input is uncontrolled. 20px is the line height of the label text.
// @formatter:off
// The input reaches 2px past the 20px box on every side: a 24x24px pointer target (WCAG 2.5.8) with no change to the visible layout. The unchecked box is `text-muted`.
const INPUT_CLASS = 'peer absolute -inset-0.5 m-0 h-6 w-6 cursor-pointer appearance-none opacity-0 disabled:cursor-not-allowed';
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
export function Checkbox({ className, label, indeterminate, onChange, ref, ...rest }: CheckboxProps) {
	const inputRef = useRef<HTMLInputElement | null>(null);
	// Only the boolean true switches it on: a YAML string like "false" must not half-apply it.
	const mixed = indeterminate === true;
	// A DOM property with no HTML attribute: set after every render, also when only `checked` changed.
	useEffect(() => {
		if (inputRef.current) {
			inputRef.current.indeterminate = mixed;
		}
	});
	const setRef = useCallback((el: HTMLInputElement | null) => {
		inputRef.current = el;
		if (typeof ref === 'function') {
			ref(el);
		} else if (ref) {
			ref.current = el;
		}
	}, [ref]);
	const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		onChange!(e);
		// The browser clears the mixed state on a click; it stays while the host says mixed (a host that moves on re-renders without it).
		e.target.indeterminate = mixed;
	};
	const box = (
		<span className={`relative inline-flex h-5 w-5 shrink-0 items-center justify-center${className ? ` ${className}` : ''}`}>
			<input ref={setRef} type="checkbox" className={INPUT_CLASS} onChange={onChange ? handleChange : undefined} {...rest} />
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
		// The padding gives the row a 24px pointer height and the negative margin takes it back: nothing moves.
		<label className="-my-0.5 inline-flex items-center gap-2 py-0.5 cursor-pointer">
			{box}
			<span className="text-sm text-content">{label}</span>
		</label>
	);
}
