// The batch bar is neutral (surface colours, not the primary tint), and a batch action can carry options chosen in the bar itself: direct buttons
// ("Once", "15 min") and a "More..." menu for the rest. Choosing one calls the handler with the option id.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { DataTable } from './DataTable.js';

type Row = { id: string; name: string };
const ROWS: Row[] = [
	{ id: '1', name: 'one' },
	{ id: '2', name: 'two' },
];
const COLUMNS = [{ key: 'name', label: 'Name', render: (row: Row) => row.name }];

const ALLOW = {
	label: 'Allow',
	action: 'allow',
	options: [
		{ id: 'once', label: 'Once' },
		{ id: '15m', label: '15 min' },
	],
	moreOptions: [
		{ id: '1d', label: '1 day' },
		{ id: 'forever', label: 'Permanent' },
	],
};

type Props = React.ComponentProps<typeof DataTable<Row>>;
function renderTable(batchActions: Props['batchActions'], extra: Partial<Props> = {}) {
	const onBatchAction = vi.fn();
	const view = render(<DataTable columns={COLUMNS} rows={ROWS} selectable batchActions={batchActions} onBatchAction={onBatchAction} {...extra} />);
	act(() => screen.getAllByRole('checkbox')[1]!.click());
	return { onBatchAction, ...view };
}

beforeEach(() => resetReportedMessages());

function reports(run: () => void): string[] {
	const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	run();
	const messages = [...error.mock.calls, ...warn.mock.calls].map(call => String(call[0]));
	error.mockRestore();
	warn.mockRestore();
	return messages;
}

describe('the bar is neutral', () => {
	it.each(['floating', 'bottom'] as const)('%s: surface fill and border, no primary tint', position => {
		renderTable([{ label: 'Archive', action: 'archive' }], { batchActionsPosition: position });
		const bar = screen.getByRole('toolbar', { name: 'Batch actions' });
		expect(bar.className).toContain('bg-surface');
		expect(bar.className).toContain('border-border');
		expect(bar.className).not.toMatch(/primary/);
		expect(within(bar).getByText('1 selected').className).not.toMatch(/primary/);
	});
});

describe('options chosen in the bar', () => {
	it('shows the action as a named group with one button per direct option', () => {
		renderTable([ALLOW]);
		const group = screen.getByRole('group', { name: 'Allow' });
		expect(within(group).getByRole('button', { name: 'Allow: Once' })).toHaveTextContent('Once');
		expect(within(group).getByRole('button', { name: 'Allow: 15 min' })).toHaveTextContent('15 min');
		expect(screen.queryByRole('button', { name: 'Allow' })).toBeNull();
	});

	it('calls the handler with the option id and the selected rows, and clears the selection', () => {
		const { onBatchAction } = renderTable([ALLOW]);
		fireEvent.click(screen.getByRole('button', { name: 'Allow: 15 min' }));
		expect(onBatchAction).toHaveBeenCalledWith('allow', [ROWS[0]], { skipped: [], optionId: '15m' });
		expect(screen.queryByRole('toolbar', { name: 'Batch actions' })).toBeNull();
	});

	it('keeps the selection with keepSelection', () => {
		renderTable([{ ...ALLOW, keepSelection: true }]);
		fireEvent.click(screen.getByRole('button', { name: 'Allow: Once' }));
		expect(screen.getByRole('toolbar', { name: 'Batch actions' })).toBeInTheDocument();
	});

	it('opens "More..." with the other options as menu items, and one of them calls the handler', () => {
		const { onBatchAction } = renderTable([ALLOW]);
		const more = screen.getByRole('button', { name: 'Allow: more options' });
		expect(more).toHaveTextContent('More...');
		expect(more).toHaveAttribute('aria-haspopup', 'menu');
		fireEvent.click(more);
		const items = screen.getAllByRole('menuitem');
		expect(items.map(item => item.textContent)).toStrictEqual(['1 day', 'Permanent']);
		fireEvent.click(screen.getByRole('menuitem', { name: 'Permanent' }));
		expect(onBatchAction).toHaveBeenCalledWith('allow', [ROWS[0]], { skipped: [], optionId: 'forever' });
	});

	it('has no "More..." without moreOptions', () => {
		renderTable([{ ...ALLOW, moreOptions: undefined }]);
		expect(screen.queryByRole('button', { name: 'Allow: more options' })).toBeNull();
	});

	it('is off, with the reason, for every option when the rows do not qualify', () => {
		renderTable([{ ...ALLOW, appliesTo: 'ok' }]);
		expect(screen.getByRole('button', { name: 'Allow: Once' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Allow: more options' })).toBeDisabled();
	});

	it('shows the wait on the option that was chosen only, and keeps the others off', () => {
		const onBatchAction = vi.fn();
		const props = { columns: COLUMNS, rows: ROWS, selectable: true, batchActions: [{ ...ALLOW, keepSelection: true }], onBatchAction } as Props;
		const { rerender } = render(<DataTable {...props} />);
		act(() => screen.getAllByRole('checkbox')[1]!.click());
		fireEvent.click(screen.getByRole('button', { name: 'Allow: 15 min' }));
		rerender(<DataTable {...props} actionPending={{ allow: true }} />);
		expect(screen.getByRole('button', { name: 'Allow: 15 min' })).toHaveAttribute('aria-busy', 'true');
		expect(screen.getByRole('button', { name: 'Allow: Once' })).not.toHaveAttribute('aria-busy');
		expect(screen.getByRole('button', { name: 'Allow: Once' })).toBeDisabled();
	});

	it('reports moreOptions without options: there is nothing to attach the menu to', () => {
		const messages = reports(() => renderTable([{ label: 'Allow', action: 'allow', moreOptions: ALLOW.moreOptions }]));
		expect(messages.some(m => m.includes('[DataTable]') && m.includes('moreOptions') && m.includes('"allow"'))).toBe(true);
	});

	it('reports an option id used twice in one action', () => {
		const messages = reports(() => renderTable([{ ...ALLOW, moreOptions: [{ id: 'once', label: 'Again' }] }]));
		expect(messages.some(m => m.includes('[DataTable]') && m.includes('"once"') && m.includes('twice'))).toBe(true);
	});

	it('an action without options is unchanged: one button, two arguments', () => {
		const { onBatchAction } = renderTable([{ label: 'Archive', action: 'archive' }]);
		fireEvent.click(screen.getByRole('button', { name: 'Archive' }));
		expect(onBatchAction).toHaveBeenCalledWith('archive', [ROWS[0]]);
		expect(onBatchAction.mock.calls[0]).toHaveLength(2);
	});
});
