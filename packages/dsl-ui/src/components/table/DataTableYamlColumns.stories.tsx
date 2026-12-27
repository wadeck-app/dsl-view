import type { Meta, StoryObj } from '@storybook/react';
import { MemoryRouter } from 'react-router-dom';

import { Button } from '../controls/buttons/_Button.js';
import { ThemeScope } from '../layout/scopes/ThemeScope.js';
import { DataTable } from './DataTable.js';
import type { TableColumn } from './DataTable.js';

type Row = Record<string, unknown>;

// What a YAML page passes: raw column maps, not ColumnHelpers objects.
const yamlColumns = (cols: Array<Record<string, unknown>>) => cols as unknown as TableColumn<Row>[];

const ROWS: Row[] = [
	{ id: '1', event: 'order.completed', state: 'completed', at: '2026-10-19T10:30:00Z', attempts: 1 },
	{ id: '2', event: 'order.failed', state: 'failed', at: '2026-10-19T09:12:00Z', attempts: 5 },
	{ id: '3', event: 'invoice.requested', state: 'pending', at: '2026-10-18T22:05:00Z', attempts: 0 },
];

// ~510px of content: the width flow-owner reported inside a narrow shell.
function Narrow({ children, width = 510 }: { children: React.ReactNode; width?: number }) {
	return <div style={{ width, border: '1px dashed currentColor', padding: 4 }}>{children}</div>;
}

const meta: Meta = {
	title: 'Table/DataTable YAML columns',
	parameters: { layout: 'padded' },
};
export default meta;

type Story = StoryObj;

// Default: plain columns wrap anywhere (break-all), so words can split mid-word in a narrow container.
export const DefaultWrapsAnywhere: Story = {
	render: () => (
		<Narrow width={260}>
			<DataTable
				rows={ROWS}
				columns={yamlColumns([
					{ field: 'event', label: 'Event' },
					{ field: 'state', label: 'State' },
					{ field: 'at', label: 'At' },
				])}
			/>
		</Narrow>
	),
};

// nowrap / truncate / width / mono / format / badge: the same data without mid-word breaks.
export const NoMidWordBreaks: Story = {
	render: () => (
		<Narrow>
			<DataTable
				rows={ROWS}
				columns={yamlColumns([
					{ field: 'event', label: 'Event', mono: true, truncate: true },
					{
						field: 'state',
						label: 'State',
						nowrap: true,
						badge: { completed: 'success', failed: 'danger', pending: 'warning' },
					},
					{ field: 'at', label: 'At', format: 'datetime' },
					{ field: 'attempts', label: 'Tries', width: 12, sortable: true },
				])}
			/>
		</Narrow>
	),
};

// Rows stay non-clickable; an icon-only `type: link` column right after the expansion chevron opens the detail page, and a
// data column with `href` turns its value into a link. MemoryRouter keeps the clicks inside the story.
export const LinkColumns: Story = {
	render: () => (
		<MemoryRouter>
			<Narrow>
				<DataTable
					rows={ROWS}
					columns={yamlColumns([
						{ type: 'link', to: '/modules/flow/executions/{id}', icon: 'external-link', label: 'Open details', position: 'start' },
						{ field: 'event', label: 'Event', mono: true, truncate: true, href: '/modules/queue/history?event={event}' },
						{ field: 'state', label: 'State', nowrap: true, badge: { completed: 'success', failed: 'danger', pending: 'warning' } },
					])}
				/>
			</Narrow>
		</MemoryRouter>
	),
};

// The expansion chevron and a `position: start` link side by side, as on the flow executions page: the chevron comes
// first, the icon-only link right after it, then the data columns. The chevron is a named button (`Expand row` /
// `Collapse row`, aria-expanded, aria-controls the opened panel); `expandLabel` / `collapseLabel` translate it.
export const ExpansionWithStartLink: Story = {
	render: () => (
		<MemoryRouter>
			<Narrow>
				<DataTable
					rows={ROWS}
					columns={yamlColumns([
						{ type: 'link', to: '/modules/flow/executions/{id}', icon: 'external-link', label: 'Open details', position: 'start' },
						{ field: 'event', label: 'Event', mono: true, truncate: true },
						{ field: 'state', label: 'State', nowrap: true, badge: { completed: 'success', failed: 'danger', pending: 'warning' } },
					])}
					expansion={{ $type: 'Detail' }}
					renderNode={(_node, ctx) => <p>{`Details of ${String((ctx['row'] as Row)['event'])}`}</p>}
				/>
			</Narrow>
		</MemoryRouter>
	),
};

