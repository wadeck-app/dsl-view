import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';

import { Checkbox } from './Checkbox.js';

const meta: Meta<typeof Checkbox> = {
	title: 'Controls/Checkbox',
	component: Checkbox,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof Checkbox>;

export const Default: Story = {
	render: (args) => {
		const [checked, setChecked] = useState(false);
		return <Checkbox {...args} checked={checked} onChange={e => setChecked(e.target.checked)} />;
	},
	args: { label: 'Remember me' },
};

export const Indeterminate: Story = {
	args: { label: 'Select all (some selected)', indeterminate: true, checked: false, onChange: () => undefined },
};

// A parent box over three children: mixed while some are checked, one click selects all or none.
export const ParentOfChildren: Story = {
	render: () => {
		const [items, setItems] = useState([true, false, false]);
		const all = items.every(Boolean);
		const some = items.some(Boolean);
		return (
			<div className="space-y-1">
				<Checkbox label="All permissions" checked={all} indeterminate={some && !all} onChange={() => setItems(items.map(() => !all))} />
				<div className="ml-6 space-y-1">
					{['Read', 'Write', 'Delete'].map((name, i) => (
						<div key={name}><Checkbox label={name} checked={items[i]} onChange={() => setItems(items.map((v, j) => (j === i ? !v : v)))} /></div>
					))}
				</div>
			</div>
		);
	},
};

export const Disabled: Story = {
	args: { label: 'Locked', disabled: true, indeterminate: true, checked: false, onChange: () => undefined },
};
