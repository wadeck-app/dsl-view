import type { Meta, StoryObj } from '@storybook/react';
import React, { useState } from 'react';

import { ResizeHandle } from './ResizeHandle.js';

// The handle is controlled: the story keeps the width and gives it to the panel it resizes.
function Panel({ edge }: { edge: 'left' | 'right' }) {
	const [width, setWidth] = useState(320);
	return (
		<div className={`flex h-48 w-[40rem] ${edge === 'left' ? 'justify-end' : ''} border border-border`}>
			<div className="relative h-full bg-surface p-3 text-sm" style={{ width }}>
				{width}px: drag the edge, use the arrows (Shift for bigger steps), Home/End, or double-click to reset.
				<ResizeHandle label="Resize the panel" edge={edge} value={width} min={160} max={480} defaultValue={320} onChange={setWidth} />
			</div>
		</div>
	);
}

const meta: Meta<typeof ResizeHandle> = {
	title: 'Layout/ResizeHandle',
	component: ResizeHandle,
	parameters: { layout: 'centered' },
};
export default meta;
type Story = StoryObj<typeof ResizeHandle>;

export const OnTheRightEdge: Story = { render: () => <Panel edge="right" /> };

export const OnTheLeftEdge: Story = { render: () => <Panel edge="left" /> };
