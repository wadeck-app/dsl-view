import React, { useEffect, useRef, useState } from 'react';
import { Check, Circle, CircleHelp, Minus, X } from 'lucide-react';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { InfoTip } from '../feedback/InfoTip.js';
import { renderInlineCode } from '../text/inlineCode.js';

/**
 * The one list of statuses: the type, the validation and the "allowed values" message all derive from it.
 */
export const TIMELINE_STATUSES = ['done', 'current', 'todo', 'skipped', 'unrecorded', 'failed'] as const;

/**
 * `skipped`: the step was not needed. `unrecorded`: the step may have happened but this page has no record of it (not "still ahead", which `todo` says). `failed`: the step ran and did not succeed (danger tone, written "Failed").
 */
export type TimelineStatus = (typeof TIMELINE_STATUSES)[number];

export interface TimelineStep {
	/** Unique within the timeline. */
	id: string;
	/** Text; a `backtick` piece is shown in monospace. */
	title: string;
	/**
	 * Replaces the title text with richer content (a name in monospace, a state Badge). Only atomic or composite display content is accepted (Text, Badge, CodeBlock...), never a layout. `title` stays the accessible name of the step ("i" button, live announcement).
	 * @slot tag:atomic, tag:composite
	 */
	titleContent?: React.ReactNode;
	status: TimelineStatus;
	/** One line under the title; a `backtick` piece is shown in monospace. */
	description?: string;
	/** Text of the "i" tooltip. A step without it has no "i" button. */
	info?: string;
}

export interface VerticalTimelineProps {
	steps: ReadonlyArray<TimelineStep>;
	/** Accessible name of the list. Default "Steps". */
	ariaLabel?: string;
	/** The written status of each state (the status is never conveyed by colour alone). Default "Done", "Current", "To do", "Not needed", "Not recorded", "Failed". */
	statusLabels?: Partial<Record<TimelineStatus, string>>;
	/** Accessible name of the "i" button of a step, from its title. Default `About: <title>`. */
	infoLabel?: (title: string) => string;
	/**
	 * Announces status changes politely (`aria-live="polite"`) through a visually hidden region that holds only the step(s) that changed ("<title>: <status>"), so the whole list is not read again. Nothing is announced at first render, and the list itself stays silent. Without it nothing is announced, as before.
	 * @default false
	 */
	live?: boolean;
}

const DEFAULT_STATUS_LABEL: Record<TimelineStatus, string> = {
	done: 'Done',
	current: 'Current',
	todo: 'To do',
	skipped: 'Not needed',
	unrecorded: 'Not recorded',
	failed: 'Failed',
};

// Semantic tokens of the dsl-ui theme only (no palette class, no `dark:` variant). The marker border of a step still to do is
// `muted`, not `border`: the border token is a hairline (1.25:1 on the page), a marker must reach 3:1.
// @formatter:off
const MARKER_BASE = 'relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2';
const MARKER_CLASS: Record<TimelineStatus, string> = {
	done: 'border-success bg-success text-on-solid',
	current: 'border-primary bg-surface text-primary',
	todo: 'border-muted bg-surface text-muted',
	skipped: 'border-muted bg-surface text-muted',
	unrecorded: 'border-dashed border-muted bg-surface text-muted',
	failed: 'border-danger bg-danger text-on-solid',
};
const STATUS_TEXT_CLASS: Record<TimelineStatus, string> = {
	done: 'text-success-text',
	current: 'text-primary',
	todo: 'text-muted',
	skipped: 'text-muted',
	unrecorded: 'text-muted',
	failed: 'text-danger-text',
};
// @formatter:on
const MARKER_ICON: Record<TimelineStatus, React.ReactNode> = {
	done: <Check size={14} strokeWidth={3} />,
	current: <Circle size={8} className="fill-current" />,
	todo: null,
	skipped: <Minus size={12} strokeWidth={3} />,
	unrecorded: <CircleHelp size={12} strokeWidth={2.5} />,
	failed: <X size={14} strokeWidth={3} />,
};
const LIST = 'relative flex flex-col gap-0';
const ITEM = 'relative flex gap-3 pb-6 last:pb-0';
const CONNECTOR = 'absolute left-3 top-6 -ml-px h-full w-0.5 bg-border';
const CONNECTOR_DONE = 'absolute left-3 top-6 -ml-px h-full w-0.5 bg-success';
const TITLE = 'flex items-center gap-1 text-sm font-medium text-content';
const DESCRIPTION = 'break-words text-xs text-content';

function isStatus(value: unknown): value is TimelineStatus {
	return (TIMELINE_STATUSES as ReadonlyArray<unknown>).includes(value);
}

