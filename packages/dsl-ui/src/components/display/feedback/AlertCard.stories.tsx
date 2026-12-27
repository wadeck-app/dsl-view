import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { AlertCard } from './AlertCard.js';

const meta: Meta<typeof AlertCard> = {
	title: 'Display/AlertCard',
	component: AlertCard,
	parameters: { layout: 'centered' },
	decorators: [(Story) => <div style={{ width: 360 }}><Story /></div>],
};
export default meta;
type Story = StoryObj<typeof AlertCard>;

export const Danger: Story = { args: { tone: 'danger', title: 'Backup failed', meta: '14:05', onClose: () => {}, children: <p className="m-0 text-muted">Disk is full.</p> } };

export const Warning: Story = { args: { tone: 'warning', title: 'Certificate expires soon', onClose: () => {} } };

export const Success: Story = { args: { tone: 'success', title: 'Deployed', onClose: () => {} } };

export const WithProgress: Story = { args: { tone: 'info', title: 'Uploading files', progress: 0.4, progressLabel: 'Files', onClose: () => {} } };

export const WithoutClose: Story = { args: { tone: 'danger', title: 'Job failed', meta: '09:12', children: <p className="m-0 text-muted">Acknowledge to remove it from the list.</p> } };
