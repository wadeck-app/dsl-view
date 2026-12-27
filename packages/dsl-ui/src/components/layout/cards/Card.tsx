import React from 'react';

import { fillClasses, joinClasses } from '@dsl-ui/utils/colors/fillClasses.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { isNestedInteractive } from '@dsl-ui/utils/dom/nestedInteractive.js';
import { stickyShellBarClasses } from '@dsl-ui/utils/dom/stickyShellBar.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

import type { IconComponent, IconName } from '@dsl-ui/components/display/icons/iconByName.js';
import { CardRibbonRow } from './_CardRibbon.js';

export interface CardProps {
    /** @slot tag:atomic, tag:composite, tag:disposition */
    children: React.ReactNode;
    className?: string;
    padding?: 'none' | 'sm' | 'md' | 'lg';
    shadow?: boolean;
    border?: boolean;
    /** Square corners (radius 0) instead of the rounded ones. A scrollbar inside then runs to the very ends of the panel. @default false */
    square?: boolean;
    header?: React.ReactNode;
    /** A small label hanging, centred, from the top edge of the card (the kind of the item: "Cron"). The card draws it in its own 16px row above the content, so it covers nothing. */
    ribbonLabel?: string;
    /** Drawn before the ribbon label; decorative: a Lucide component, or an icon name when written in YAML. Needs `ribbonLabel`. @iconProp */
    ribbonIcon?: IconComponent | IconName;
    /** Colour of the ribbon, same names as `Badge.variant` (subtle look). Default `default`. Needs `ribbonLabel`. */
    // A literal union on purpose: the schema generator reads each file alone and turns an imported type into `unknown`. CardRibbon.test checks it equals BadgeVariant.
    ribbonVariant?: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
    /** Native tooltip of the ribbon. Needs `ribbonLabel`. */
    ribbonTitle?: string;
    /** Classes of the host for a palette the variants do not cover. A `bg-` class replaces the background of the variant and a `text-` colour its text colour (the order of class names decides nothing in Tailwind), so give both to repaint it. Code only. Needs `ribbonLabel`. */
    ribbonClassName?: string;
    footer?: React.ReactNode;
    onClick?: () => void;
    /**
     * The accessible name of a clickable card (`onClick`), written as `aria-label`. Without it the name is the whole content of the card, so two cards
     * with the same words are two buttons with the same name; say what the click does ("Open job-1"). Named `ariaLabel`, not `aria-label`, because the
     * generator skips aria-* props. A card without `onClick` has no role to name: the label is not written and the author is told.
     */
    ariaLabel?: string;
    /**
     * Takes the height its parent gives it (a dashboard tile) instead of the height of its content: the body grows and a
     * child that also `fill`s (a Chart, a stack) shares the room left between header and footer. The parent needs a
     * definite height.
     * @default false
     */
    fill?: boolean;
    /**
     * Sticks the card under the app shell bar while the page scrolls (`top: var(--app-shell-bar-height, 0px)`: the top of the page when there is no shell),
     * above the page content and below the bar and every overlay. Sticks within its parent, so the parent must be taller than the card and must not clip
     * (`overflow` other than visible) between them. Only `true` switches it on.
     * @default false
     */
    sticky?: boolean;
    /**
     * Caps the height of the card, relative to the viewport, and makes its BODY scroll: the header and the footer stay visible (the card becomes a
     * flex column). For a long list in a `sticky` card (a step rail) that would otherwise run past the bottom of the screen. With `sticky` the cap
     * is the room under the shell bar and its sub-bar (`viewport` = all of it, `viewport-3/4` = three quarters of it, `viewport-1/2` = half of
     * it); without `sticky` it is the plain viewport height (100vh, 75vh, 50vh). A closed list, no free CSS; an unknown value is reported and ignored.
     * Unset: the card is as tall as its content.
     */
    maxHeight?: 'viewport' | 'viewport-3/4' | 'viewport-1/2';
}

// Written out in full, Tailwind reads source text. Underscores are spaces in a Tailwind arbitrary value (calc needs spaces around - and *).
const MAX_HEIGHT_CLASSES: Record<NonNullable<CardProps['maxHeight']>, string> = {
    'viewport': 'max-h-[100vh]',
    'viewport-3/4': 'max-h-[75vh]',
    'viewport-1/2': 'max-h-[50vh]',
};

