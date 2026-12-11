import { Info, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';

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
const ICON_CLASS = 'mt-0.5 h-4 w-4 shrink-0';
const BODY_CLASS = 'min-w-[10rem] flex-1 break-words';

export interface BannerProps {
	/** Same names as `Badge.variant`. Default `info`. */
	variant?: BannerVariant;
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
}

/**
 * A message the user must see, with an icon, rich content and an optional action at the end. A danger banner is announced at once (role alert), the
 * others politely (role status). The message keeps at least 10rem and breaks long words, so the action wraps under it on a narrow container instead of
 * squeezing it. For a plain sentence with no action, `Notice` is lighter.
 *
 * @registryCategory composite
 * @registryTags banner message feedback alert action
 */
export function Banner({ variant = 'info', children, action }: BannerProps) {
	const Icon = bannerIconOf(variant);
	return (
		<div role={variant === 'danger' ? 'alert' : 'status'} data-variant={Object.prototype.hasOwnProperty.call(VARIANT_CLASS, variant) ? variant : 'info'} className={`${BANNER_CLASS} ${classFor('Banner', 'variant', variant, VARIANT_CLASS, 'info')}`}>
			<Icon aria-hidden="true" className={ICON_CLASS} />
			<div className={BODY_CLASS}>{children}</div>
			{action}
		</div>
	);
}
