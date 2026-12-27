import { CircleCheck, Info, TriangleAlert } from 'lucide-react';

import type { AlertTone } from './AlertCard.js';

// A full class per tone: Tailwind reads source text.
// @formatter:off
const TONE_ICON_CLASS: Record<AlertTone, string> = {
	info:    'text-info-text',
	success: 'text-success-text',
	warning: 'text-warning-text',
	danger:  'text-danger-text',
};
const TONE_ICON: Record<AlertTone, typeof Info> = {
	info:    Info,
	success: CircleCheck,
	warning: TriangleAlert,
	danger:  TriangleAlert,
};
// The severity is also said in words: the colour and the icon alone are not read.
const TONE_WORD: Record<AlertTone, string> = {
	info:    'Info',
	success: 'Success',
	warning: 'Warning',
	danger:  'Error',
};
// @formatter:on

const ICON_CLASS = 'mt-0.5 h-4 w-4 shrink-0';

/** The top line of an AlertCard: the icon of the tone, a word for screen readers and the bold title. */
export function AlertCardHeader({ tone, severityLabel, title, meta }: { tone: AlertTone; severityLabel?: string; title: string; meta?: string }) {
	const Icon = TONE_ICON[tone];
	return (
		<div className="flex min-w-0 flex-1 items-start gap-2">
			<Icon aria-hidden="true" className={`${ICON_CLASS} ${TONE_ICON_CLASS[tone]}`} />
			<p className="m-0 min-w-0 flex-1 break-words font-semibold">
				<span className="sr-only">{severityLabel ?? TONE_WORD[tone]}: </span>
				{title}
			</p>
			{meta !== undefined && <span className="shrink-0 whitespace-nowrap text-xs text-muted">{meta}</span>}
		</div>
	);
}
