import React, { useEffect, useId, useRef, useState } from 'react';

import { reportAuthoringError, reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { isModalInitialFocus } from '@dsl-ui/utils/dom/focusTrap.js';
import { useTagSuggestions } from './tagSuggestions/useTagSuggestions.js';
import { ListChevron } from './_listParts.js';

const PILL_CLASS =
	'inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-medium flex-shrink-0';

const CONTAINER_CLASS =
	'mt-1 min-h-[38px] w-full rounded border bg-surface text-content px-3 py-2 text-sm flex flex-wrap gap-1 items-center cursor-text focus-within:ring-1 focus-within:ring-primary';

const INPUT_CLASS =
	'flex-1 min-w-[80px] bg-transparent outline-none text-sm placeholder:text-muted disabled:cursor-not-allowed';

export interface FieldTagsProps {
	name?: string;
	label: string;
	description?: string;
	/** Small muted text under the field (a format, a hint). It describes the control (aria-describedby). `description` sits above the field. */
	helpText?: string;
	required?: boolean;
	error?: string;
	disabled?: boolean;
	value: string[];
	onChange: (tags: string[]) => void;
	placeholder?: string;
	maxTags?: number;
	/** @default false */
	allowDuplicates?: boolean;
	/**
	 * The tags already used elsewhere, one entry per use (a tag used three times appears three times: the repeats order equal matches and feed
	 * `countLabel`). With it the field is a combobox: a fuzzy list (exact, prefix, word prefix, letters in order, one or two typos) with the matched
	 * letters in bold, and a last row that creates the typed text (or adds the known tag). Nothing is chosen until an arrow key is pressed, so Enter
	 * still keeps exactly what was typed. Leaving the field keeps the typed text as a tag.
	 */
	suggestions?: string[];
	/** At most this many suggestion rows (the last row comes on top of them). @default 8 */
	maxSuggestions?: number;
	/** The usage count of a suggestion as text, such as `n => \`${n} uses\``. Without it no count is shown. Code only. */
	countLabel?: (count: number) => string;
	/** The name of the suggestion list. @default 'Tag suggestions' */
	listLabel?: string;
	/** Text of the last row when the typed text is a new tag. Code only. @default text => `Create “${text}”` */
	createLabel?: (text: string) => string;
	/** Text of the last row when the typed text is a known tag. Code only. @default text => `Add “${text}”` */
	addLabel?: (text: string) => string;
	/** What a screen reader hears when the list changes: the number of suggestions. Code only. @default n => `${n} suggestions` */
	matchCountLabel?: (count: number) => string;
	/**
	 * The page action run when a tag is ADDED, with `actionParams` and `{ tag }`, instead of calling `onChange`: the page owns the list (`value`), the field
	 * changes only when the page changes it. The field is busy while the action runs; a rejected action is shown on the field. Without it an add goes through `onChange`.
	 */
	addAction?: string;
	/** Same for a tag that is REMOVED (the `×` of a chip and Backspace in an empty field), run with `actionParams` and `{ tag }`. */
	removeAction?: string;
	/** Params added to the call of `addAction` and `removeAction` (the `task` the labels belong to). The tag is added by the field under `tag`. */
	actionParams?: Record<string, unknown>;
	/**
	 * Runs an action of the page's `$actions`. Defaults to the page's `ctx.onAction`, so a page needs no wiring.
	 * @ctxDefault
	 */
	onAction?: (action: string, params: Record<string, unknown>) => Promise<void> | void;
	/**
	 * Actions currently running, by action name. Defaults to the page's `$ctx.$actionPending`: while one of this field's actions runs the field is busy.
	 * @ctxDefault $actionPending
	 */
	actionPending?: Record<string, boolean>;
}

// Inside a dialog or drawer the list sits in the scrolling body, so it never covers the footer: the body scrolls instead.
const LIST_CLASS = 'absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-auto rounded border border-border bg-surface py-1 shadow-lg';
const ROW_CLASS = 'flex cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-sm text-content';

const defaultCreateLabel = (text: string): string => `Create “${text}”`;
const defaultAddLabel = (text: string): string => `Add “${text}”`;
const defaultMatchCount = (count: number): string => (count === 1 ? '1 suggestion' : `${count} suggestions`);

/** `text` with the matched characters in bold. */
function highlighted(text: string, matched: readonly number[]): React.ReactElement {
	const hit = new Set(matched);
	return (
		<span>
			{Array.from(text).map((ch, i) => (hit.has(i) ? <strong key={i} className="font-semibold text-primary">{ch}</strong> : <React.Fragment key={i}>{ch}</React.Fragment>))}
		</span>
	);
}

/**
 * @registryCategory atomic
 * @registryTags field tags input
 * @registryBind formData onChange
 */
export function FieldTags({
	name,
	label,
	description,
	helpText,
	required,
	error,
	disabled,
	value,
	onChange,
	placeholder = 'Add tag...',
	maxTags,
	allowDuplicates = false,
	suggestions,
	maxSuggestions = 8,
	countLabel,
	listLabel = 'Tag suggestions',
	createLabel = defaultCreateLabel,
	addLabel = defaultAddLabel,
	matchCountLabel = defaultMatchCount,
	addAction,
	removeAction,
	actionParams,
	onAction,
	actionPending,
}: FieldTagsProps) {
	const [inputValue, setInputValue] = useState('');
	/** Why the last attempt added nothing or less than asked; announced politely, cleared by the next success. */
	const [feedback, setFeedback] = useState('');
	const inputRef = useRef<HTMLInputElement>(null);
	const id = useId();
	const errorId = `${id}-error`;
	const feedbackId = `${id}-feedback`;

	// A page action is a non-empty text; anything else is reported and the change goes through onChange.
	const usableAction = (prop: string, raw: unknown): string | undefined => {
		if (raw === undefined || raw === null || raw === '') {
			return undefined;
		}
		if (typeof raw === 'string') {
			return raw;
		}
		reportAuthoringMistake(`[FieldTags] "${label}": ${prop} expects the name of a page action but received ${typeof raw}: it is ignored.`);
		return undefined;
	};
	const addName = usableAction('addAction', addAction);
	const removeName = usableAction('removeAction', removeAction);
	const unwired = (addName !== undefined || removeName !== undefined) && !onAction;
	useEffect(() => {
		if (unwired) {
			reportAuthoringError(`[FieldTags] "${label}" cannot run its action "${addName ?? removeName}": render it inside a GenericPageRunner (it provides onAction) or pass onAction.`);
		}
	}, [unwired, label, addName, removeName]);
	const [running, setRunning] = useState(0);
	const [actionError, setActionError] = useState('');
	const busy = running > 0 || (addName !== undefined && actionPending?.[addName] === true) || (removeName !== undefined && actionPending?.[removeName] === true);
	// One page action for one tag; a rejection is kept as text on the field (the page runner reports its own failures through the notifier).
	function runAction(action: string, tag: string) {
		if (!onAction) {
			return;
		}
		setRunning(count => count + 1);
		setActionError('');
		void Promise.resolve(onAction(action, { ...(actionParams ?? {}), tag }))
			.catch((failure: unknown) => setActionError(failure instanceof Error ? failure.message : String(failure)))
			.finally(() => setRunning(count => count - 1));
	}

	const canAdd = maxTags === undefined || value.length < maxTags;

	// Suggestions: a combobox only when a list is given (a value that is not a list is reported by the hook and the field stays plain).
	const withSuggestions = Array.isArray(suggestions);
	const listboxId = `${id}-listbox`;
	const optionId = (index: number): string => `${id}-opt-${index}`;
	const [open, setOpen] = useState(false);
	// -1: no row chosen, so Enter keeps the typed text.
	const [active, setActive] = useState(-1);
	const rows = useTagSuggestions(suggestions, inputValue, value, maxSuggestions, label);
	const rowCount = rows.ranked.length + (rows.hasLastRow ? 1 : 0);
	const isOpen = withSuggestions && open && !disabled && canAdd && rowCount > 0;
	// The arrowed row stays inside the scrolled list. `scrollIntoView` is missing in some test environments.
	useEffect(() => {
		if (isOpen && active >= 0) {
			document.getElementById(optionId(active))?.scrollIntoView?.({ block: 'nearest' });
		}
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [isOpen, active]);

	// The chevron shows the suggestions or closes them; the focus stays in the input.
	function toggleList() {
		if (isOpen) {
			setOpen(false);
			setActive(-1);
			return;
		}
		setOpen(true);
		inputRef.current?.focus();
	}

	function pickRow(index: number) {
		const text = index < rows.ranked.length ? (rows.ranked[index] as { tag: string }).tag : (rows.known ?? rows.typed);
		if (addTags([text])) {
			setInputValue('');
		}
		setActive(-1);
	}

	/**
	 * Adds the non-empty, trimmed tags in one onChange call. Tags that cannot be added (duplicates,
	 * beyond maxTags) are reported to the user in the status line instead of being dropped silently.
	 * Returns true when at least one tag was added.
	 */
	function addTags(raws: string[]): boolean {
		const next = [...value];
		const duplicates: string[] = [];
		let overLimit = 0;
		for (const raw of raws) {
			const tag = raw.trim();
			if (!tag) {
				continue;
			}
			if (!allowDuplicates && next.includes(tag)) {
				duplicates.push(tag);
				continue;
			}
			if (maxTags !== undefined && next.length >= maxTags) {
				overLimit += 1;
				continue;
			}
			next.push(tag);
		}
		const problems: string[] = [];
		if (duplicates.length > 0) {
			problems.push(`Already added: ${duplicates.join(', ')}`);
		}
		if (overLimit > 0) {
			problems.push(`Limit of ${maxTags} tags reached, ${overLimit} not added`);
		}
		setFeedback(problems.join('. '));
		if (next.length === value.length) {
			return false;
		}
		const added = next.slice(value.length);
		if (addName !== undefined && onAction) {
			added.forEach(tag => runAction(addName, tag));
		} else {
			onChange(next);
		}
		return true;
	}

	function removeTag(index: number) {
		setFeedback('');
		if (removeName !== undefined && onAction) {
			runAction(removeName, value[index] as string);
		} else {
			onChange(value.filter((_, i) => i !== index));
		}
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
		if (withSuggestions && e.key === 'ArrowDown') {
			e.preventDefault();
			setOpen(true);
			setActive(a => Math.min(a + 1, rowCount - 1));
		} else if (withSuggestions && e.key === 'ArrowUp') {
			e.preventDefault();
			setActive(a => Math.max(a - 1, -1));
		} else if (isOpen && e.key === 'Escape') {
			// Only while the list is open: a closed field lets Escape reach its dialog.
			e.preventDefault();
			e.stopPropagation();
			setOpen(false);
			setActive(-1);
		} else if (isOpen && active >= 0 && (e.key === 'Enter' || e.key === 'Tab')) {
			e.preventDefault();
			pickRow(active);
		} else if (e.key === 'Enter') {
			e.preventDefault();
			if (addTags([inputValue])) {
				setInputValue('');
			}
		} else if (e.key === 'Backspace' && inputValue === '' && value.length > 0 && !busy) {
			removeTag(value.length - 1);
		}
	}

	// A comma commits what precedes it; the text after the last comma stays in the input.
	function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
		const raw = e.target.value;
		setOpen(true);
		setActive(-1);
		if (!raw.includes(',')) {
			setInputValue(raw);
			// The message was about the previous attempt; the user is typing something else now.
			setFeedback('');
			return;
		}
		const parts = raw.split(',');
		const rest = parts.pop() ?? '';
		addTags(parts);
		setInputValue(rest);
	}

	// Pasting "a, b, c" adds three tags; a paste without a comma is inserted as usual.
	function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
		const text = e.clipboardData.getData('text');
		if (!text.includes(',')) {
			return;
		}
		e.preventDefault();
		addTags(text.split(','));
	}

	// The error of the form wins; a failed page action is shown the same way.
	const shownError = error ?? (actionError === '' ? undefined : actionError);
	const describedBy = [helpText ? `${id}-help` : null, shownError ? errorId : null, feedback ? feedbackId : null].filter(Boolean).join(' ') || undefined;

	const borderClass = shownError ? 'border-danger' : 'border-border focus-within:border-primary';

	return (
		<div>
			<label htmlFor={id} className="block text-sm font-medium text-content">
				{label}
				{required && (
					<span className="ml-1 text-danger" aria-hidden="true">
						*
					</span>
				)}
			</label>
			{description && <p className="mb-1 text-xs text-muted">{description}</p>}

			<div
				className="relative"
				onBlur={e => {
					if (withSuggestions && !e.currentTarget.contains(e.relatedTarget as Node | null)) {
						// A form saves from the tags: a draft left in the box would be lost silently.
						if (inputValue.trim() !== '' && addTags([inputValue])) {
							setInputValue('');
						}
						setOpen(false);
						setActive(-1);
					}
				}}
			>
			<div
				aria-busy={busy || undefined}
				className={`${CONTAINER_CLASS} ${borderClass}${withSuggestions ? ' pr-8' : ''}${disabled ? ' opacity-50' : ''}`}
				onClick={() => !disabled && inputRef.current?.focus()}
			>
				{value.map((tag, i) => (
					// Use index in key to support allowDuplicates
					<span key={`${tag}-${i}`} className={PILL_CLASS}>
						{tag}
						{!disabled && (
							<button
								type="button"
								disabled={busy}
								aria-label={`Remove ${tag}`}
								onClick={e => {
									e.stopPropagation();
									removeTag(i);
								}}
								className="hover:text-danger focus:outline-none leading-none"
							>
								{/* @formatter:off */}×{/* @formatter:on */}
							</button>
						)}
					</span>
				))}

				<input
					ref={inputRef}
					id={id}
					type="text"
					value={inputValue}
					onChange={handleChange}
					onKeyDown={handleKeyDown}
					onPaste={handlePaste}
					onFocus={withSuggestions ? () => { if (!isModalInitialFocus()) setOpen(true); } : undefined}
					// The field already has the focus after the list was closed: a click reopens it (no focus event comes).
					onClick={withSuggestions ? () => { if (!disabled && canAdd) setOpen(true); } : undefined}
					role={withSuggestions ? 'combobox' : undefined}
					aria-autocomplete={withSuggestions ? 'list' : undefined}
					aria-expanded={withSuggestions ? isOpen : undefined}
					aria-controls={isOpen ? listboxId : undefined}
					aria-activedescendant={isOpen && active >= 0 ? optionId(active) : undefined}
					disabled={disabled || !canAdd}
					placeholder={canAdd && !disabled ? placeholder : ''}
					className={INPUT_CLASS}
					autoComplete="off"
					aria-required={required}
					aria-invalid={shownError ? true : undefined}
					aria-describedby={describedBy}
				/>
			</div>
			{withSuggestions && <ListChevron open={isOpen} listId={listboxId} disabled={disabled || !canAdd} onToggle={toggleList} rightClass="right-1" />}
			{isOpen && (
				<ul id={listboxId} role="listbox" aria-label={listLabel} className={LIST_CLASS}>
					{rows.ranked.map((row, i) => (
						<li
							key={row.tag}
							id={optionId(i)}
							role="option"
							aria-selected={active === i}
							className={`${ROW_CLASS} ${active === i ? 'bg-primary/10' : 'hover:bg-muted-bg'}`}
							onMouseDown={e => e.preventDefault()}
							onMouseMove={() => setActive(i)}
							onClick={() => pickRow(i)}
						>
							{highlighted(row.tag, row.matched)}
							{countLabel !== undefined && <span className="text-xs text-muted">{countLabel(rows.counts[row.tag] ?? 0)}</span>}
						</li>
					))}
					{rows.hasLastRow && (
						<li
							id={optionId(rows.ranked.length)}
							role="option"
							aria-selected={active === rows.ranked.length}
							className={`${ROW_CLASS} border-t border-border ${active === rows.ranked.length ? 'bg-primary/10' : 'hover:bg-muted-bg'}`}
							onMouseDown={e => e.preventDefault()}
							onMouseMove={() => setActive(rows.ranked.length)}
							onClick={() => pickRow(rows.ranked.length)}
						>
							<span>{rows.known !== undefined ? addLabel(rows.known) : createLabel(rows.typed)}</span>
						</li>
					)}
				</ul>
			)}
			</div>
			{/* The number of suggestions, said when the list changes. */}
			{withSuggestions && <p aria-live="polite" className="sr-only">{isOpen ? matchCountLabel(rows.ranked.length) : ''}</p>}

			{/* Always rendered: a live region must exist before its text changes to be announced. */}
			<p id={feedbackId} role="status" className={feedback ? 'mt-1 text-xs text-muted' : 'sr-only'}>{feedback}</p>

			{helpText && <p id={`${id}-help`} className="mt-1 text-xs text-muted">{helpText}</p>}
			{shownError && (
				<p id={errorId} className="mt-1 text-xs text-danger" role="alert">
					{shownError}
				</p>
			)}

			{/* Hidden inputs for native form submission */}
			{name && value.map((v, i) => (
				// eslint-disable-next-line react/no-array-index-key
				<input key={i} type="hidden" name={name} value={v} />
			))}
		</div>
	);
}
