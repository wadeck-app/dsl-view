import { dataAttributes } from '@dsl-ui/utils/dataAttributes.js';
import { Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';
import { classFor, warnUnknownChoice } from '@dsl-ui/utils/warnUnknownChoice.js';

/** Same names as `Badge.variant` and `Notice.variant`, limited to the ones a banner needs. */
export type BannerVariant = 'danger' | 'warning' | 'info';

// @formatter:off
const VARIANT_CLASS: Record<BannerVariant, string> = {
	danger:  'border-danger bg-danger-bg text-hue-red',
	warning: 'border-warning bg-warning-bg text-warning-text',
	info:    'border-border bg-info-bg text-info-text',
};
// @formatter:on
/** The icon of a tone, shared by the components that speak in Banner's tones (NoticeRow). */
export function bannerIconOf(variant: BannerVariant) {
	return variant === 'info' ? Info : TriangleAlert;
}

const BANNER_CLASS = 'flex flex-wrap items-start gap-x-2 gap-y-1 rounded border px-3 py-2 text-sm';
// Floating: out of the flow, over the top edge of the nearest positioned ancestor, above its siblings, with smaller padding than the in-flow banner. Full class names: Tailwind reads source text.
const OVERLAY_BANNER_CLASS = 'absolute inset-x-0 top-0 z-10 flex flex-wrap items-start gap-x-2 gap-y-1 rounded border px-2 py-1 text-sm';
const ICON_CLASS = 'mt-0.5 h-4 w-4 shrink-0';
const BODY_CLASS = 'min-w-[10rem] flex-1 break-words';

const ANNOUNCE_CHOICES = { alert: true, status: true } as const;

export interface BannerProps {
	/** Same names as `Badge.variant`. Default `info`. */
	variant?: BannerVariant;
	/** The accessible name of the banner, when the message alone does not say what it is about (several banners on a page). */
	ariaLabel?: string;
	/** How it is announced: `alert` (at once) or `status` (politely). Unset: `alert` for danger, `status` for the others. A warning that must interrupt takes `alert` and keeps its colours. */
	announce?: keyof typeof ANNOUNCE_CHOICES;
	/**
	 * The message: text, or text with emphasis and links.
	 * @slot tag:atomic, tag:composite
	 */
	children: ReactNode;
	/**
	 * The action that can fix it ("Retry"), shown after the message.
	 * @slot tag:button
	 */
	action?: ReactNode;
	/** Data attributes written on the banner (`{ source: 'terminal' }` gives `data-source="terminal"`), for a host that finds it again. Same as `data` on `Badge`. */
	data?: Record<string, string | number | boolean>;
	/**
	 * The banner floats over the top edge of its nearest positioned ancestor (absolute, full width, above the siblings, smaller padding) and takes
	 * no room in the flow. The PARENT MUST BE POSITIONED (`relative`, or any non-static position): otherwise the banner is placed against a farther
	 * ancestor or the page. Only `true` switches it on. @default false
	 */
	overlay?: boolean;
}

/**
 * A message the user must see, with an icon, rich content and an optional action at the end. A danger banner is announced at once (role alert), the
 * others politely (role status). The message keeps at least 10rem and breaks long words, so the action wraps under it on a narrow container instead of
 * squeezing it. For a plain sentence with no action, `Notice` is lighter.
 *
 * @registryCategory composite
 * @registryTags banner message feedback alert action
 */
export function Banner({ variant = 'info', ariaLabel, announce, children, action, data, overlay = false }: BannerProps) {
	warnUnknownChoice('Banner', 'announce', announce, ANNOUNCE_CHOICES);
	if (overlay !== undefined && typeof overlay !== 'boolean') {
		reportAuthoringMistake(`[Banner] overlay must be true or false; got ${JSON.stringify(overlay)}, ignored.`);
	}
	const Icon = bannerIconOf(variant);
	return (
		<div role={announce !== undefined && Object.prototype.hasOwnProperty.call(ANNOUNCE_CHOICES, announce) ? announce : variant === 'danger' ? 'alert' : 'status'} aria-label={ariaLabel} data-variant={Object.prototype.hasOwnProperty.call(VARIANT_CLASS, variant) ? variant : 'info'} className={`${overlay === true ? OVERLAY_BANNER_CLASS : BANNER_CLASS} ${classFor('Banner', 'variant', variant, VARIANT_CLASS, 'info')}`} {...dataAttributes(data)}>
			<Icon aria-hidden="true" className={ICON_CLASS} />
			<div className={BODY_CLASS}>{children}</div>
			{action}
		</div>
	);
}
