import { useEffect, useRef, useState } from 'react';

import { reportOnce } from '@dsl-ui/components/dev/reportOnce.js';
import { iconByName } from '@dsl-ui/components/display/icons/iconByName.js';
import { ButtonAction } from './ButtonAction.js';
import { IconButton } from './IconButton.js';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

const DEFAULT_RESET_AFTER_MS = 2000;
const NO_CLIPBOARD_REASON =
	'the clipboard is only available on https or localhost pages; select the text and copy it by hand';

type CopyState = { kind: 'idle' } | { kind: 'copied' } | { kind: 'failed'; reason: string };

export interface CopyButtonProps {
	/** The text put on the clipboard. Empty: the button is disabled and says so once in the console. */
	text: string;
	/** Visible text of the button. @default 'Copy' */
	label?: string;
	/** Visible text once the copy succeeded. @default 'Copied' */
	copiedLabel?: string;
	/** Back to `label` after this many ms; 0 keeps `copiedLabel` until the text changes. A negative or non-finite value is reported and the default is used. @default 2000 */
	resetAfterMs?: number;
	/** Start of the message shown next to the button when the copy fails ("Copy failed: <reason>"). @default 'Copy failed' */
	failureLabel?: string;
	/** Draw only an icon (a copy icon, then a check once copied), for a tight row such as a code block header or a table cell. `label` and `copiedLabel` stay the accessible name and the tooltip. A failure turns the icon to a danger warning with the reason in the tooltip, and the alert stays for screen readers only (no visible width). */
	iconOnly?: boolean;
	/** Scale of the button, to match the controls around it. @default 'sm' */
	size?: 'xs' | 'sm' | 'md';
}

const ICON_SIZE = { xs: 'icon-xs', sm: 'icon-sm', md: 'icon' } as const;

function describeFailure(error: unknown): string {
	// violations-suppress: ts/no-err-message-direct dsl-ui cannot import the renderer internal getErrorMessage
	return error instanceof Error ? error.message : String(error);
}

/**
 * Copies `text` to the clipboard. The copied state goes back to the label by itself; a refusal (no permission, no
 * secure context, no clipboard API) is shown next to the button, in an alert, with the reason.
 *
 * @registryCategory atomic
 * @registryTags button copy clipboard
 */
export function CopyButton({
	text,
	label = 'Copy',
	copiedLabel = 'Copied',
	resetAfterMs = DEFAULT_RESET_AFTER_MS,
	failureLabel = 'Copy failed',
	iconOnly = false,
	size = 'sm',
}: CopyButtonProps) {
	const [state, setState] = useState<CopyState>({ kind: 'idle' });
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const mounted = useRef(true);
	const empty = text === '';
	const resetUsable = Number.isFinite(resetAfterMs) && resetAfterMs >= 0;
	const resetDelay = resetUsable ? resetAfterMs : DEFAULT_RESET_AFTER_MS;
	if (empty) {
		reportAuthoringMistake(`[CopyButton] "${label}": text is empty, the button is disabled.`);
	}
	if (!resetUsable) {
		reportAuthoringMistake(
			`[CopyButton] "${label}": resetAfterMs must be 0 or a positive number (got ${resetAfterMs}); using ${DEFAULT_RESET_AFTER_MS}.`
		);
	}
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			clearTimeout(timer.current);
		};
	}, []);
	// "Copied" says nothing about a text that changed since.
	useEffect(() => {
		clearTimeout(timer.current);
		setState(previous => (previous.kind === 'idle' ? previous : { kind: 'idle' }));
	}, [text]);
	const settle = (next: CopyState) => {
		// The clipboard answers later: the button may be gone by then.
		if (!mounted.current) {
			return;
		}
		setState(next);
		clearTimeout(timer.current);
		if (next.kind === 'copied' && resetDelay > 0) {
			timer.current = setTimeout(() => setState({ kind: 'idle' }), resetDelay);
		}
	};
	const copy = async () => {
		try {
			if (navigator.clipboard === undefined) {
				throw new Error(NO_CLIPBOARD_REASON);
			}
			await navigator.clipboard.writeText(text);
			settle({ kind: 'copied' });
		} catch (error) {
			const reason = describeFailure(error);
			// A run-time environment problem (permission, insecure page), not an authoring mistake: always logged, once per message.
			reportOnce(`[CopyButton] "${label}": could not copy: ${reason}.`, console.error);
			settle({ kind: 'failed', reason });
		}
	};
	const copied = state.kind === 'copied';
	const failed = state.kind === 'failed';
	const failureText = state.kind === 'failed' ? `${failureLabel}: ${state.reason}` : undefined;
	return (
		<span className="inline-flex items-center gap-2">
			{iconOnly ? (
				<IconButton
					icon={iconByName(failed ? 'triangle-alert' : copied ? 'check' : 'copy', 'CopyButton')}
					aria-label={copied ? copiedLabel : label}
					// A tight row has no room for the failure text: the icon turns to the danger look and the reason is the tooltip (and the hidden alert below).
					tooltip={failureText}
					variant={failed ? 'danger-outline' : 'secondary'}
					size={ICON_SIZE[size]}
					disabled={empty}
					disabledReason={empty ? 'Nothing to copy' : undefined}
					onClick={() => void copy()}
				/>
			) : (
				<ButtonAction
					label={copied ? copiedLabel : label}
					variant="secondary"
					size={size}
					disabled={empty}
					disabledReason={empty ? 'Nothing to copy' : undefined}
					onClick={() => void copy()}
				/>
			)}
			{failed && (
				<span role="alert" className={iconOnly ? 'sr-only' : 'text-xs text-danger-text'}>
					{failureText}
				</span>
			)}
		</span>
	);
}