const hasNode = (node: React.ReactNode): boolean => node !== null && node !== undefined && node !== false && node !== '';

// The statuses by step id, from whatever was authored (an odd list or status degrades to "todo"; the render reports it).
function statusById(steps: unknown): Map<string, TimelineStatus> {
	const map = new Map<string, TimelineStatus>();
	if (!Array.isArray(steps)) {
		return map;
	}
	for (const step of steps as Array<Partial<TimelineStep> | null>) {
		if (step && typeof step.id === 'string') {
			map.set(step.id, isStatus(step.status) ? step.status : 'todo');
		}
	}
	return map;
}

/**
 * @registryCategory atomic
 * @registryTags timeline steps progress
 *
 * A vertical list of steps, each todo, current, done, skipped (not needed), unrecorded (this page has no record) or failed, with an optional description and an optional "i" tooltip. The status is
 * written next to the marker, the current step carries `aria-current="step"`. Odd input degrades with one dev warning: an empty
 * or non-array list renders nothing, an unknown status is shown as "todo", a repeated id is kept (keyed by position).
 */
export function VerticalTimeline({ steps, ariaLabel = 'Steps', statusLabels, infoLabel, live = false }: VerticalTimelineProps) {
	const labels = { ...DEFAULT_STATUS_LABEL, ...statusLabels };
	const previousStatuses = useRef<Map<string, TimelineStatus> | null>(null);
	const [announcement, setAnnouncement] = useState('');
	// Compares each render's statuses with the previous ones: only a step present in both whose status moved is announced.
	// The first render only records, so a page opening with a failed step does not read it out.
	useEffect(() => {
		if (!live) {
			previousStatuses.current = null;
			return;
		}
		const next = statusById(steps);
		const before = previousStatuses.current;
		previousStatuses.current = next;
		if (!before || !Array.isArray(steps)) {
			return;
		}
		const changes: string[] = [];
		for (const step of steps as Array<Partial<TimelineStep> | null>) {
			if (!step || typeof step.id !== 'string') {
				continue;
			}
			const was = before.get(step.id);
			const now = next.get(step.id);
			if (was !== undefined && now !== undefined && was !== now) {
				changes.push(`${String(step.title ?? step.id)}: ${labels[now]}`);
			}
		}
		if (changes.length > 0) {
			setAnnouncement(changes.join('. '));
		}
		// `labels` is rebuilt every render and only read to word the announcement: a new list of steps is the trigger.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [steps, live]);
	if (!Array.isArray(steps) || steps.length === 0) {
		reportAuthoringMistake('VerticalTimeline: no step given. Pass a non-empty "steps" list (id, title, status).');
		return null;
	}
	const seen = new Set<string>();
	const list = (
		<ol aria-label={ariaLabel} className={LIST}>
			{steps.map((step, index) => {
				if (seen.has(step.id)) {
					reportAuthoringMistake(`VerticalTimeline: duplicate step id "${step.id}". Give every step its own id.`);
				}
				seen.add(step.id);
				const status: TimelineStatus = isStatus(step.status) ? step.status : 'todo';
				if (status !== step.status) {
					reportAuthoringMistake(`VerticalTimeline: step "${step.id}" has status "${String(step.status)}". Use one of: ${TIMELINE_STATUSES.join(', ')}.`);
				}
				return (
					<li
						key={`${step.id}#${index}`}
						data-status={status}
						aria-current={status === 'current' ? 'step' : undefined}
						className={ITEM}
					>
						{index < steps.length - 1 && <span aria-hidden="true" data-part="connector" className={status === 'done' ? CONNECTOR_DONE : CONNECTOR} />}
						<span aria-hidden="true" data-part="marker" className={`${MARKER_BASE} ${MARKER_CLASS[status]}`}>
							{MARKER_ICON[status]}
						</span>
						<div className="flex min-w-0 flex-col">
							<span className={TITLE}>
								{hasNode(step.titleContent) ? step.titleContent : renderInlineCode(step.title)}
								{step.info !== undefined && <InfoTip label={infoLabel ? infoLabel(step.title) : `About: ${step.title}`} text={step.info} />}
							</span>
							<span data-part="status" className={`text-xs ${STATUS_TEXT_CLASS[status]}`}>{labels[status]}</span>
							{step.description !== undefined && <span className={DESCRIPTION}>{renderInlineCode(step.description)}</span>}
						</div>
					</li>
				);
			})}
		</ol>
	);
	if (!live) {
		return list;
	}
	return (
		<>
			{list}
			{/* The only live region: the list itself is never aria-live, so a change does not read the whole list again. */}
			<div role="status" aria-live="polite" aria-atomic="true" data-part="live-region" className="sr-only">{announcement}</div>
		</>
	);
}
