import React from 'react';
import { LoaderCircle, X } from 'lucide-react';

import { useWarnMissingOnSolidToken } from '@dsl-ui/utils/colors/onSolidToken.js';

import { HUE_TINT_CLASSES, type ChipColor } from '@dsl-ui/utils/colors/chipColors.js';
import { iconByName } from '../icons/iconByName.js';
import { AppLink, usableLinkTarget } from '@dsl-ui/components/navigation/AppLink.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { classFor, warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { reportAuthoringError } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { dataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';
import { hueVariables, usableHue } from '@dsl-ui/utils/colors/hueColors.js';
import { LoadingRing, LOADING_BUTTON_CLASS, useVisualLoading } from '@dsl-ui/components/controls/buttons/buttonLoading.js';

/**
 * The one list of variant names, as a literal union (the schema generator reads this form, a derived type becomes `unknown` and loses the check).
 * Every component that speaks the Badge palette (Notice, Banner, Card ribbon, a DataTable badge column) uses or narrows this type.
 */
export type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';

export interface BadgeProps {
    /** The text; a number is shown as it is (a count). */
    label: string | number;
    variant?: BadgeVariant;
    /**
     * An identity colour, for a kind that is not a status (the host of a session, a category): the tint and ink of that hue, over the variant
     * colours. Use `variant` for good/bad/warn, `hue` for "which kind". Both on one badge: the hue wins.
     *
     * A NUMBER from 0 to 360 (a hue angle, for a colour computed from data such as a step's order) gives the tint, a 1px border and the ink of that hue,
     * readable in both themes (ink 4.5:1 on the tint, border 3:1 on the page); it ignores `tone`. With `variant` too the hue wins and it is reported.
     * 360 is the same hue as 0; any other number outside 0..360 wraps modulo 360 (reported); a value that is not a number is ignored (reported).
     * Keep the colour from being the only signal: the label says it too.
     */
    hue?: ChipColor | number;
    /**
     * With a hue given as a NUMBER (0 to 360, a hue angle) the border is dashed: a step that is planned, optional or not run yet. Needs a numeric
     * `hue`: without one it is reported and ignored. Default false.
     */
    dashed?: boolean;
    /**
     * A wait is in progress (a machine being checked): a lit ring turns just outside the border, the same orbit as a loading Button. The badge keeps its size,
     * its label and its place (the ring is drawn over the margin, it takes no room). Carries `aria-busy` and `data-loading="orbit"`. The ring shows on the
     * render that sets `loading` and stays at least 500 ms, so an instant answer does not flash it; reduced motion gets a calm still ring. Default false.
     */
    loading?: boolean;
    /**
     * How `loading` shows. `orbit` (default): the lit ring around the badge. `spinner`: no ring, a loader icon turns in place of the badge `icon` (before the label when it has none),
     * same size and layout; reduced motion gets the same icon, still. Carries `data-loading="spinner"`. Unknown value: reported, drawn as `orbit`.
     */
    loadingStyle?: 'orbit' | 'spinner';
    /** An icon name drawn before the label (see the icon list of `Button`); an unknown name is reported. @iconProp */
    icon?: string;
    /** The accessible name when it must say more than the visible text (a bare count: "3 unread notices"). Named `ariaLabel` because the entries generator skips `aria-*` props. */
    ariaLabel?: string;
    /** Data attributes written on the badge (`{ kind: 'host' }` gives `data-kind="host"`), for a host that finds it again. */
    data?: Record<string, string | number | boolean>;
    /**
     * Visual weight. 'solid' fills with the variant colour, 'subtle' tints the background and
     * colours the text.
     *
     * The variants used to disagree: success and danger were solid while warning and info
     * were subtle, so a status set drawing on several of them rendered as heavy and light
     * pills in the same row. A caller showing a set of statuses picks one tone for all of
     * them.
     */
    tone?: 'solid' | 'subtle';
    size?: 'xs' | 'sm' | 'md';
    /**
     * Makes the badge a link: an app path such as `/modules/queue/webhooks`, navigated through the router without a
     * page load. Ignored, with an error in the console, when it is not an absolute app path (or an http(s)/mailto URL
     * with `external`).
     */
    href?: string;
    /** Opens `href` as an external URL in a new tab. */
    external?: boolean;
    /**
     * Makes the badge removable: a cross inside it calls this. The badge then carries an inset ring in its variant colour
     * (same height as the other badges) and the cross shows a solid disc on hover and a focus ring on keyboard focus.
     * Not available together with `href`: a link badge is not removable, `onRemove` is ignored with an error in the console.
     */
    onRemove?: () => void;
    /** Accessible name of the cross. Default: "Remove <label>". */
    removeLabel?: string;
    /** Tooltip of the whole badge, the dsl-ui one (the cross has none). */
    title?: string;
    /**
     * Puts the badge in the tab order, with a focus ring, so a keyboard user can open its `title` tooltip. Use it when the tooltip says something the
     * label does not (the host's full name, why a state is shown); leave it off otherwise, a tab stop that shows nothing is noise. Needs `title`
     * (reported without it). Not for a link or removable badge: they are focusable already. Default false.
     */
    focusable?: boolean;
}

