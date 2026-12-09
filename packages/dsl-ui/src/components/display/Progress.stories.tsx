import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { Progress } from './Progress.js';

const meta: Meta<typeof Progress> = {
    title: 'Display/Progress',
    component: Progress,
    parameters: { layout: 'padded' },
    argTypes: {
        variant: { control: 'select', options: ['default', 'success', 'danger'] },
        size: { control: 'radio', options: ['sm', 'md'] },
        value: { control: { type: 'range', min: 0, max: 100 } },
    },
};
export default meta;
type Story = StoryObj<typeof Progress>;

const wrap = (story: React.ReactNode) => <div className="w-80">{story}</div>;

export const Default: Story = { render: (args) => wrap(<Progress {...args} />), args: { value: 60 } };
export const WithLabel: Story = { render: (args) => wrap(<Progress {...args} />), args: { value: 45, label: 'Upload progress', showValue: true } };
export const Success: Story = { render: (args) => wrap(<Progress {...args} />), args: { value: 100, variant: 'success', label: 'Complete', showValue: true } };
export const Danger: Story = { render: (args) => wrap(<Progress {...args} />), args: { value: 80, variant: 'danger', label: 'Disk usage', showValue: true } };
export const SmSize: Story = { render: (args) => wrap(<Progress {...args} />), args: { value: 60, size: 'sm' } };

export const AllVariants: Story = {
    render: () => (
        <div className="flex flex-col gap-4 w-80">
            <Progress value={60} label="Default" showValue />
            <Progress value={100} variant="success" label="Success" showValue />
            <Progress value={80} variant="danger" label="Danger" showValue />
        </div>
    ),
};

// The outline of the track (--color-progress-track) follows the surface level: it keeps 3:1 against each of them.
export const OnEverySurfaceLevel: Story = {
    render: () => (
        <div className="flex flex-col gap-2 w-80">
            {([0, 1, 2, 3, 4] as const).map(level => (
                <div key={level} data-surface-level={level} className="p-3">
                    <Progress value={40} label={`Surface level ${level}`} showValue />
                </div>
            ))}
        </div>
    ),
};