// Same sizes minus what the shell bar and the sticky sub-bar take (the variables `top-shell-stack` is made of; 0px when absent).
const MAX_HEIGHT_UNDER_SHELL_CLASSES: Record<NonNullable<CardProps['maxHeight']>, string> = {
    'viewport': 'max-h-[calc(100vh_-_var(--app-shell-bar-height,0px)_-_var(--app-shell-subbar-height,0px))]',
    'viewport-3/4': 'max-h-[calc((100vh_-_var(--app-shell-bar-height,0px)_-_var(--app-shell-subbar-height,0px))_*_0.75)]',
    'viewport-1/2': 'max-h-[calc((100vh_-_var(--app-shell-bar-height,0px)_-_var(--app-shell-subbar-height,0px))_*_0.5)]',
};

const PADDING_CLASSES: Record<NonNullable<CardProps['padding']>, string> = {
    none: '',
    sm: 'p-3',
    md: 'p-4',
    lg: 'p-6',
};

// The padding of the body as a length, for a lone ScrollArea that bleeds to the card edge (see CARD_SCROLLER_BLEED).
const CARD_PAD_VAR: Record<NonNullable<CardProps['padding']>, string> = {
    none: '',
    sm: '[--card-pad:0.75rem]',
    md: '[--card-pad:1rem]',
    lg: '[--card-pad:1.5rem]',
};

// A ScrollArea that is the only child of a padded card takes the place of the padding on every side that has one: it reaches the card edge, the header or footer border, and keeps
// the padding as its own inner space. Its scrollbar then sits at the edge of the panel whatever the header, footer or ribbon, and the thumb is 4px from it (theme.css). It takes the card's
// radius as inset, except at the end that touches a header, a ribbon or a footer (square there: `--scroll-inset-start` / `--scroll-inset-end` = 0).
// Full class names written out, never built from a shared prefix: Tailwind reads the source text, and a prefix kept in another constant leaves it a plain `mx-[...]` utility without the variant.
const BLEED_X = '[&>[data-scroll-area]:only-child]:mx-[calc(0px_-_var(--card-pad))] [&>[data-scroll-area]:only-child]:px-[calc(var(--card-pad)_+_var(--scroll-pad,0px))]';
const BLEED_TOP = '[&>[data-scroll-area]:only-child]:mt-[calc(0px_-_var(--card-pad))] [&>[data-scroll-area]:only-child]:pt-[calc(var(--card-pad)_+_var(--scroll-pad,0px))]';
const BLEED_BOTTOM = '[&>[data-scroll-area]:only-child]:mb-[calc(0px_-_var(--card-pad))] [&>[data-scroll-area]:only-child]:pb-[calc(var(--card-pad)_+_var(--scroll-pad,0px))]';
const BLEED_RADIUS = '[&>[data-scroll-area]:only-child]:[--scroll-radius:var(--card-radius)]';
const INSET_START_SQUARE = '[&>[data-scroll-area]:only-child]:[--scroll-inset-start:0px]';
const INSET_END_SQUARE = '[&>[data-scroll-area]:only-child]:[--scroll-inset-end:0px]';

// The first block of a card with a ribbon: the 16px ribbon row takes the place of its top padding, so the card is not taller than without a ribbon.
// Other classes, not `pt-0` beside `p-4`: a module stylesheet loaded later that repeats `.p-4` would beat an earlier `.pt-0`.
const PADDING_UNDER_RIBBON: Record<NonNullable<CardProps['padding']>, string> = {
    none: '',
    sm: 'px-3 pb-3',
    md: 'px-4 pb-4',
    lg: 'px-6 pb-6',
};


/**
 * @registryCategory disposition
 * @registryTags card container surface
 */