// Icon-only row actions authored in YAML (`icon: <name>` on an `actions` item, the label stays the accessible name and
// tooltip) next to a `title` tooltip template on a data column (hover the "At" cells).
export const IconActionsAndTooltips: Story = {
	render: () => (
		<Narrow>
			<DataTable
				rows={ROWS.map(row => ({ ...row, retryable: row['state'] === 'failed' }))}
				columns={yamlColumns([
					{ field: 'event', label: 'Event', mono: true, truncate: true },
					{ field: 'at', label: 'At', format: 'time', title: 'Received {at} after {attempts} attempt(s)' },
					{
						type: 'actions',
						items: [
							{ label: 'Push test event', action: 'push', icon: 'rocket' },
							{ label: 'Retry now', action: 'retry', icon: 'rotate-ccw', condition: 'retryable' },
							{ label: 'Clear', action: 'clear', icon: 'trash', variant: 'danger-outline' },
						],
					},
				])}
			/>
		</Narrow>
	),
};

// The same table on a dark panel: badges, muted text and borders must follow the theme.
export const NoMidWordBreaksOnDarkPanel: Story = {
	render: () => (
		<ThemeScope theme="dark" surface="panel">
			<div style={{ padding: 8 }}>{NoMidWordBreaks.render?.({}, {} as never)}</div>
		</ThemeScope>
	),
};

// badgeIcon / badgeTitle: an icon per value and a tooltip per row inside the badge (hover or focus the badge).
export const BadgeIconAndTooltip: Story = {
	render: () => (
		<Narrow width={520}>
			<DataTable
				rows={[
					{ id: '1', event: 'order.completed', state: 'completed', reason: 'Delivered at 10:30' },
					{ id: '2', event: 'order.failed', state: 'failed', reason: 'Card declined' },
					{ id: '3', event: 'invoice.requested', state: 'pending', reason: '' },
				]}
				columns={yamlColumns([
					{ field: 'event', label: 'Event' },
					{
						field: 'state',
						label: 'State',
						nowrap: true,
						badge: { completed: 'success', failed: 'danger', pending: 'warning' },
						badgeIcon: { completed: 'check', failed: 'alert-triangle' },
						badgeTitle: '{reason}',
					},
				])}
			/>
		</Narrow>
	),
};

const WIDE_COLUMNS = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot', 'golf', 'hotel'];
const WIDE_ROWS: Row[] = [1, 2, 3, 4].map(n => ({ id: String(n), ...Object.fromEntries(WIDE_COLUMNS.map(c => [c, `${c} value ${n}`])) }));

// Scroll cue: the table is wider than its box, a shadow shows at the edge that hides more columns and follows the scroll position.
export const ScrollCueOnWideTable: Story = {
	render: () => (
		<Narrow width={420}>
			<DataTable rows={WIDE_ROWS} columns={yamlColumns(WIDE_COLUMNS.map(c => ({ field: c, label: c, nowrap: true })))} />
		</Narrow>
	),
};

// minWidth (rem): 8 columns keep 70rem instead of being squashed into the container, and scroll sideways (with the cue).
export const MinWidthKeepsColumnsReadable: Story = {
	render: () => (
		<Narrow width={600}>
			<DataTable minWidth={70} rows={WIDE_ROWS} columns={yamlColumns(WIDE_COLUMNS.map(c => ({ field: c, label: c })))} />
		</Narrow>
	),
};

// Expand a row of a table that scrolls sideways, then scroll right: the details stay at the left edge, as wide as the
// visible box, instead of scrolling away with the table.
export const ExpansionStaysInView: Story = {
	render: () => (
		<Narrow width={600}>
			{/* A fixture for a human or a browser check: the scroll container is found from the button, so the table can be scrolled without a pointing device. */}
			<Button
				variant="secondary"
				size="sm"
				data-testid="scroll-table-right"
				onClick={event => {
					// The table wraps its scroller in another overflow box: every one is asked, only the one that overflows moves.
					event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach(container => container.scrollTo({ left: container.scrollLeft + 400 }));
				}}
			>
				Scroll the table right
			</Button>
			<DataTable
				minWidth={70}
				rows={WIDE_ROWS}
				columns={yamlColumns(WIDE_COLUMNS.map(c => ({ field: c, label: c })))}
				expansion={{ $type: 'Detail' }}
				renderNode={() => <p>Details that wrap inside the visible width, however far the table is scrolled: a long text that would otherwise run under the right edge or scroll out of sight.</p>}
			/>
		</Narrow>
	),
};

// A table that fills its tile and scrolls both ways: the cue follows the horizontal scroll, the header stays.
export const ScrollCueInFillTile: Story = {
	render: () => (
		<div style={{ width: 420, height: 160, border: '1px dashed currentColor' }}>
			<DataTable fill minWidth={70} rows={WIDE_ROWS} columns={yamlColumns(WIDE_COLUMNS.map(c => ({ field: c, label: c })))} />
		</div>
	),
};