// Keyboard focus of a badge that is not a link: the same ring as a link badge, drawn on the pill.
const FOCUSABLE_CLASSES = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[var(--color-primary-solid)]';

// @formatter:off
const SOLID_CLASSES: Record<BadgeVariant, string> = {
    default:  'bg-surface border border-border text-content',
    primary:  'bg-primary text-on-primary',
    success:  'bg-success text-on-solid',
    // Warning has no readable solid form: white on the amber fill fails contrast, so it uses
    // its subtle pair in both tones.
    warning:  'bg-warning-bg text-warning-text',
    danger:   'bg-danger text-on-solid',
    info:     'bg-info-bg text-info-text',
};

/** The subtle look of each variant (tinted background, coloured text): shared with the components that wear a badge colour (TopRibbon). */
export const BADGE_SUBTLE_CLASSES: Record<BadgeVariant, string> = {
    default:  'bg-muted-bg text-muted',
    primary:  'bg-primary-light text-primary',
    success:  'bg-success-bg text-success-text',
    warning:  'bg-warning-bg text-warning-text',
    danger:   'bg-danger-bg text-danger-text',
    info:     'bg-info-bg text-info-text',
};

/** The variant names at run time, from the exhaustive table above: the compiler fails this file when a union member has no row, so the list cannot drift from the type. */
export const BADGE_VARIANTS = Object.keys(BADGE_SUBTLE_CLASSES) as BadgeVariant[];

// A removable badge is outlined in its own colour by an INSET ring, not a border: a border would make it 2px taller than the
// other badges of the row.
const REMOVABLE_RING_CLASSES: Record<BadgeVariant, string> = {
    default:  'ring-1 ring-inset ring-border',
    primary:  'ring-1 ring-inset ring-primary',
    success:  'ring-1 ring-inset ring-success',
    warning:  'ring-1 ring-inset ring-warning',
    danger:   'ring-1 ring-inset ring-danger',
    info:     'ring-1 ring-inset ring-info-text',
};

// Cross of a subtle badge: a solid disc on hover (the variant's accent with its ink) and a focus ring in the variant's text colour.
const REMOVE_SUBTLE_CLASSES: Record<BadgeVariant, string> = {
    default:  'hover:bg-muted hover:text-surface focus-visible:ring-muted',
    primary:  'hover:bg-primary hover:text-on-primary focus-visible:ring-primary',
    success:  'hover:bg-success hover:text-on-solid focus-visible:ring-success-text',
    warning:  'hover:bg-warning-text hover:text-warning-bg focus-visible:ring-warning-text',
    danger:   'hover:bg-danger hover:text-on-solid focus-visible:ring-danger-text',
    info:     'hover:bg-info-text hover:text-info-bg focus-visible:ring-info-text',
};

const SIZE_CLASSES: Record<NonNullable<BadgeProps['size']>, string> = {
    xs: 'px-1.5 py-0 text-2xs',
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-sm',
};
// @formatter:on

const REMOVE_BUTTON_CLASSES = 'ml-1 -mr-1 inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors focus:outline-none focus-visible:ring-2';
// A solid badge is already filled with the accent: a disc of the same colour would not show, so the cross gets a tint of its own ink.
const REMOVE_SOLID_CLASSES = 'hover:bg-[color-mix(in_srgb,currentColor_25%,transparent)] focus-visible:ring-current';

// A hue given as a number: the colours come from the inline --hue-* variables (hueColors.ts), the class names stay written out in full.
const NUMERIC_HUE_CLASSES = 'border border-[var(--hue-fill)] bg-[var(--hue-tint)] text-[var(--hue-ink)]';
const REMOVE_NUMERIC_HUE_CLASSES = 'hover:bg-[var(--hue-fill)] hover:text-[var(--hue-tint)] focus-visible:ring-[var(--hue-fill)]';

// A link badge keeps the badge's look; hover and keyboard focus are the only additions.
const LINK_CLASSES =
    'no-underline transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-[var(--color-primary-solid)]';

export const BADGE_LOADING_STYLES = ['orbit', 'spinner'] as const;
export type BadgeLoadingStyle = (typeof BADGE_LOADING_STYLES)[number];

/**
 * @registryCategory atomic
 * @registryTags badge status
 */
