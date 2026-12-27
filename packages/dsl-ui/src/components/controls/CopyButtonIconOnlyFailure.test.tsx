import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { CopyButton } from './buttons/CopyButton.js';

async function flush() {
	await act(async () => {
		await Promise.resolve();
	});
}

beforeEach(() => {
	resetReportedMessages();
	vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied by policy')) } });
});

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

// A tight row (a table cell) has no room for "Copy failed: ..." next to the button: the failure is told by the icon, the tooltip and a hidden alert.
describe('CopyButton iconOnly failure', () => {
	it('shows no visible text: the alert is visually hidden but still announced with the reason', async () => {
		render(<CopyButton text="abc" iconOnly />);
		fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
		await flush();
		const alert = screen.getByRole('alert');
		expect(alert).toHaveTextContent('Copy failed: denied by policy');
		expect(alert.className).toContain('sr-only');
	});

	it('draws the failure on the button: another icon in the danger colour', async () => {
		render(<CopyButton text="abc" iconOnly />);
		const button = screen.getByRole('button', { name: 'Copy' });
		const before = button.innerHTML;
		fireEvent.click(button);
		await flush();
		const after = screen.getByRole('button', { name: 'Copy' });
		expect(after.innerHTML).not.toBe(before);
		expect(after.className).toContain('text-danger');
	});

	it('puts the reason in the tooltip of the button, which describes it', async () => {
		render(<CopyButton text="abc" iconOnly failureLabel="Could not copy" />);
		fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
		await flush();
		expect(screen.getByRole('button', { name: 'Copy' })).toHaveAccessibleDescription('Could not copy: denied by policy');
	});

	it('keeps the visible text alert for the text button', async () => {
		render(<CopyButton text="abc" />);
		fireEvent.click(screen.getByRole('button', { name: 'Copy' }));
		await flush();
		expect(screen.getByRole('alert').className).not.toContain('sr-only');
	});
});
