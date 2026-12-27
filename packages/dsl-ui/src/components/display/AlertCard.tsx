import type { ReactNode } from 'react';

import { AlertCardClose } from './_AlertCardClose.js';
import { AlertCardHeader } from './_AlertCardHeader.js';
import { Progress } from './Progress.js';
import type { ProgressVariant } from './Progress.js';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

/** Severity of a notice: the names of `Banner.variant` plus `success`. */
export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

export interface AlertCardProps {
	/** Severity: `info`, `success`, `warning`, `danger`. Draws the icon, the left edge and the word read for screen readers. Default `info`. */
	tone?: AlertTone;
	/** One bold line that names the notice. It is also the end of the close button's name ("<closeLabel> <title>"), so keep it specific. */
	title: string;
	/** Short muted text at the end of the header (a time, a count), never wrapped. Unset: none. */
	meta?: string;
	/** Called by the close button. Code-only, like every callback of the library. Unset: no close button is drawn (the notice is then closed by a labelled action you give as a child, such as "Acknowledge"). */
	onClose?: () => void;
	/** Start of the accessible name of the close button. Default "Close". */
	closeLabel?: string;
	/** The word read before the title for screen readers, in the page language ("Erreur"). Default: Info, Success, Warning or Error by tone. */
	severityLabel?: string;
	/** Fraction done, 0 to 1. Unset: no bar (0.5 is half done). A value outside 0..1 or not a number is reported and no bar is drawn. */
	progress?: number;
	/** Text above the bar, also its accessible name. Default "Progress". */
	progressLabel?: string;
	/**
	 * The message and the actions, in the order they are given. A row that spreads a badge, a link and a button is a layout, so layouts are accepted.
	 * @slot tag:atomic, tag:composite, tag:disposition, tag:button
	 */
	children?: ReactNode;
}

// The edge and the bar are the tone: a full class per tone, Tailwind reads source text.
// @formatter:off
const EDGE_CLASS: Record<AlertTone, string> = {
	info:    'border-l-info-text',
	success: 'border-l-success',
	warning: 'border-l-warning',
	danger:  'border-l-danger',
};
const BAR_VARIANT: Record<AlertTone, ProgressVariant> = {
	info:    'default',
	success: 'success',
	warning: 'warning',
	danger:  'danger',
};
// @formatter:on
const CARD_CLASS = 'flex w-full flex-col gap-2 rounded border border-l-4 border-border bg-surface px-3 py-2 text-sm text-content shadow-md';

/**
 * One notice, drawn as a card: a header (icon of the tone and bold title), a close button, an optional progress bar, then the message and the
 * actions you give as children. It has no placement and no live-region role: the SHELL that stacks the notices owns the corner, the order and how
 * each one is announced (`role="alert"` or `status`), so put the card inside the element that carries it. For one message in a page, use `Banner`.
 *
 * @registryCategory disposition
 * @registryTags alert card notice notification progress close
 */
export function AlertCard({ tone = 'info', title, meta, onClose, closeLabel = 'Close', severityLabel, progress, progressLabel = 'Progress', children }: AlertCardProps) {
	if (typeof title !== 'string' || title.trim() === '') {
		reportAuthoringMistake('[AlertCard] has no title: the card has no name and its close button is unnamed. Set `title`.');
	}
	if (onClose !== undefined && typeof onClose !== 'function') {
		reportAuthoringMistake(`[AlertCard] onClose must be a function; got ${typeof onClose}, the close button is not drawn.`);
	}
	if (meta !== undefined && typeof meta !== 'string') {
		reportAuthoringMistake(`[AlertCard] meta must be a text; got ${typeof meta}, it is not drawn.`);
	}
	if (severityLabel !== undefined && severityLabel !== null && typeof severityLabel !== 'string') {
		reportAuthoringMistake(`[AlertCard] severityLabel must be a text; got ${typeof severityLabel}, the default word is read.`);
	}
	// An unknown tone is drawn as info (classFor says so): the icon, the word and the bar follow.
	const edge = classFor('AlertCard', 'tone', tone, EDGE_CLASS, 'info');
	const usedTone: AlertTone = Object.prototype.hasOwnProperty.call(EDGE_CLASS, tone) ? tone : 'info';
	let fraction: number | undefined;
	if (progress !== undefined) {
		if (typeof progress !== 'number' || !Number.isFinite(progress) || progress < 0 || progress > 1) {
			reportAuthoringMistake(`[AlertCard] progress must be a number from 0 to 1; got ${JSON.stringify(progress)}, no bar is drawn.`);
		} else {
			fraction = progress;
		}
	}
	return (
		<div data-tone={usedTone} className={`${CARD_CLASS} ${edge}`}>
			<div className="flex items-start gap-2">
				<AlertCardHeader tone={usedTone} severityLabel={typeof severityLabel === 'string' && severityLabel !== '' ? severityLabel : undefined} title={title} meta={typeof meta === 'string' ? meta : undefined} />
				{typeof onClose === 'function' && <AlertCardClose closeLabel={closeLabel} title={title} onClose={onClose} />}
			</div>
			{fraction !== undefined && <Progress value={fraction} max={1} size="sm" variant={BAR_VARIANT[usedTone]} label={progressLabel} showValue />}
			{children}
		</div>
	);
}
