import React from 'react';

import { fillClasses } from '@dsl-ui/utils/colors/fillClasses.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { dataAttributesOf } from '@dsl-ui/utils/stack/stackSemantics.js';
import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

export interface ScrollAreaProps {
	children: React.ReactNode;
	/**
	 * Which palette the browser paints the scrollbar and any native form chrome with.
	 *
	 * 'auto' (default) inherits the app theme, which is right for a panel drawn from the theme's
	 * own surface tokens.
	 *
	 * 'dark' / 'light' force it, for a panel whose background does NOT follow the theme - a log
	 * tail, a console, a code viewer, a photo backdrop. The scrollbar has to match the surface it
	 * is drawn on, not the theme the rest of the page is using: a light-theme app with a near-black
	 * log pane gets a white scrollbar down the middle of it otherwise.
	 */
	scheme?: 'auto' | 'dark' | 'light';
	/** Scroll axis. Locking the cross axis stops a stray wide child scrolling the whole pane. */
	axis?: 'vertical' | 'horizontal' | 'both';
	/**
	 * Takes the height its parent gives it (a dashboard tile) and scrolls its content inside it, instead of growing with
	 * the content. The parent needs a definite height.
	 * @default false
	 */
	fill?: boolean;
	/** The accessible name of the pane. With `focusable` it is a named region; alone it is a named group. */
	ariaLabel?: string;
	/** Makes the pane a keyboard tab stop (arrow keys then scroll it) and a region: needs `ariaLabel`, reported without. @default false */
	focusable?: boolean;
	/**
	 * Caps the height of the pane and scrolls the content beyond it (a log tail, a stderr excerpt): `sm` 10rem, `md` 16rem, `lg` 24rem. Unset: the pane grows with its content.
	 * Not with `fill` (the parent then gives the height): both together are reported and `fill` wins.
	 */
	maxHeight?: 'sm' | 'md' | 'lg';
	/** Inner space of the pane: `sm` 8px, `md` 12px, `lg` 16px. Unset: no padding. */
	padding?: 'sm' | 'md' | 'lg';
	/** Data attributes (`data-testid`...) are passed to the pane. */
	[dataAttribute: `data-${string}`]: string | undefined;
	className?: string;
}

// @formatter:off
const SCHEME_CLS: Record<NonNullable<ScrollAreaProps['scheme']>, string> = {
	// Nothing to set: `color-scheme` is declared on the theme root and inherits.
	auto:  '',
	dark:  '[color-scheme:dark]',
	light: '[color-scheme:light]',
};

const AXIS_CLS: Record<NonNullable<ScrollAreaProps['axis']>, string> = {
	vertical:   'overflow-y-auto overflow-x-hidden',
	horizontal: 'overflow-x-auto overflow-y-hidden',
	both:       'overflow-auto',
};
// --scroll-pad: the padding as a length, read by a Card that lets a lone ScrollArea take the place of its own padding (Card CARD_SCROLLER_BLEED). 0 when unpadded, so a nested pane never inherits its parent's.
const PADDING_CLS = { sm: 'p-2 [--scroll-pad:0.5rem]', md: 'p-3 [--scroll-pad:0.75rem]', lg: 'p-4 [--scroll-pad:1rem]' } as const;
// Full class names: Tailwind reads source text.
const MAX_HEIGHT_CLS = { sm: 'max-h-40', md: 'max-h-64', lg: 'max-h-96' } as const;
// @formatter:on

/**
 * A scrolling region whose scrollbar matches its own surface.
 *
 * `min-h-0` is load-bearing and the reason this is a component rather than two utility classes: a
 * flex child defaults to `min-height: auto`, so it refuses to shrink below its content, never
 * overflows, and never scrolls. Every consumer that hand-rolled `overflow-auto` had to rediscover
 * that, and one shipped a pane that silently could not scroll at all.
 *
 * @registryCategory disposition
 * @registryTags scroll overflow pane scrollbar
 */
export function ScrollArea({
	children,
	scheme = 'auto',
	axis = 'vertical',
	fill = false,
	ariaLabel,
	focusable = false,
	maxHeight,
	padding,
	className = '',
	...rest
}: ScrollAreaProps): React.ReactElement {
	warnUnknownChoice('ScrollArea', 'padding', padding, PADDING_CLS);
	warnUnknownChoice('ScrollArea', 'maxHeight', maxHeight, MAX_HEIGHT_CLS);
	if (maxHeight !== undefined && fill) {
		reportAuthoringMistake('[ScrollArea] maxHeight and fill together: the parent gives the height, maxHeight is ignored. Drop one of them.');
	}
	const named = typeof ariaLabel === 'string' && ariaLabel !== '';
	if (focusable && !named) {
		reportAuthoringMistake('[ScrollArea] focusable needs an ariaLabel: a keyboard stop with no name is announced as nothing. Add ariaLabel.');
	}
	const role = focusable && named ? 'region' : named ? 'group' : undefined;
	return (
		<div
			role={role}
			aria-label={named ? ariaLabel : undefined}
			tabIndex={focusable ? 0 : undefined}
			className={`min-h-0 ${AXIS_CLS[axis]} ${SCHEME_CLS[scheme]} ${fillClasses(fill)} ${maxHeight === undefined || fill ? '' : (MAX_HEIGHT_CLS[maxHeight] ?? '')} ${padding === undefined ? '[--scroll-pad:0px]' : (PADDING_CLS[padding] ?? '[--scroll-pad:0px]')} ${className}`.trim().replace(/\s+/g, ' ')}
			data-scroll-area=""
			{...dataAttributesOf(rest)}
		>
			{children}
		</div>
	);
}
