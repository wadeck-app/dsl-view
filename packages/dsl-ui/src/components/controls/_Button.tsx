import React from 'react';
import type { ButtonHTMLAttributes } from 'react';

import { Loader2 } from 'lucide-react';

import type { LayeredLoadingStyle } from './buttonLoading.js';
import { LOADING_BUTTON_CLASSES, LOADING_LABEL_CLASSES, LoadingLayer, useVisualLoading, withoutDisabledLook } from './buttonLoading.js';
import type { LoadingStyle } from './buttonLoading.js';
import { DEFAULT_LOADING_STYLE } from './buttonLoading.js';

import { useWarnMissingOnSolidToken } from '@dsl-ui/utils/onSolidToken.js';

import { Tooltip } from '../overlay/Tooltip.js';
import { resolveLockedSize, useButtonContext } from './buttonContext.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';

type Variant = 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'neutral' | 'success' | 'ghost' | 'link' | 'chip';
type Size = 'xs' | 'sm' | 'md' | 'icon' | 'icon-field' | 'icon-sm' | 'icon-xs' | 'none';
type Shape = 'default' | 'stack';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
	variant?: Variant;
	size?: Size;
	/** 'stack' arranges children in a column (icon above label) instead of a row - used by option-picker style buttons. */
	shape?: Shape;
	/**
	 * Inside a bar that owns the button size (ActionBar, CardActions, DialogFooter...), keeps this button's own `size` and says why
	 * ("the primary action of the page must be the largest"). Without a reason the bar wins and the author is told.
	 */
	sizeOverrideReason?: string;
	disabledReason?: string;
	loading?: boolean;
	/**
	 * How the wait is shown while `loading`: spinner (default), sweep, dots, bar, pulse, orbit, fill, ring, sparkle, shimmer, glow, stripes
	 * (the list is `LOADING_STYLES` in buttonLoading.tsx). Every style keeps the button the size it has at rest (`spinner` draws its arc over the
	 * hidden label); `sparkle` and `glow` float outside the box without taking room, and every style has a calm answer to reduced motion.
	 * The animation shows on the click render itself and stays at least 500 ms, so an instant request does not flash it.
	 * @default 'sweep'
	 */
	loadingStyle?: LoadingStyle;
	/** Only for the `link` variant: `hover` (default) underlines on hover, `always` underlines at rest too. */
	underline?: 'hover' | 'always';
	/**
	 * Classes for the span that carries the tooltip (present only while the button has a tooltip). A button that fills its container
	 * (`w-full`, a list row) must size that span too: it is `inline-flex`, so it shrinks around the button otherwise.
	 */
	tooltipClassName?: string;
}

// @formatter:off
// focus-visible, not focus: a mouse click shouldn't paint the keyboard focus ring - that ring
// is what makes a Tab/ChipButton read as "a button" after clicking it, which they shouldn't.
const BASE =
	'inline-flex items-center justify-center rounded font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed cursor-pointer';

// A button that only waits keeps the pointer it has at rest: no forbidden cursor (it is not "off"), no progress cursor (the animation says it waits).
const BASE_WAITING = BASE.replace('disabled:cursor-not-allowed cursor-pointer', 'cursor-pointer disabled:cursor-pointer');

// An unavailable action. A filled button turns muted: its accent at half opacity reads as ANOTHER colour (on a dark panel, a washed-out
// orange next to the live orange of a chip). The other variants are neutral or outlines and just fade.
const FADED = ' disabled:opacity-50';
const MUTED_FILL = ' disabled:bg-muted-bg disabled:text-muted disabled:hover:bg-muted-bg';

// A button label is short and one line: wrapped, a row of buttons goes uneven (one button 42px high next to a 26px one).
// 'stack' buttons arrange their own column and keep normal wrapping. A row that is too narrow wraps its buttons whole
// (HorizontalStack `wrap`), it does not break their labels.
const NOWRAP = 'whitespace-nowrap';

