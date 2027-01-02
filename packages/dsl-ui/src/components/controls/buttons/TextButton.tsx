import React from 'react';

import { validatedDataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { textOf } from '@dsl-ui/utils/stack/stackSemantics.js';

import { renderIconProp } from '@dsl-ui/components/display/icons/renderIconProp.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { buttonRef, expandedAttribute, fullWidthOption, popupAttribute } from './buttonExtras.js';

export interface TextButtonProps {
	/**
	 * The text of the button, for a DSL page (`items` become elements there, never plain text): it is the visible text and the accessible name. The text looks like
	 * the text around it (a title to edit, a value that opens a menu) and wraps over several lines. With `children` as well, both are reported and the label wins.
	 */
	label?: string;
	/**
	 * Rich content, for React: plain text, or anything with `ariaLabel`. Content that is not plain text needs `ariaLabel`. A DSL page writes `label` instead.
	 *
	 * @slot tag:atomic
	 */
	children?: React.ReactNode;
	onClick?: () => void;
	/** The accessible name, when it must say more than the text, and required when `children` is not plain text (reported otherwise). */
	ariaLabel?: string;
	/** The button fills the width of its container, and so does its tooltip wrapper. Anything but true or false is reported. */
	fullWidth?: boolean;
	disabled?: boolean;
	/** Why the button is off; shown in its tooltip while it is. A button that is off without one is reported. */
	disabledReason?: string;
	/**
	 * An icon (a name from the list of `Badge` and `Section`) drawn after the content, invisible until the button is hovered or has the keyboard focus.
	 * It keeps its room, so the text does not move when it appears. Decorative: hidden from assistive technology.
	 *
	 * @iconProp
	 */
	hoverIcon?: string;
	/** For a button that opens or closes something (a menu, a panel): whether it is open. Writes aria-expanded; anything but true or false is reported. */
	ariaExpanded?: boolean;
	/** Id of what the button opens or closes (aria-controls). */
	ariaControls?: string;
	/** What the button opens: writes `aria-haspopup` (`menu`, `dialog`, `listbox`, `tree` or `grid`). Pair it with `ariaExpanded`. An unknown value is reported and nothing is written. */
	popup?: 'menu' | 'dialog' | 'listbox' | 'tree' | 'grid';
	/** The button element, for a host that focuses it or anchors something to it (a menu). A ref object or a callback, code only: anything else is reported and ignored. */
	elementRef?: React.Ref<HTMLButtonElement>;
	/** `data-*` attributes written on the button (`{ kind: 'title' }` gives `data-kind="title"`). Keys are lowercase words joined by dashes; values are text, numbers or booleans; others are reported and dropped. */
	data?: Record<string, string | number | boolean>;
}

// Plain button element, not `Button`: its variants force nowrap, a size and a centred box, and this one must read as the text around it.
// Inherited font and colour, no padding; the border is there (transparent) so that showing it on hover moves nothing.
// Full class names: Tailwind reads source text.
const TEXT_BUTTON_CLASS =
	'group inline-flex items-start rounded border border-transparent p-0 text-left text-inherit [font:inherit] break-words cursor-pointer hover:border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-border disabled:cursor-not-allowed disabled:opacity-50';

// Same width for the wrapper that carries the tooltip while the button is off.
const WIDE = 'w-full';

// The icon appears on hover or keyboard focus of the button (group) and keeps its room while hidden.
// Its holder is one line high (`1lh`, the inherited line height), so the icon is centred on the first line at any font size.
const HOVER_ICON_CLASS = 'inline-flex h-[1lh] shrink-0 items-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100';

function isPlainText(children: React.ReactNode): boolean {
	if (typeof children === 'string' || typeof children === 'number') {
		return true;
	}
	return Array.isArray(children) && children.length > 0 && children.every(child => typeof child === 'string' || typeof child === 'number');
}

/**
 * A bare button for text that must look like the surrounding text: it inherits the font and the colour, has no padding and wraps over several lines;
 * a border shows on hover, and an optional icon appears on hover or keyboard focus. For a title you click to edit, or a value that opens a menu. For a
 * labelled action use ButtonAction; for a small filter or status pill use ChipButton.
 *
 * @registryCategory atomic
 * @registryTags text inline
 */
export function TextButton({ label, children: childrenGiven, onClick, ariaLabel, fullWidth, disabled, disabledReason, hoverIcon, ariaExpanded, ariaControls, popup, elementRef, data }: TextButtonProps) {
	const wide = fullWidthOption('TextButton', fullWidth);
	const name = textOf('TextButton', 'ariaLabel', ariaLabel);
	const labelText = textOf('TextButton', 'label', label);
	// A list with nothing in it (`items: []`) is no content.
	const hasChildren = childrenGiven !== undefined && childrenGiven !== null && !(Array.isArray(childrenGiven) && childrenGiven.length === 0);
	if (labelText !== undefined && hasChildren) {
		reportAuthoringMistake('[TextButton] label and children are both given: the label is drawn, the children are ignored.');
	}
	// The label wins over the children.
	const children = labelText !== undefined ? labelText : hasChildren ? childrenGiven : undefined;
	const plain = labelText !== undefined || isPlainText(children);
	if (children === undefined) {
		reportAuthoringMistake('[TextButton] has no label and no children: the button is empty.');
	} else if (!plain && ariaLabel === undefined) {
		reportAuthoringMistake('[TextButton] content that is not plain text needs an ariaLabel: the button has no accessible name.');
	}
	const reason = typeof disabledReason === 'string' && disabledReason !== '' ? disabledReason : undefined;
	const off = disabled === true;
	if (off && reason === undefined) {
		const shown = plain ? (Array.isArray(children) ? children.join('') : String(children)) : (name ?? 'button');
		reportAuthoringMistake(`[TextButton] "${shown}" is off without a disabledReason: the user cannot tell why.`);
	}
	const iconNode = renderIconProp(hoverIcon, 'TextButton.hoverIcon', 'h-3.5 w-3.5');
	const button = (
		// violations-suppress: react/no-raw-button TextButton IS an atomic button: Button forces nowrap, a size and a centred box
		<button
			type="button"
			className={[TEXT_BUTTON_CLASS, wide && WIDE].filter(Boolean).join(' ')}
			onClick={onClick}
			disabled={off}
			aria-label={name}
			aria-haspopup={popupAttribute('TextButton', popup)}
			aria-expanded={expandedAttribute('TextButton', ariaExpanded)}
			aria-controls={textOf('TextButton', 'ariaControls', ariaControls)}
			ref={buttonRef('TextButton', elementRef)}
			{...validatedDataAttributes('TextButton', data)}
		>
			{children}
			{iconNode && (
				<span aria-hidden="true" data-hover-icon="" className={HOVER_ICON_CLASS}>
					{iconNode}
				</span>
			)}
		</button>
	);
	if (off && reason !== undefined) {
		return <Tooltip content={reason} className={wide ? WIDE : undefined}>{button}</Tooltip>;
	}
	return button;
}
