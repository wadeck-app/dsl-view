import { X } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';

import { ButtonAction } from '@dsl-ui/components/controls/buttons/ButtonAction.js';
import { CopyButton } from '@dsl-ui/components/controls/buttons/CopyButton.js';
import { IconButton } from '@dsl-ui/components/controls/buttons/IconButton.js';
import { bannerIconOf } from './Banner.js';
import type { BannerVariant } from './Banner.js';
import { CodeBlock } from '../text/CodeBlock.js';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

export interface NoticeRowAction {
	/** Visible text of the button. */
	label: string;
	/** Called on a click. Code-only, like every callback of the library: a YAML page cannot write it. */
	onRun: () => void;
}

export interface NoticeRowProps {
	/** Severity, with the names of `Banner.variant`: `danger` (read as "Error"), `warning`, `info`. Draws the icon and a 2px left edge in the tone colour. Default `info`. */
	variant?: BannerVariant;
	/** One bold line that names the notice. It is also the end of the dismiss button's name ("Dismiss <summary>"), so keep it specific. */
	summary: string;
	/** The full explanation. Selectable, line breaks kept, long words and paths wrap; it is never cut or collapsed. */
	details: string;
	/** A command that fixes it, shown whole in a monospace box with a button that copies it. Clicking only copies; nothing is ever run. */
	command?: string;
	/** Text of the copy button. Default "Copy fix". */
	copyLabel?: string;
	/** Text of the copy button once copied. A refusal of the clipboard is shown next to the button with its reason. Default "Copied". */
	copiedLabel?: string;
	/** Start of the message shown next to the copy button when the clipboard refuses ("<failureLabel>: <reason>"). Default "Copy failed". */
	failureLabel?: string;
	/** One more secondary button after the copy button (open a setting, retry). Unset: none. */
	action?: NoticeRowAction;
	/** Called by the X button. Unset: the row cannot be dismissed and draws no X. Code-only. */
	onDismiss?: () => void;
	/** Start of the accessible name of the X button ("<dismissLabel> <summary>"). Default "Dismiss". */
	dismissLabel?: string;
}

export interface NoticeListProps {
	/**
	 * The rows. Only `NoticeRow` goes here.
	 * @slot tag:notice-row
	 */
	children?: ReactNode;
	/** The list's accessible name, required: the list has no visible label of its own. Named `ariaLabel` because the entries generator skips `aria-*` props. */
	ariaLabel: string;
}

// The edge and the icon colour are both the tone: a full class per variant, Tailwind reads source text.
// @formatter:off
const EDGE_CLASS: Record<BannerVariant, string> = {
	danger:  'border-l-danger',
	warning: 'border-l-warning',
	info:    'border-l-info-text',
};
const ICON_CLASS: Record<BannerVariant, string> = {
	danger:  'text-danger-text',
	warning: 'text-warning-text',
	info:    'text-info-text',
};
const SEVERITY_WORD: Record<BannerVariant, string> = {
	danger:  'Error',
	warning: 'Warning',
	info:    'Info',
};
// @formatter:on
const ROW_CLASS = 'flex items-start gap-3 border-l-2 px-3 py-2 text-sm text-content';

/**
 * One notice of a list (a popup of problems): the severity as an icon, a left edge and a word for screen readers, a one-line bold summary,
 * the full details (selectable, wrapping, never cut), optionally a command with a "Copy fix" button, one more button and a dismiss X.
 * Built on Banner's tones, CodeBlock, CopyButton, ButtonAction and IconButton. For one message with an action outside a list, use `Banner`.
 *
 * Accessibility: the row is a list item holding a group named "<Severity>: <summary>" (Error, Warning, Info), so the severity is read even
 * though the colour and the icon are not. No row is a live region, an error included: a list of many notices would announce itself row by
 * row. A notice that must interrupt belongs in a `Banner`. Only the copy failure is announced (an alert next to the button).
 * Only a NoticeList accepts it as a child.
 *
 * @registryCategory disposition
 * @registryTags notice-row notice row severity
 */
export function NoticeRow({ variant = 'info', summary, details, command, copyLabel = 'Copy fix', copiedLabel = 'Copied', failureLabel, action, onDismiss, dismissLabel = 'Dismiss' }: NoticeRowProps) {
	const headId = useId();
	if (typeof summary !== 'string' || summary.trim() === '') {
		reportAuthoringMistake('[NoticeRow] has no summary: the row has no one-line name and its dismiss button is unnamed. Set `summary`.');
	}
	const edge = classFor('NoticeRow', 'variant', variant, EDGE_CLASS, 'info');
	// An unknown variant is drawn as info (classFor said so): the icon, the colour and the word follow.
	const tone: BannerVariant = Object.prototype.hasOwnProperty.call(EDGE_CLASS, variant) ? variant : 'info';
	const Icon = bannerIconOf(tone);
	let runnable: NoticeRowAction | undefined;
	if (action !== undefined) {
		if (typeof action.label !== 'string' || action.label.trim() === '' || typeof action.onRun !== 'function') {
			reportAuthoringMistake('[NoticeRow] action needs a label and an onRun callback ({ label, onRun }); the button is not drawn.');
		} else {
			runnable = action;
		}
	}
	const hasCommand = typeof command === 'string' && command !== '';
	return (
		<div role="listitem" data-variant={tone} className={`${ROW_CLASS} ${edge}`}>
			<Icon aria-hidden="true" className={`mt-0.5 h-4 w-4 shrink-0 ${ICON_CLASS[tone]}`} />
			<div role="group" aria-labelledby={headId} className="flex min-w-0 flex-1 flex-col gap-1">
				<p id={headId} className="m-0 break-words">
					<span className="sr-only">{SEVERITY_WORD[tone]}: </span>
					<span className="font-semibold">{summary}</span>
				</p>
				<p className="m-0 select-text whitespace-pre-wrap break-words text-muted">{details}</p>
				{hasCommand && <CodeBlock text={command} wrap copyable={false} ariaLabel="Command" />}
				{(hasCommand || runnable !== undefined) && (
					<div className="flex flex-wrap items-center gap-2">
						{hasCommand && <CopyButton text={command} label={copyLabel} copiedLabel={copiedLabel} failureLabel={failureLabel} />}
						{runnable !== undefined && <ButtonAction label={runnable.label} variant="secondary" size="sm" onClick={() => runnable.onRun()} />}
					</div>
				)}
			</div>
			{onDismiss !== undefined && (
				<IconButton icon={<X aria-hidden="true" className="h-4 w-4" />} aria-label={`${dismissLabel} ${summary}`} size="icon-sm" onClick={() => onDismiss()} />
			)}
		</div>
	);
}

/**
 * A list of NoticeRow with a thin divider between the rows and no card, border or fill of its own, so it sits in a popup or a panel that
 * already has its surface. It is a real list (`role="list"`): a screen reader announces the number of notices.
 *
 * @registryCategory disposition
 * @registryTags notice-list notices list
 */
export function NoticeList({ children, ariaLabel }: NoticeListProps) {
	if (typeof ariaLabel !== 'string' || ariaLabel.trim() === '') {
		reportAuthoringMistake('[NoticeList] has no ariaLabel: the list has no visible label, so a screen reader announces an unnamed list. Set `ariaLabel`.');
	}
	return (
		<div role="list" aria-label={ariaLabel} className="flex w-full flex-col divide-y divide-border">
			{children}
		</div>
	);
}