// Every variant carries `border`, transparent where the design has no visible outline.
// Variants pick colour, never geometry: secondary and danger-outline used to be the only
// ones with a border, which made them 2px taller than primary/danger/neutral/success at
// the same size. In a row of actions that reads as buttons of three different heights.
const VARIANT_CLASSES: Record<Variant, string> = {
	primary:
		'border border-transparent bg-[var(--color-primary-solid)] text-primary-ink hover:bg-[var(--color-primary-solid-hover)] focus-visible:ring-[var(--color-primary-solid)]' + MUTED_FILL,
	secondary:
		'border border-border bg-surface text-content hover:bg-bg-secondary focus-visible:ring-border' + FADED,
	danger: 'border border-transparent bg-danger text-on-solid hover:bg-danger/80 focus-visible:ring-danger' + MUTED_FILL,
	'danger-outline': 'border border-danger text-danger hover:bg-danger-bg focus-visible:ring-danger' + FADED,
	neutral:
		'border border-transparent bg-muted-bg text-content hover:bg-bg-secondary focus-visible:ring-border' + FADED,
	success: 'border border-transparent bg-success text-on-solid hover:bg-success/80 focus-visible:ring-success' + MUTED_FILL,
	ghost: 'border border-transparent text-muted hover:bg-muted-bg hover:text-content focus-visible:ring-border' + FADED,
	// Deliberately excluded: `link` is text, not a box, so it drops padding and border.
	link: 'text-primary hover:underline focus-visible:ring-primary px-0 py-0' + FADED,
	/*
	 * Geometry only. The caller owns fill, ink and outline.
	 *
	 * For ChipButton, whose whole job is to apply one of seven hue palettes. It used to build on
	 * `ghost`, and `ghost` names a colour: its `text-muted` and `border-transparent` collided with the
	 * palette's `text-hue-*` and `border-*-400`, and which one won was decided by where Tailwind
	 * happened to emit each utility, not by intent. Both collisions went to ghost -- `.text-muted` is
	 * emitted after `.text-hue-green`, `.border-transparent` after `.border-green-400` -- so EVERY
	 * coloured chip rendered with grey ink and no outline, everywhere in the design system. Measured on
	 * the log pane's "Live" chip: rgb(156,163,175) text on a green fill, which reads as switched off.
	 *
	 * A variant that contributes no colour cannot lose that argument.
	 */
	chip: 'border focus-visible:ring-border' + FADED,
};

const SIZE_CLASSES: Record<Size, string> = {
	// xs is the 22px toolbar scale (SearchBar sm, ChipButton, RefreshButton, CompactSelect sm): a text action beside them.
	xs: 'px-2 py-0.5 text-xs leading-4 gap-1',
	sm: 'px-3 py-1 text-xs leading-4 gap-1.5',
	md: 'px-4 py-2 text-sm gap-2',
	icon: 'h-9 w-9 p-0',
	// 2.375rem is 38px: the height a Field* control renders at (py-2 + text-sm line + border).
	// A trailing icon button beside a field has to match it, and none of the other icon sizes did.
	'icon-field': 'h-[2.375rem] w-[2.375rem] p-0',
	// icon-sm and icon-xs are as tall as the text buttons they sit beside: sm is 26px (py-1 text-xs), xs is 22px (the toolbar scale).
	'icon-sm': 'h-[1.625rem] w-[1.625rem] p-0',
	'icon-xs': 'h-[1.375rem] w-[1.375rem] p-0',
	// Opt-out for a caller that supplies its own full geometry via className (chip, tab, swatch).
	none: '',
};

const SHAPE_CLASSES: Record<Shape, string> = {
	default: '',
	stack: 'flex-col gap-2',
};
// @formatter:on

/**
 * The class string for a button of this variant and size.
 *
 * Exported so a control that must render as a different element - an anchor, for a
 * navigation that reads as a button - gets the same geometry by construction rather than by
 * a copy that drifts. Consumers restating these classes is how one app ended up with 19
 * distinct button sizings.
 */
export function buttonClasses(variant: Variant = 'primary', size: Size = 'md', className = '', underline: 'hover' | 'always' = 'hover'): string {
	return [BASE, NOWRAP, linkVariantClasses(variant, underline, classFor('Button', 'variant', variant, VARIANT_CLASSES, 'primary')), linkSizeClasses(variant, classFor('Button', 'size', size, SIZE_CLASSES, 'md')), className].filter(Boolean).join(' ');
}

/** The `link` variant underlines on hover; `always` underlines at rest too (a link in running text). Any other variant is returned as it is. */
function linkVariantClasses(variant: Variant, underline: 'hover' | 'always', variantClasses: string): string {
	return variant === 'link' && underline === 'always' ? variantClasses.replace('hover:underline', 'underline') : variantClasses;
}

/** A link is text, not a box: it takes the size's font and gap but never its padding. */
function linkSizeClasses(variant: Variant, sizeClasses: string): string {
	return variant === 'link' ? sizeClasses.split(' ').filter(token => !/^p[xy]-/.test(token)).join(' ') : sizeClasses;
}

