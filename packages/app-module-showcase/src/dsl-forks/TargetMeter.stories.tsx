import type { Meta, StoryObj } from '@storybook/react';

import { TargetMeter } from './TargetMeter.tsx';

const meta: Meta<typeof TargetMeter> = {
	title: 'showcase/TargetMeter',
	component: TargetMeter,
	parameters: { layout: 'padded' },
	args: { ariaLabel: 'Storage', max: 100 },
};
export default meta;
type Story = StoryObj<typeof TargetMeter>;

// One story per state the component can be in (rule `dsl-renderer/component-has-story`). Fixed props, so each state is seen without a live session.
export const Empty: Story = { args: { value: 0, target: 80, valueText: '0 of 100' } };
export const BelowTarget: Story = { args: { value: 40, target: 80, tone: 'success', valueText: '40 of 100, target 80' } };
export const NearTarget: Story = { args: { value: 78, target: 80, tone: 'warning', valueText: '78 of 100, target 80' } };
export const OverTarget: Story = { args: { value: 95, target: 80, tone: 'danger', valueText: '95 of 100, target 80' } };
export const Full: Story = { args: { value: 100, target: 100, tone: 'danger', valueText: '100 of 100' } };
export const WithoutTarget: Story = { args: { value: 55, valueText: '55 of 100' } };
// Odd input: the meter is drawn empty and one warning names the prop to fix (see the browser console).
export const OddMax: Story = { args: { value: 10, max: 0, target: 5, valueText: 'max is 0' } };
