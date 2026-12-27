import type { Meta, StoryObj } from '@storybook/react';

import { CopyButton } from './CopyButton.js';

const meta: Meta<typeof CopyButton> = {
	title: 'Controls/CopyButton',
	component: CopyButton,
	parameters: { layout: 'centered' },
	args: { text: 'npm install @wadeck-app/dsl-ui' },
};
export default meta;
type Story = StoryObj<typeof CopyButton>;

export const Default: Story = {};

export const CustomLabels: Story = { args: { label: 'Copy command', copiedLabel: 'Command copied' } };

// 0 keeps the copied label until the text changes.
export const StaysCopied: Story = { args: { resetAfterMs: 0 } };

export const NothingToCopy: Story = { args: { text: '' } };
