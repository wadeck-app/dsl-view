import React from 'react';

import { fillClasses, joinClasses } from '@dsl-ui/utils/fillClasses.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { isNestedInteractive } from '@dsl-ui/utils/nestedInteractive.js';
import { stickyShellBarClasses } from '@dsl-ui/utils/stickyShellBar.js';
import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';

import type { IconComponent, IconName } from '../display/iconByName.js';
import { CardRibbonRow } from './_CardRibbon.js';

export interface CardProps {
    /** @slot tag:atomic, tag:composite, tag:disposition */
    children: React.ReactNode;
    className?: string;
    padding?: 'none' | 'sm' | 'md' | 'lg';
    shadow?: boolean;
    border?: boolean;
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
}

const PADDING_CLASSES: Record<NonNullable<CardProps['padding']>, string> = {
    none: '',
    sm: 'p-3',
    md: 'p-4',
    lg: 'p-6',
};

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
}: CardProps) {
    // Only the boolean true switches it on: a YAML string like "yes" must not half-apply the layout.
    const fill = fillProp === true;
    const isClickable = onClick !== undefined;
    // The ribbon row is drawn only for a non-empty text (see CardRibbonRow); only then does it stand in for the top padding.
    const hasRibbon = typeof ribbonLabel === 'string' && ribbonLabel !== '';
    // aria-label on a div with no role is not announced (the generic role cannot be named): say so rather than silently dropping it.
    if (!isClickable && ariaLabel !== undefined && ariaLabel !== '') {
        reportAuthoringMistake(`[Card] ariaLabel "${ariaLabel}" is ignored: only a clickable Card has a role to name. Add onClick, or remove ariaLabel.`);
    }

    const base = [
        'rounded-lg bg-surface overflow-hidden',
        border ? 'border border-border' : '',
        shadow ? 'shadow-sm' : '',
        isClickable ? 'cursor-pointer hover:shadow-md transition-shadow' : '',
        fill ? `flex flex-col ${fillClasses(fill)}` : '',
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
                <div className={joinClasses('border-b border-border', classFor('Card', 'padding', padding, hasRibbon ? PADDING_UNDER_RIBBON : PADDING_CLASSES, 'md'), fill && 'shrink-0')}>
                    {header}
                </div>
            )}
            {/* A padded body puts a space between its children: fields or paragraphs listed straight in a Card used to touch each other. `padding: none` stays edge to edge. */}
            <div className={joinClasses(classFor('Card', 'padding', padding, hasRibbon && !header ? PADDING_UNDER_RIBBON : PADDING_CLASSES, 'md'), padding !== 'none' && 'space-y-4', fill && 'flex min-h-0 flex-1 flex-col')}>{children}</div>
            {footer && (
                <div className={joinClasses('border-t border-border', classFor('Card', 'padding', padding, PADDING_CLASSES, 'md'), fill && 'shrink-0')}>
                    {footer}
                </div>
            )}
        </div>
    );
}
