import type { Meta, StoryObj } from '@storybook/react';

import { Button } from '../controls/_Button.js';
import { FieldText } from '../form/FieldText.js';
import { Badge } from '../display/Badge.js';
import { SurfaceLevel } from './SurfaceLevel.js';
import { ThemeScope } from './ThemeScope.js';

const meta: Meta<typeof SurfaceLevel> = {
	title: 'Layout/SurfaceLevel',
	component: SurfaceLevel,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof SurfaceLevel>;

function Sample({ level }: { level: 0 | 1 | 2 | 3 | 4 }) {
	return (
		<SurfaceLevel level={level} className="mb-2 flex flex-col gap-2 rounded-lg p-4">
			<div className="text-sm font-medium text-content">Level {level}</div>
			<div className="text-sm text-muted">Muted text keeps 4.5:1 on this level.</div>
			<div className="flex items-center gap-2">
				<Button variant="secondary" size="sm">A bg-surface button</Button>
				<Badge label="info" variant="info" />
			</div>
			<FieldText label={`A field on level ${level}`} value="" onChange={() => undefined} />
			<code className="rounded bg-surface-deeper px-2 py-1 text-xs text-content">code block: bg-surface-deeper, the next level</code>
		</SurfaceLevel>
	);
}

// Every level, light. The step is --surface-step (8% by default).
export const Levels: Story = {
	render: () => (
		<div>
			{([0, 1, 2, 3, 4] as const).map(level => (
				<Sample key={level} level={level} />
			))}
		</div>
	),
};

// A nested container takes its own absolute level: the nearest one wins.
export const Nested: Story = {
	render: () => (
		<SurfaceLevel level={4} className="rounded-lg p-4">
			<div className="mb-2 text-sm text-content">Level 4</div>
			<SurfaceLevel level={1} className="rounded-lg p-4">
				<div className="text-sm text-content">Level 1 inside level 4: lighter than its parent</div>
			</SurfaceLevel>
		</SurfaceLevel>
	),
};

// Dark keeps its slate hue: black only scales the channels.
export const DarkLevels: Story = {
	render: () => (
		<ThemeScope theme="dark" surface="page" className="p-2">
			{([0, 1, 2, 3, 4] as const).map(level => (
				<Sample key={level} level={level} />
			))}
		</ThemeScope>
	),
};