// Leading underscore on the filename (guiding-principles.md §2/§29): Button is never an
// independently registrable DSL $type, only an internal React building block consumed directly
// by ButtonAction/ButtonSave/ButtonCancel/CreateTokenDialog and others. No @registryCategory
// needed - the _Button.tsx filename itself exempts it from no-missing-registry-jsdoc.
export function Button({
	variant,
	size,
	shape = 'default',
	sizeOverrideReason,
	className = '',
	disabled,
	disabledReason,
	title,
	loading = false,
	loadingStyle = DEFAULT_LOADING_STYLE,
	underline = 'hover',
	tooltipClassName,
	children,
	...props
}: ButtonProps) {
	const buttonContext = useButtonContext();
	const { size: ctxSize, defaultVariant: ctxVariant } = buttonContext;
	// Explicit prop wins, then the context default, then the hardcoded fallback.
	const resolvedVariant = variant ?? ctxVariant ?? 'primary';
	// 'chip' always owns its own geometry, so it defaults to 'none' rather than 'md'.
	const locked = sizeOverrideReason !== undefined && sizeOverrideReason.trim() !== '' ? { size, mismatch: undefined } : resolveLockedSize(size, buttonContext);
	if (locked.mismatch) {
		reportAuthoringMistake(`[Button] ${locked.mismatch}`);
	}
	const resolvedSize = locked.size ?? ctxSize ?? (resolvedVariant === 'chip' ? 'none' : 'md');
	const isDisabled = disabled || loading;
	// 'stack' shape callers (option-picker style buttons) own their full color and sizing via className -
	// SIZE_CLASSES/VARIANT_CLASSES would fight with their custom padding and active/inactive color classes.
	const isStack = shape === 'stack';
	useWarnMissingOnSolidToken(!isStack && (resolvedVariant === 'danger' || resolvedVariant === 'success'));
	const visualLoading = useVisualLoading(loading);
	// A button that only waits keeps its look: the faded / muted fill is for a button that is off. An explicit `disabled` keeps it.
	const waitingOnly = loading && !disabled;
	const baseVariantClasses = classFor('Button', 'variant', resolvedVariant, VARIANT_CLASSES, 'primary');
	const variantClasses = linkVariantClasses(resolvedVariant, underline, baseVariantClasses);
	const sizeForVariant = linkSizeClasses(resolvedVariant, classFor('Button', 'size', resolvedSize, SIZE_CLASSES, 'md'));
	const layered = visualLoading && loadingStyle !== 'spinner' && loadingStyle !== 'none' && !isStack;
	const layerStyle = loadingStyle as LayeredLoadingStyle;
	const spinning = visualLoading && loadingStyle === 'spinner' && !isStack;
	const btn = (
		// violations-suppress: react/no-raw-button Button IS the atomic wrapper - this is intentional
		<button
			{...props}
			// A button without a type submits the form it sits in. Cancel, copy, tab and every other
			// action button must not; ButtonSave opts in with an explicit type="submit".
			type={props.type ?? 'button'}
			disabled={isDisabled}
			aria-busy={props['aria-busy'] ?? (loading || undefined)}
			data-loading={visualLoading ? loadingStyle : undefined}
			data-dsl-button={resolvedVariant}
			// A button that only waits shows the progress cursor: the forbidden one says "you cannot", which is not what a pending request means.
			className={[waitingOnly ? BASE_WAITING : BASE, !isStack && NOWRAP, !isStack && (waitingOnly ? withoutDisabledLook(variantClasses) : variantClasses), !isStack && sizeForVariant, classFor('Button', 'shape', shape, SHAPE_CLASSES, 'default'), layered && LOADING_BUTTON_CLASSES[layerStyle], spinning && 'relative', className]
				.filter(Boolean)
				.join(' ')}
		>
			{spinning && <Loader2 className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 animate-spin" aria-hidden="true" />}
			{spinning ? (
				// The label stays in the flow, transparent (so still the accessible name), under the arc: the button keeps the size it has at rest.
				<span className="opacity-0 inline-flex items-center justify-center [gap:inherit]">{children}</span>
			) : layered ? (
				<>
					<LoadingLayer style={layerStyle} />
					{/* The label stays in the flow (so the button keeps its size) and above the animated layer; [gap:inherit] keeps the icon-to-text gap. */}
					<span className={['relative inline-flex items-center justify-center [gap:inherit]', LOADING_LABEL_CLASSES[layerStyle]].filter(Boolean).join(' ')}>{children}</span>
				</>
			) : (
				children
			)}
		</button>
	);
	// The tooltip of a button is the dsl-ui one, never the native `title` attribute: the reason it is off while it is, the `title` otherwise.
	const tip = isDisabled && disabledReason ? disabledReason : title;
	if (tip) {
		// A tooltip repeating the accessible name (an icon-only button labelled by it) does not describe the button a second time.
		return <Tooltip content={tip} className={tooltipClassName} describe={props['aria-label'] !== tip}>{btn}</Tooltip>;
	}
	return btn;
}
