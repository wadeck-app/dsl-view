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

// A named toolbar: a screen reader announces "Row actions, toolbar" before the buttons.
export const NamedToolbar: Story = {
	args: {
		role: 'toolbar',
		ariaLabel: 'Row actions',
		children: [<button key="a" className={BUTTON}>Edit</button>, <button key="b" className={BUTTON}>Delete</button>],
	},
};

// A list of items laid out in a row: `as: ul` with `li` children (the children are not wrapped for you).
export const AsList: Story = {
	args: {
		as: 'ul',
		ariaLabel: 'Tags',
		children: [<li key="a" className="text-sm text-content">alpha</li>, <li key="b" className="text-sm text-content">beta</li>],
	},
};
