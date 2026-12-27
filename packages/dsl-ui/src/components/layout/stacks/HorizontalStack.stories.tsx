import type { Meta, StoryObj } from '@storybook/react';
import { Button } from '@dsl-ui/components/controls/buttons/_Button.js';
import { FieldText } from '@dsl-ui/components/form/fields/FieldText.js';
import { HorizontalStack } from './HorizontalStack.js';
import { ThemeScope } from '../scopes/ThemeScope.js';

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


export const Row: Story = {
	args: {
		children: [<FieldText key="f" label="Passphrase" hideLabel value="" onChange={() => undefined} />, <Button key="b">Unlock</Button>],
	},
};

// A flexible column (at least 12rem) followed by a fixed 10rem one.
export const GridColumns: Story = {
	args: {
		columns: [{ min: 12, max: 1, unit: 'fr' }, { min: 10, max: 10 }],
		children: [<FieldText key="f" label="Passphrase" hideLabel value="" onChange={() => undefined} />, <Button key="b" className="w-full">Unlock</Button>],
	},
};

// A named toolbar: a screen reader announces "Row actions, toolbar" before the buttons.
export const NamedToolbar: Story = {
	args: {
		role: 'toolbar',
		ariaLabel: 'Row actions',
		children: [<Button key="a">Edit</Button>, <Button key="b">Delete</Button>],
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
