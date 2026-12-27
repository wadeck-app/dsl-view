import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { SegmentedControl } from './SegmentedControl.js';
import { ToggleButton } from '../buttons/ToggleButton.js';

const meta: Meta<typeof SegmentedControl> = {
	title: 'Controls/SegmentedControl and ToggleButton',
	component: SegmentedControl,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof SegmentedControl>;

function Priority({ size }: { size?: 'xs' | 'sm' | 'md' }) {
	const [value, setValue] = useState('after');
	return (
		<SegmentedControl
			ariaLabel="Priority"
			size={size}
			value={value}
			onChange={setValue}
			options={[
				{ value: 'after', label: 'After current step' },
				{ value: 'now', label: 'Interrupt now' },
			]}
		/>
	);
}

export const Segmented: Story = { render: () => <Priority /> };

export const SegmentedSmall: Story = { render: () => <Priority size="sm" /> };

function Filters() {
	const [errors, setErrors] = useState(true);
	const [tools, setTools] = useState(false);
	return (
		<div className="flex gap-2">
			<ToggleButton label="Errors" checked={errors} onChange={setErrors} />
			<ToggleButton label="Tool calls" checked={tools} onChange={setTools} />
			<ToggleButton label="Hidden" checked={false} onChange={() => undefined} disabled disabledReason="Nothing to filter" />
		</div>
	);
}

// On is the filled button, off the outlined one: both read as a button (a flat label is what TabButton gave).
export const Toggles: Story = { render: () => <Filters /> };
