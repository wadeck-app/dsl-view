import { ChevronDown } from 'lucide-react';
import React from 'react';
import * as Popover from '@radix-ui/react-popover';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { Button } from '../controls/buttons/_Button.js';
import type { DataTableProps } from './DataTable.js';

type Row = Record<string, unknown>;
export type BatchAction<T extends Row> = NonNullable<DataTableProps<T>['batchActions']>[number];

// @formatter:off
// Neutral: the surface and the border, never the primary tint. The accent belongs to the one action that earns it (its own variant).
const BAR_BASE = 'flex items-center gap-3 border-border bg-surface';
export const BATCH_BAR_INLINE = `${BAR_BASE} border-b px-3 py-2`;
// `--floating-bottom-offset` is set by the A/B dock (dev) to the room it takes at the bottom, so this bar sits above it.
export const BATCH_BAR_FLOATING = `${BAR_BASE} fixed bottom-[calc(1.5rem+var(--floating-bottom-offset,0px))] left-1/2 -translate-x-1/2 z-50 rounded-lg border px-4 py-2.5 shadow-lg`;
const MENU_CLASS = 'z-50 flex min-w-[8rem] flex-col rounded border border-border bg-surface p-1 text-sm text-content shadow-md';
const MENU_ITEM_CLASS = 'w-full !justify-start !text-content';
// @formatter:on

/** Splits the selected rows by a batch action's `appliesTo`: a row field (or its negation with "!"), or a function. */
function splitByApplicability<T extends Row>(selected: T[], appliesTo: string | ((row: T) => boolean) | undefined): { applicable: T[]; skipped: T[] } {
	if (appliesTo === undefined || appliesTo === '') {
		return { applicable: selected, skipped: [] };
	}
	const holds = (row: T): boolean => {
		if (typeof appliesTo === 'function') {
			return appliesTo(row);
		}
		const negate = appliesTo.startsWith('!');
		return Boolean(row[negate ? appliesTo.slice(1) : appliesTo]) !== negate;
	};
	return { applicable: selected.filter(holds), skipped: selected.filter(row => !holds(row)) };
}

/** The mistakes of an action's options, each reported once: moreOptions with nothing to attach to, an id used twice. */
function reportOptionMistakes<T extends Row>(action: BatchAction<T>): void {
	const direct = action.options ?? [];
	const more = action.moreOptions ?? [];
	if (direct.length === 0 && more.length > 0) {
		reportAuthoringMistakeByKey(`DataTable.batch.moreOptions.${action.action}`, () => `[DataTable] batch action "${action.action}": moreOptions needs options (the buttons the menu sits next to); the menu is not shown.`);
	}
	const seen = new Set<string>();
	for (const option of [...direct, ...more]) {
		if (seen.has(option.id)) {
			reportAuthoringMistakeByKey(`DataTable.batch.optionId.${action.action}.${option.id}`, () => `[DataTable] batch action "${action.action}": option id "${option.id}" is used twice; the handler could not tell them apart.`);
		}
		seen.add(option.id);
	}
}

export interface BatchActionsBarProps<T extends Row> {
	actions: BatchAction<T>[];
	selectedRows: T[];
	count: number;
	onBatchAction: ((actionName: string, rows: T[], info?: { skipped: T[]; optionId?: string }) => void) | undefined;
	actionPending: Record<string, boolean> | undefined;
	clearSelection: () => void;
	className: string;
}

