// Every button a scope hands out must behave the same way at the edges, whatever the scope: an unavailable button says WHY
// (its accessible description), and a button mounted outside the scope it was made for does not take the page down.
// A new button component joins this table or `known-keys.json` lists it without a row and the last test fails.
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';

import manifest from '../known-keys.json' with { type: 'json' };
import { ActionButton } from './controls/buttons/ActionButton.js';
import { ButtonAction } from './controls/buttons/ButtonAction.js';
import { ChipButton } from './controls/buttons/ChipButton.js';
import { CopyButton } from './controls/buttons/CopyButton.js';
import { IconButton } from './controls/buttons/IconButton.js';
import { RefreshButton } from './controls/buttons/RefreshButton.js';
import { TextButton } from './controls/buttons/TextButton.js';
import { ButtonCancel } from './form/actions/ButtonCancel.js';
import { ButtonSave } from './form/actions/ButtonSave.js';
import { ButtonSubmit } from './form/actions/ButtonSubmit.js';
import { ButtonLink } from './navigation/ButtonLink.js';
import { DialogButton } from './overlay/DialogButton.js';
import { DialogCancel } from './overlay/DialogCancel.js';

const REASON = 'conformance reason';

interface Row {
	name: string;
	/** The button switched off by the caller, with a reason. */
	off: () => React.ReactElement;
	/** The button as written with no scope around it (no Form, Dialog, page or router provider of its own). */
	bare: () => React.ReactElement;
}

const noop = () => undefined;

const ROWS: Row[] = [
	{ name: 'ButtonAction', off: () => <ButtonAction label="Go" disabled disabledReason={REASON} />, bare: () => <ButtonAction label="Go" /> },
	{ name: 'ActionButton', off: () => <ActionButton label="Go" action="go" disabled disabledReason={REASON} />, bare: () => <ActionButton label="Go" action="go" /> },
	{ name: 'ButtonCancel', off: () => <ButtonCancel onCancel={noop} disabled disabledReason={REASON} />, bare: () => <ButtonCancel onCancel={noop} /> },
	{
		name: 'ButtonLink',
		off: () => (
			<MemoryRouter>
				<ButtonLink to="/x" label="Go" disabled disabledReason={REASON} />
			</MemoryRouter>
		),
		bare: () => (
			<MemoryRouter>
				<ButtonLink to="/x" label="Go" />
			</MemoryRouter>
		),
	},
	{ name: 'ButtonSave', off: () => <ButtonSave onClick={noop} hasChanges disabledReason={REASON} isPending />, bare: () => <ButtonSave onClick={noop} /> },
	{ name: 'ButtonSubmit', off: () => <ButtonSubmit label="Go" />, bare: () => <ButtonSubmit label="Go" /> },
	{ name: 'CopyButton', off: () => <CopyButton text="" />, bare: () => <CopyButton text="x" /> },
	{ name: 'ChipButton', off: () => <ChipButton onClick={noop} disabled disabledReason={REASON}>Go</ChipButton>, bare: () => <ChipButton onClick={noop}>Go</ChipButton> },
	{ name: 'TextButton', off: () => <TextButton onClick={noop} disabled disabledReason={REASON}>Go</TextButton>, bare: () => <TextButton onClick={noop}>Go</TextButton> },
	{ name: 'DialogButton', off: () => <DialogButton label="Go" disabled disabledReason={REASON} />, bare: () => <DialogButton label="Go" /> },
	{ name: 'DialogCancel', off: () => <DialogCancel disabled disabledReason={REASON} />, bare: () => <DialogCancel /> },
	{ name: 'IconButton', off: () => <IconButton icon={<span>+</span>} aria-label="Go" disabled disabledReason={REASON} />, bare: () => <IconButton icon={<span>+</span>} aria-label="Go" /> },
	{ name: 'RefreshButton', off: () => <RefreshButton disabled disabledReason={REASON} />, bare: () => <RefreshButton /> },
];

describe('button conformance: outside its scope', () => {
	it.each(ROWS)('$name renders without a provider around it', ({ bare }) => {
		const { container } = render(bare());
		expect(container.querySelector('button, a')).not.toBeNull();
	});
});

// The extras of ButtonAction and ChipButton (popup, trailing icon, count, data, elementRef) must not change what an unavailable or bare button does.
describe('button conformance: with the extras', () => {
	const EXTRAS: Row[] = [
		{
			name: 'ButtonAction',
			off: () => <ButtonAction label="Go" disabled disabledReason={REASON} popup="menu" trailingIcon="chevron-down" count={2} data={{ kind: 'x' }} elementRef={React.createRef<HTMLButtonElement>()} />,
			bare: () => <ButtonAction label="Go" popup="menu" trailingIcon="arrow-up-down" count={2} data={{ kind: 'x' }} elementRef={React.createRef<HTMLButtonElement>()} />,
		},
		{
			name: 'ChipButton',
			off: () => <ChipButton onClick={noop} disabled disabledReason={REASON} popup="menu" trailingIcon="chevron-down" count={2} data={{ kind: 'x' }} elementRef={React.createRef<HTMLButtonElement>()}>Go</ChipButton>,
			bare: () => <ChipButton onClick={noop} popup="menu" trailingIcon="arrow-up-down" count={2} data={{ kind: 'x' }} elementRef={React.createRef<HTMLButtonElement>()}>Go</ChipButton>,
		},
	];

	it.each(EXTRAS)('$name renders without a provider', ({ bare }) => {
		const { container } = render(bare());
		expect(container.querySelector('button')).not.toBeNull();
	});

	it.each(EXTRAS)('$name that is off still has a described reason', ({ off }) => {
		const { container } = render(off());
		const control = container.querySelector('button') as HTMLElement;
		expect(control).toBeDisabled();
		expect(control).toHaveAccessibleDescription(REASON);
	});
});

describe('button conformance: an unavailable button says why', () => {
	it.each(ROWS)('$name that is off has a described reason', ({ name, off }) => {
		const { container } = render(off());
		// A button carries `disabled`; a link that cannot be one (no destination) is a span announced with aria-disabled.
		const control = container.querySelector('button, [aria-disabled="true"]') as HTMLElement | null;
		expect(control, `${name} renders nothing to act on`).not.toBeNull();
		expect(control!.hasAttribute('disabled') || control!.getAttribute('aria-disabled') === 'true', `${name} is not off`).toBe(true);
		expect(control, `${name} gives no reason for being off`).toHaveAccessibleDescription(/\S/);
	});
});

describe('button conformance: the table is complete', () => {
	it('every component the registry tags `button` has a row', () => {
		const entries = manifest as unknown as Record<string, { tags?: string[] }>;
		const tagged = Object.entries(entries)
			.filter(([, entry]) => (entry.tags ?? []).includes('button'))
			.map(([name]) => name);
		// DeleteButton is a plain onClick wrapper over Button with no scope and no node schema: nothing to conform to.
		const covered = new Set([...ROWS.map(row => row.name), 'DeleteButton']);
		expect(
			tagged.filter(name => !covered.has(name)),
			'Add a row for the new button in buttonConformance.test.tsx'
		).toEqual([]);
	});
});
