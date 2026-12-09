import type { Meta, StoryObj } from '@storybook/react';
import { HorizontalStack } from './HorizontalStack.js';
import { ThemeScope } from './ThemeScope.js';

/**
 */
const meta: Meta<typeof HorizontalStack> = {
	title: 'Layout/HorizontalStack',
	component: HorizontalStack,
	parameters: { layout: 'centered' },
	decorators: [
		Story => (
			<ThemeScope theme="light" surface="page" className="w-[40rem] p-6">
				<Story />
			</ThemeScope>
		),
	],
};
export default meta;
type Story = StoryObj<typeof HorizontalStack>;

const FIELD = 'w-full min-w-0 rounded border border-border bg-surface px-2 py-1 text-sm text-content';
const BUTTON = 'rounded bg-primary px-3 py-1 text-sm text-on-solid';

export const Row: Story = {
	args: {
		children: [<input key="f" className={FIELD} aria-label="Passphrase" />, <button key="b" className={BUTTON}>Unlock</button>],
	},
};

// A flexible column (at least 12rem) followed by a fixed 10rem one.
export const GridColumns: Story = {
	args: {
		columns: [{ min: 12, max: 1, unit: 'fr' }, { min: 10, max: 10 }],
		children: [<input key="f" className={FIELD} aria-label="Passphrase" />, <button key="b" className={`${BUTTON} w-full`}>Unlock</button>],
	},
};
