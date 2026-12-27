import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { NoticeRow } from './feedback/NoticeRow.js';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe('NoticeRow copy failure text', () => {
	it('says the failure with `failureLabel` when the clipboard refuses', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
		render(<NoticeRow summary="Config is missing" details="Run the fix." command="npm run fix" failureLabel="Could not copy the fix" />);
		fireEvent.click(screen.getByRole('button', { name: 'Copy fix' }));
		await act(async () => {
			await Promise.resolve();
		});
		expect(screen.getByRole('alert')).toHaveTextContent('Could not copy the fix: denied');
	});

	it('keeps the default failure text without it', async () => {
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
		vi.stubGlobal('navigator', { clipboard: { writeText: () => Promise.reject(new Error('denied')) } });
		render(<NoticeRow summary="Config is missing" details="Run the fix." command="npm run fix" />);
		fireEvent.click(screen.getByRole('button', { name: 'Copy fix' }));
		await act(async () => {
			await Promise.resolve();
		});
		expect(screen.getByRole('alert')).toHaveTextContent('Copy failed: denied');
	});
});
