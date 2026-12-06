import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';

import { RangeNav } from './RangeNav.js';

const meta: Meta<typeof RangeNav> = {
	title: 'Navigation/RangeNav',
	component: RangeNav,
	parameters: { layout: 'padded' },
};
export default meta;
type Story = StoryObj<typeof RangeNav>;

const weeks = ['Mar 3 - Mar 9', 'Mar 10 - Mar 16', 'Mar 17 - Mar 23', 'Mar 24 - Mar 30'];

// The container keeps the range: RangeNav only shows it and says which way it can move.
function Demo() {
	const [index, setIndex] = useState(1);
	return (
		<RangeNav
			label={weeks[index]!}
			atStart={index === 0}
			atEnd={index === weeks.length - 1}
			onShift={step => setIndex(current => current + step)}
			onLatest={() => setIndex(weeks.length - 1)}
			noun="week"
		/>
	);
}

export const Interactive: Story = { render: () => <Demo /> };

export const AtStart: Story = {
	args: { label: weeks[0], atStart: true, atEnd: false, onShift: () => undefined, onLatest: () => undefined, noun: 'week' },
};

export const AtEnd: Story = {
	args: { label: weeks[weeks.length - 1], atStart: false, atEnd: true, onShift: () => undefined, onLatest: () => undefined, noun: 'week' },
};

export const ToolbarScale: Story = {
	args: { label: weeks[1], atStart: false, atEnd: false, onShift: () => undefined, noun: 'week', size: 'xs' },
};
