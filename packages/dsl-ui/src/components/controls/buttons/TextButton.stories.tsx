import type { Meta, StoryObj } from '@storybook/react';
import React from 'react';

import { ChipButton } from './ChipButton.js';
import { TextButton } from './TextButton.js';

const meta: Meta<typeof TextButton> = {
	title: 'Controls/TextButton',
	component: TextButton,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof TextButton>;

// The button reads as the sentence around it; the border and the icon show on hover or keyboard focus.
export const InText: Story = {
	render: () => (
		<p className="w-80 text-sm text-content">
			Rename the session <TextButton onClick={() => undefined} hoverIcon="chevron-down">Deploy of the nightly build</TextButton> before you share it.
		</p>
	),
};

// A multiline child wraps and keeps the icon at the end of the last line.
export const MultilineFullWidth: Story = {
	render: () => (
		<div className="w-64 text-lg font-semibold text-content">
			<TextButton fullWidth onClick={() => undefined} hoverIcon="chevron-down">A long title that does not fit on one line and has to wrap</TextButton>
		</div>
	),
};

export const Disabled: Story = {
	render: () => (
		<div className="w-64 text-sm text-content">
			<TextButton disabled disabledReason="Only the owner can rename it" onClick={() => undefined}>Locked title</TextButton>
		</div>
	),
};

// ChipButton `look: row` with `fullWidth`: the list-row sibling of TextButton, for a menu-like list.
export const ChipRows: Story = {
	render: () => (
		<div className="flex w-56 flex-col gap-1">
			<ChipButton look="row" fullWidth trailingIcon="chevron-down" onClick={() => undefined}>Last 24 hours</ChipButton>
			<ChipButton look="row" fullWidth active onClick={() => undefined}>Last 7 days</ChipButton>
			<ChipButton look="row" fullWidth onClick={() => undefined}>Last 30 days</ChipButton>
		</div>
	),
};

export const ChipTones: Story = {
	render: () => (
		<div className="flex flex-wrap gap-2">
			{(['neutral', 'info', 'success', 'warning', 'danger', 'primary'] as const).map(tone => (
				<ChipButton key={tone} tone={tone} onClick={() => undefined}>{tone}</ChipButton>
			))}
		</div>
	),
};