export function Badge({ label: rawLabel, variant: variantProp, hue: hueProp, dashed = false, loading = false, loadingStyle = 'orbit', icon, ariaLabel, data, tone = 'solid', size = 'sm', href, external = false, onRemove, removeLabel, title, focusable = false }: BadgeProps) {
    const label = String(rawLabel);
    const waiting = useVisualLoading(loading);
    warnUnknownChoice('Badge', 'loadingStyle', loadingStyle, Object.fromEntries(BADGE_LOADING_STYLES.map(style => [style, true])));
    const spinning = waiting && loadingStyle === 'spinner';
    const ringed = waiting && !spinning;
    const variant = variantProp ?? 'default';
    // A number is a computed hue angle (inline colours); a string is one of the named hues.
    const numericHue = typeof hueProp === 'string' ? undefined : usableHue('Badge', hueProp);
    const hue = typeof hueProp === 'string' ? hueProp : undefined;
    if (numericHue !== undefined && variantProp !== undefined) {
        reportAuthoringError(`[Badge] "${label}" has both hue and variant: the hue is drawn, variant is ignored. Drop one of them.`);
    }
    if (dashed === true && numericHue === undefined) {
        reportAuthoringError(`[Badge] "${label}" has dashed without a numeric hue: the dashed border belongs to a hue given as a number (0 to 360), it is ignored.`);
    }
    // Only the solid fills of these variants paint text-on-solid.
    useWarnMissingOnSolidToken(tone !== 'subtle' && (variant === 'primary' || variant === 'success' || variant === 'danger'));
    const variantBase = classFor('Badge', 'variant', variant, tone === 'subtle' ? BADGE_SUBTLE_CLASSES : SOLID_CLASSES, 'default');
    const baseClasses = hue === undefined ? variantBase : (HUE_TINT_CLASSES[hue as ChipColor] ?? variantBase);
    const target = usableLinkTarget(href, external, 'Badge');
    const removable = onRemove !== undefined && !target;
    if (onRemove && target) {
        reportAuthoringError(`[Badge] "${label}" has both href and onRemove: a link badge is not removable, the cross is not shown. Drop one of them.`);
    }
    // Outline: the variant's own border (default solid has one) gives way to an inset ring, so the height stays that of the other badges.
    const variantClasses = numericHue !== undefined
        ? `${NUMERIC_HUE_CLASSES}${dashed === true ? ' border-dashed' : ''}`
        : removable
        ? `${baseClasses.replace(/(^|\s)border(-\S+)?(?=\s|$)/g, ' ').trim()} ${classFor('Badge', 'variant', variant, REMOVABLE_RING_CLASSES, 'default')}`
        : baseClasses;
    const removeToneClasses = numericHue !== undefined ? REMOVE_NUMERIC_HUE_CLASSES : tone === 'subtle' ? classFor('Badge', 'variant', variant, REMOVE_SUBTLE_CLASSES, 'default') : REMOVE_SOLID_CLASSES;
    // What the badge says, readable without a class (an app test asserts on it): the variant it is drawn with (an unknown one is drawn as default) and its tone. A key of `data` wins.
    const dataAttrs = { 'data-variant': BADGE_VARIANTS.includes(variant) ? variant : 'default', 'data-tone': tone, ...(loading ? { 'aria-busy': true } : {}), ...(spinning ? { 'data-loading': 'spinner' } : ringed ? { 'data-loading': 'orbit' } : {}), ...dataAttributes(data) };
    if (focusable === true && !title) {
        reportAuthoringError(`[Badge] "${label}" is focusable but has no title: there is no tooltip for the keyboard to open. Add a title, or drop focusable.`);
    }
    const keyboardStop = focusable === true && !!title && !target && !removable;
    const content = (
        <>
            {spinning ? <LoaderCircle aria-hidden="true" data-loading-icon="" className="h-3 w-3 shrink-0 animate-spin motion-reduce:animate-none" /> : icon !== undefined && iconByName(icon, `Badge "${label}"`, 'h-3 w-3 shrink-0')}
            {label}
            {ringed && <LoadingRing />}
        </>
    );
    const hueStyle = numericHue === undefined ? undefined : hueVariables(numericHue);
    const classes = `inline-flex items-center ${icon === undefined && !spinning ? '' : 'gap-1'} ${ringed ? `${LOADING_BUTTON_CLASS} ` : ''}rounded-full font-medium ${variantClasses} ${classFor('Badge', 'size', size, SIZE_CLASSES, 'sm')}`;
    // The tooltip is the dsl-ui one, never the native title attribute.
    const withTooltip = (badge: React.ReactElement) => (title ? <Tooltip content={title}>{badge}</Tooltip> : badge);
    if (target) {
        return withTooltip(
            <AppLink href={target} external={external} aria-label={ariaLabel ?? label} className={`${classes} ${LINK_CLASSES}`} style={hueStyle} {...dataAttrs}>
                {content}
            </AppLink>,
        );
    }
    if (removable) {
        return withTooltip(
            <span className={classes} role={ariaLabel === undefined ? undefined : 'img'} aria-label={ariaLabel} style={hueStyle} {...dataAttrs}>
                {content}
                <button type="button" onClick={onRemove} aria-label={removeLabel ?? `Remove ${label}`} className={`${REMOVE_BUTTON_CLASSES} ${removeToneClasses}`}>
                    <X size={12} aria-hidden="true" />
                </button>
            </span>,
        );
    }
    return withTooltip(
        <span className={keyboardStop ? `${classes} ${FOCUSABLE_CLASSES}` : classes} tabIndex={keyboardStop ? 0 : undefined} role={ariaLabel === undefined ? undefined : 'img'} aria-label={ariaLabel} style={hueStyle} {...dataAttrs}>
            {content}
        </span>,
    );
}
