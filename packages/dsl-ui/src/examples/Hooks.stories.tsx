import React, { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';

import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useElementWidth } from '../hooks/useElementWidth.js';
import { useIsStuck } from '../hooks/useIsStuck.js';

// The three layout hooks of dsl-ui, each on a small page. They are not registry components: a story is the only place to see them work.

function WidthDemo() {
	const [ref, width] = useElementWidth<HTMLDivElement>({ min: 240 });
	return (
		<div ref={ref} className="resize-x overflow-auto rounded border border-border bg-surface p-3 text-content" style={{ width: 420 }}>
			<p className="text-sm">Drag the corner: the width below follows the box (never under 240).</p>
			<svg width={width} height={24} role="img" aria-label={`${width} px wide`}>
				<rect width={width} height={24} className="fill-muted-bg" />
				<text x={8} y={16} className="fill-content text-xs">{width}px</text>
			</svg>
		</div>
	);
}

function TitleDemo() {
	const [name, setName] = useState('Invoice 1042');
	useDocumentTitle(name === '' ? null : `${name} - Documents`);
	return (
		<label className="flex flex-col gap-1 text-sm text-content">
			Browser tab title (empty leaves the tab as it was)
			<input className="rounded border border-border bg-surface px-2 py-1" value={name} onChange={(e) => setName(e.target.value)} />
		</label>
	);
}

function StuckDemo() {
	const { sentinel, stuck } = useIsStuck<HTMLDivElement>(0);
	return (
		<div className="h-64 overflow-auto rounded border border-border">
			<div ref={sentinel} />
			<div className={`sticky top-0 bg-muted-bg px-3 text-content ${stuck ? 'py-1 text-xs' : 'py-4 text-lg'}`}>
				{stuck ? 'Compact bar' : 'Full bar: scroll down'}
			</div>
			<div className="h-[600px] p-3 text-sm text-muted">Scrolling content.</div>
		</div>
	);
}

const meta: Meta = { title: 'Hooks', parameters: { layout: 'padded' } };
export default meta;

type Story = StoryObj;

export const ElementWidth: Story = { render: () => <WidthDemo /> };
export const DocumentTitle: Story = { render: () => <TitleDemo /> };
export const Stuck: Story = { render: () => <StuckDemo /> };
