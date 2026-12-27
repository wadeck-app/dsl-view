import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ButtonAction } from './buttons/ButtonAction.js';

afterEach(() => {
	vi.restoreAllMocks();
});

const button = () => screen.getByRole('button');

describe('ButtonAction tooltip', () => {
	it('describes an enabled labelled button and shows the card on keyboard focus', async () => {
		render(<ButtonAction label="Deploy" tooltip="Pushes the build to production" />);
		expect(button()).toHaveAccessibleDescription('Pushes the build to production');
		act(() => button().focus());
		expect(await screen.findByTestId('tooltip-card')).toHaveTextContent('Pushes the build to production');
		expect(button()).toHaveAccessibleName('Deploy');
	});

	it('shows nothing and describes nothing without it', () => {
		render(<ButtonAction label="Deploy" />);
		expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
		expect(button()).not.toHaveAttribute('aria-describedby');
	});

	it('disabledReason wins while the button is off, tooltip comes back when it is on', () => {
		const { rerender } = render(<ButtonAction label="Deploy" tooltip="Pushes the build" disabled disabledReason="Pick an environment first" />);
		expect(button()).toHaveAccessibleDescription('Pick an environment first');
		rerender(<ButtonAction label="Deploy" tooltip="Pushes the build" disabledReason="Pick an environment first" />);
		expect(button()).toHaveAccessibleDescription('Pushes the build');
	});

	it('with iconOnly the tooltip wins over the label as the card text, the label stays the accessible name', () => {
		render(<ButtonAction label="Allow" icon="check" iconOnly tooltip="Allow this command once" />);
		expect(button()).toHaveAccessibleName('Allow');
		expect(button()).toHaveAccessibleDescription('Allow this command once');
		act(() => button().focus());
		expect(screen.getByTestId('tooltip-card')).toHaveTextContent('Allow this command once');
	});

	it('with iconOnly and no tooltip the label is still the tooltip', () => {
		render(<ButtonAction label="Allow" icon="check" iconOnly />);
		act(() => button().focus());
		expect(screen.getByTestId('tooltip-card')).toHaveTextContent('Allow');
	});

	it.each([['empty string', ''], ['number', 3], ['object', {}], ['boolean', true]])('reports a %s tooltip and shows no tooltip', (_name, value) => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ButtonAction label="Deploy" tooltip={value as unknown as string} />);
		expect(warn).toHaveBeenCalledTimes(1);
		const message = String(warn.mock.calls[0]![0]);
		expect(message).toContain('ButtonAction');
		expect(message).toContain('tooltip');
		expect(message).toContain('Deploy');
		expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
		expect(button()).toHaveAccessibleName('Deploy');
	});

	it('an empty tooltip on an iconOnly button keeps the label as the tooltip', () => {
		vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ButtonAction label="Allow" icon="check" iconOnly tooltip="" />);
		act(() => button().focus());
		expect(screen.getByTestId('tooltip-card')).toHaveTextContent('Allow');
	});

	it('null means "no value" and says nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ButtonAction label="Deploy" tooltip={null as unknown as string} />);
		expect(warn).not.toHaveBeenCalled();
	});
});