/** The bar shown while rows are selected: the count, then one button per action, or a group of option buttons (and a "More..." menu) for an action with options. */
export function BatchActionsBar<T extends Row>({ actions, selectedRows, count, onBatchAction, actionPending, clearSelection, className }: BatchActionsBarProps<T>) {
	// The option whose request is in flight: the wait animation shows on that button only, the others stay off.
	const [chosen, setChosen] = React.useState<{ action: string; optionId: string } | null>(null);
	for (const action of actions) {
		reportOptionMistakes(action);
	}
	return (
		<div className={className} role="toolbar" aria-label="Batch actions">
			<span className="text-xs font-medium tabular-nums text-content">{count} selected</span>
			{actions.map(action => {
				const { applicable, skipped } = splitByApplicability(selectedRows, action.appliesTo);
				const some = action.mode === 'some';
				const unavailable = skipped.length > 0 && (some ? applicable.length === 0 : true);
				const reason = unavailable
					? (action.disabledReason ?? (applicable.length === 0 && some
						? `None of the ${selectedRows.length} selected can be handled by "${action.label}"`
						: `${skipped.length} of ${selectedRows.length} selected cannot be handled by "${action.label}"`))
					: undefined;
				const pending = actionPending?.[action.action] === true;
				const run = (optionId: string | undefined): void => {
					const hasCondition = action.appliesTo !== undefined && action.appliesTo !== '';
					const rows = hasCondition && some ? applicable : selectedRows;
					if (optionId !== undefined) {
						setChosen({ action: action.action, optionId });
						onBatchAction?.(action.action, rows, { skipped: hasCondition && some ? skipped : [], optionId });
					} else if (hasCondition) {
						// The third argument exists only for an action that declares `appliesTo` or options: the others keep their two arguments.
						onBatchAction?.(action.action, rows, { skipped: some ? skipped : [] });
					} else {
						onBatchAction?.(action.action, rows);
					}
					if (action.keepSelection !== true) {
						clearSelection();
					}
				};
				const direct = action.options ?? [];
				if (direct.length === 0) {
					return (
						<Button
							key={action.action}
							type="button"
							variant={action.variant ?? 'secondary'}
							size="sm"
							disabled={unavailable}
							disabledReason={reason}
							loading={pending}
							aria-busy={pending || undefined}
							onClick={() => run(undefined)}
						>
							{some && skipped.length > 0 && applicable.length > 0 ? `${action.label} (${applicable.length} of ${selectedRows.length})` : action.label}
						</Button>
					);
				}
				const more = action.moreOptions ?? [];
				return (
					<div key={action.action} role="group" aria-label={action.label} className="flex items-center gap-1.5">
						<span className="text-xs text-muted" aria-hidden="true">{action.label}</span>
						{direct.map(option => {
							const waiting = pending && chosen?.action === action.action && chosen.optionId === option.id;
							return (
								<Button
									key={option.id}
									type="button"
									variant={action.variant ?? 'secondary'}
									size="sm"
									aria-label={`${action.label}: ${option.label}`}
									disabled={unavailable || (pending && !waiting)}
									disabledReason={reason}
									loading={waiting}
									aria-busy={waiting || undefined}
									onClick={() => run(option.id)}
								>
									{option.label}
								</Button>
							);
						})}
						{more.length > 0 && (
							<Popover.Root>
								<Popover.Trigger asChild>
									<Button
										type="button"
										variant={action.variant ?? 'secondary'}
										size="sm"
										aria-label={`${action.label}: more options`}
										aria-haspopup="menu"
										disabled={unavailable || pending}
										disabledReason={reason}
									>
										More...
										<ChevronDown className="ml-1 h-3 w-3" aria-hidden="true" />
									</Button>
								</Popover.Trigger>
								<Popover.Portal>
									<Popover.Content align="end" sideOffset={4} role="menu" aria-label={`${action.label}: more options`} className={MENU_CLASS}>
										{more.map(option => (
											<Popover.Close key={option.id} asChild>
												<Button type="button" role="menuitem" variant="ghost" size="xs" className={MENU_ITEM_CLASS} onClick={() => run(option.id)}>
													{option.label}
												</Button>
											</Popover.Close>
										))}
									</Popover.Content>
								</Popover.Portal>
							</Popover.Root>
						)}
					</div>
				);
			})}
		</div>
	);
}