export function Card({
    children,
    className = '',
    padding = 'md',
    shadow = true,
    border = true,
    square = false,
    header,
    ribbonLabel,
    ribbonIcon,
    ribbonVariant,
    ribbonTitle,
    ribbonClassName,
    footer,
    onClick,
    ariaLabel,
    fill: fillProp = false,
    sticky,
    maxHeight,
}: CardProps) {
    // Only the boolean true switches it on: a YAML string like "yes" must not half-apply the layout.
    const fill = fillProp === true;
    // A closed list: an unknown value is reported once and ignored, so a typo never half-applies the layout. null means "no value".
    const stickyOn = sticky === true;
    let maxHeightClass: string | undefined;
    if (maxHeight !== undefined && maxHeight !== null) {
        const table = stickyOn ? MAX_HEIGHT_UNDER_SHELL_CLASSES : MAX_HEIGHT_CLASSES;
        if (typeof maxHeight === 'string' && Object.prototype.hasOwnProperty.call(table, maxHeight)) {
            maxHeightClass = table[maxHeight];
        } else {
            reportAuthoringMistake(`[Card] unknown maxHeight ${JSON.stringify(maxHeight)}: no height cap is applied. Allowed values: ${Object.keys(MAX_HEIGHT_CLASSES).join(', ')}.`);
        }
    }
    const capped = maxHeightClass !== undefined;
    const isClickable = onClick !== undefined;
    // The ribbon row is drawn only for a non-empty text (see CardRibbonRow); only then does it stand in for the top padding.
    const hasRibbon = typeof ribbonLabel === 'string' && ribbonLabel !== '';
    // aria-label on a div with no role is not announced (the generic role cannot be named): say so rather than silently dropping it.
    if (!isClickable && ariaLabel !== undefined && ariaLabel !== '') {
        reportAuthoringMistake(`[Card] ariaLabel "${ariaLabel}" is ignored: only a clickable Card has a role to name. Add onClick, or remove ariaLabel.`);
    }

    // Only a known padding step has a length to take back: an unknown one is already reported by classFor.
    const bleeds = padding !== 'none' && padding in CARD_PAD_VAR;
    // Under a ribbon without a header the body has no top padding: nothing to take back there.
    const bodyHasTopPadding = !(hasRibbon && !header);
    const bleedClasses = bleeds ? joinClasses(CARD_PAD_VAR[padding], BLEED_X, bodyHasTopPadding && BLEED_TOP, BLEED_BOTTOM, BLEED_RADIUS, (Boolean(header) || hasRibbon) && INSET_START_SQUARE, Boolean(footer) && INSET_END_SQUARE) : '';
    const base = [
        square ? 'rounded-none' : 'rounded-lg', 'bg-surface overflow-hidden [--card-radius:var(--scroll-radius)]',
        border ? 'border border-border' : '',
        shadow ? 'shadow-sm' : '',
        isClickable ? 'cursor-pointer hover:shadow-md transition-shadow' : '',
        fill ? `flex flex-col ${fillClasses(fill)}` : capped ? 'flex flex-col' : '',
        maxHeightClass ?? '',
        stickyShellBarClasses('Card', sticky) ?? '',
        className,
    ]
        .filter(Boolean)
        .join(' ');

    return (
        <div
            className={base}
            onClick={isClickable ? (e) => { if (!isNestedInteractive(e.target, e.currentTarget)) { onClick?.(); } } : undefined}
            role={isClickable ? 'button' : undefined}
            aria-label={isClickable && ariaLabel !== '' ? ariaLabel : undefined}
            tabIndex={isClickable ? 0 : undefined}
            // Only the card's own key presses count: Enter/Space typed in a field or pressed on a button inside the
            // card bubble up here, and handling them would swallow the space in the field and click the card behind it.
            onKeyDown={isClickable ? (e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onClick?.(); } } : undefined}
        >
            <CardRibbonRow label={ribbonLabel} icon={ribbonIcon} variant={ribbonVariant} className={ribbonClassName} title={ribbonTitle} />
            {header && (
                <div className={joinClasses('border-b border-border', classFor('Card', 'padding', padding, hasRibbon ? PADDING_UNDER_RIBBON : PADDING_CLASSES, 'md'), (fill || capped) && 'shrink-0')}>
                    {header}
                </div>
            )}
            {/* A padded body puts a space between its children: fields or paragraphs listed straight in a Card used to touch each other. `padding: none` stays edge to edge. A padded body resets `--scroll-radius`: a scroller inside the padding is not at the card's corner, so it must not keep the card's radius as inset. */}
            <div className={joinClasses(classFor('Card', 'padding', padding, hasRibbon && !header ? PADDING_UNDER_RIBBON : PADDING_CLASSES, 'md'), padding !== 'none' && 'space-y-4 [--scroll-radius:0px]', bleedClasses, fill && 'flex min-h-0 flex-1 flex-col', capped && 'min-h-0 flex-1 overflow-y-auto')}>{children}</div>
            {footer && (
                <div className={joinClasses('border-t border-border', classFor('Card', 'padding', padding, PADDING_CLASSES, 'md'), (fill || capped) && 'shrink-0')}>
                    {footer}
                </div>
            )}
        </div>
    );
}
