import type { Meta, StoryObj } from '@storybook/react';
import { Archive, Trash2 } from 'lucide-react';
import React from 'react';

import { Button } from '../controls/buttons/_Button.js';
import { BulkActionsToolbar } from './BulkActionsToolbar.js';

const meta: Meta<typeof BulkActionsToolbar> = {
	title: 'Table/BulkActionsToolbar',
	component: BulkActionsToolbar,
	parameters: { layout: 'fullscreen' },
};
export default meta;
type Story = StoryObj<typeof BulkActionsToolbar>;

// Today's inline bar, unchanged.
export const Inline: Story = {
	render: () => (
		<BulkActionsToolbar selectedCount={3} onClearSelection={() => {}}>
			<Button size="sm" variant="secondary">Archive</Button>
		</BulkActionsToolbar>
	),
};

// The floating pill: appears from `minSelected` items, sits at the bottom of the content area (left-inset for a side menu), publishes
// its height as `--bulk-bar-reserve` (the list below pads itself with it), Escape inside the pill clears. Click a row to select.
function FloatingDemo({ minSelected }: { minSelected: number }) {
	const [selected, setSelected] = React.useState<number[]>([]);
	const toggle = (n: number) => setSelected(s => (s.includes(n) ? s.filter(x => x !== n) : [...s, n]));
	return (
		<div className="flex min-h-[28rem]">
			<div className="w-56 shrink-0 border-r border-border p-4 text-sm text-muted">App shell menu (insetStart=14)</div>
			<div className="flex-1 p-4" style={{ paddingBottom: 'var(--bulk-bar-reserve, 0px)' }}>
				{Array.from({ length: 8 }, (_, i) => i + 1).map(n => (
					<label key={n} className="flex items-center gap-2 py-1 text-sm">
						<input type="checkbox" checked={selected.includes(n)} onChange={() => toggle(n)} />
						Item {n}
					</label>
				))}
			</div>
			<BulkActionsToolbar floating minSelected={minSelected} insetStart={14} reserveVariable="--bulk-bar-reserve" selectedCount={selected.length} onClearSelection={() => setSelected([])}>
				<Button variant="primary" size="sm"><Archive className="h-3.5 w-3.5" aria-hidden="true" />Archive</Button>
				<Button variant="ghost" size="sm" disabled disabledReason="Only an admin can delete"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" />Delete</Button>
			</BulkActionsToolbar>
		</div>
	);
}

export const Floating: Story = { render: () => <FloatingDemo minSelected={1} /> };

// Shown from two selected items.
export const FloatingFromTwo: Story = { render: () => <FloatingDemo minSelected={2} /> };
