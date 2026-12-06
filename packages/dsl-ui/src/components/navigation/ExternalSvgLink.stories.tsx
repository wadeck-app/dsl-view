import React from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { ExternalSvgLink } from './ExternalSvgLink.js';

const meta: Meta<typeof ExternalSvgLink> = {
    title: 'Navigation/ExternalSvgLink',
    component: ExternalSvgLink,
    parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof ExternalSvgLink>;

export const MarksThatOpenAPage: Story = {
    render: () => (
        <svg width={220} height={60} role="group" aria-label="Runs">
            {[0, 1, 2, 3].map((i) => (
                <ExternalSvgLink key={i} href={`https://example.com/runs/${i + 1}`} label={`Run ${i + 1}`}>
                    <circle cx={30 + i * 50} cy={30} r={14} className="cursor-pointer fill-primary hover:opacity-80" />
                </ExternalSvgLink>
            ))}
        </svg>
    ),
};

export const RejectedTarget: Story = {
    render: () => (
        <svg width={80} height={60} role="group" aria-label="Rejected">
            <ExternalSvgLink href="javascript:void(0)" label="Never a link">
                <circle cx={30} cy={30} r={14} className="fill-muted" />
            </ExternalSvgLink>
        </svg>
    ),
};
