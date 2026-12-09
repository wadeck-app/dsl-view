import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { ListRow, ListRowGroup } from './ListRow.js';

const meta: Meta<typeof ListRowGroup> = {
	title: 'Controls/ListRow',
	component: ListRowGroup,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof ListRowGroup>;

const BRANCHES = [
	{ id: 'main', hint: 'default' },
	{ id: 'feature/rows', hint: '3 ahead' },
	{ id: 'release/2026', hint: 'protected' },
	{ id: 'old/experiment', hint: 'archived' },
];

function Name({ id, hint }: { id: string; hint: string }) {
	return (
		<>
			<span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-success" />
			<span className="min-w-0 flex-1 truncate">{id}</span>
			<span className="shrink-0 text-xs text-muted">{hint}</span>
		</>
	);
}

// One row selected (the chosen one), one current (the one it is now), one disabled with its reason. Tab enters the group once;
// ArrowUp, ArrowDown, Home and End move the focus between the rows that are on.
function Picker() {
	const [selected, setSelected] = useState('feature/rows');
	return (
		<div className="w-80 rounded border border-border bg-surface p-1">
			<ListRowGroup ariaLabel="Branches">
				{BRANCHES.map(branch => (
					<ListRow
						key={branch.id}
						selected={selected === branch.id}
						current={branch.id === 'main'}
						disabled={branch.id === 'old/experiment'}
						disabledReason="An archived branch cannot be opened"
						onClick={() => setSelected(branch.id)}
						data={{ branch: branch.id }}
					>
						<Name {...branch} />
					</ListRow>
				))}
			</ListRowGroup>
		</div>
	);
}

export const Group: Story = { render: () => <Picker /> };

// A lone row is a normal tab stop and needs no group; here it also takes the double click.
export const Standalone: Story = {
	render: () => (
		<div className="w-80 rounded border border-border bg-surface p-1">
			<ListRow onClick={() => undefined} onDoubleClick={() => undefined}>
				<Name id="main" hint="double click to open" />
			</ListRow>
		</div>
	),
};
