import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { NoticeList, NoticeRow } from './NoticeRow.js';

/*
 * One row of a list of notices (a popup of problems): severity, a one-line summary, the full details, an optional command to copy,
 * one more action and a dismiss. The list is a real list; a row is one list item, named by its severity and summary, and none of it is
 * a live region (a list of many notices must not announce itself row by row).
 */

const writeText = vi.fn<(text: string) => Promise<void>>();

beforeEach(() => {
	writeText.mockReset();
	writeText.mockResolvedValue(undefined);
	Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('NoticeRow', () => {
	it('is a list item with a group named by severity and summary, and the severity is read as text', () => {
		render(
			<NoticeList ariaLabel="Problems">
				<NoticeRow variant="danger" summary="Disk full" details="No space left." />
			</NoticeList>,
		);
		const group = screen.getByRole('group', { name: 'Error: Disk full' });
		expect(group.closest('[role="listitem"]')).not.toBeNull();
		expect(within(group).getByText('Error:', { exact: false })).toHaveClass('sr-only');
	});

	it.each([
		['danger', 'Error', 'border-l-danger'],
		['warning', 'Warning', 'border-l-warning'],
		['info', 'Info', 'border-l-info-text'],
	] as const)('%s: reads "%s" and draws a 2px left edge in the token colour', (variant, word, edge) => {
		render(<NoticeRow variant={variant} summary="S" details="D" />);
		expect(screen.getByRole('group', { name: `${word}: S` })).toBeTruthy();
		const row = screen.getByRole('listitem');
		expect(row).toHaveClass('border-l-2', edge);
		// The severity icon is decoration: the word is the information.
		expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
	});

	it('is info by default', () => {
		render(<NoticeRow summary="S" details="D" />);
		expect(screen.getByRole('group', { name: 'Info: S' })).toBeTruthy();
	});

	it('is never a live region, even for an error', () => {
		render(<NoticeRow variant="danger" summary="S" details="D" />);
		expect(screen.queryByRole('alert')).toBeNull();
		expect(screen.queryByRole('status')).toBeNull();
	});

	it('shows the summary bold and the full details selectable, wrapping a long path, never cut', () => {
		const path = '/very/long/path/'.repeat(30) + 'file.txt';
		render(<NoticeRow summary="Cannot read" details={path} />);
		expect(screen.getByText('Cannot read')).toHaveClass('font-semibold');
		const details = screen.getByText(path);
		expect(details).toHaveClass('break-words', 'select-text', 'whitespace-pre-wrap');
		expect(details.className).not.toMatch(/truncate|line-clamp|overflow-hidden|text-ellipsis/);
		expect(details.textContent).toBe(path);
	});

	it('keeps the line breaks of the details', () => {
		render(<NoticeRow summary="S" details={'line one\nline two'} />);
		expect(screen.getByText(/line one/).textContent).toBe('line one\nline two');
	});

	it('draws no command box and no buttons without command, action and onDismiss', () => {
		render(<NoticeRow summary="S" details="D" />);
		expect(screen.queryByRole('button')).toBeNull();
		expect(document.querySelector('pre')).toBeNull();
	});

	describe('command', () => {
		it('shows the command in a monospace box, whole (wrapping), with one Copy fix button and no second copy button', () => {
			render(<NoticeRow summary="S" details="D" command="npm install --global some-package" />);
			const pre = document.querySelector('pre');
			expect(pre?.textContent).toBe('npm install --global some-package');
			expect(pre).toHaveClass('font-mono', 'whitespace-pre-wrap');
			expect(screen.getAllByRole('button', { name: 'Copy fix' })).toHaveLength(1);
			expect(screen.getAllByRole('button')).toHaveLength(1);
		});

		it('copies the command on click, says Copied, and runs nothing else', async () => {
			const onRun = vi.fn();
			render(<NoticeRow summary="S" details="D" command="rm -rf cache" action={{ label: 'Retry', onRun }} />);
			fireEvent.click(screen.getByRole('button', { name: 'Copy fix' }));
			await waitFor(() => expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy());
			expect(writeText).toHaveBeenCalledWith('rm -rf cache');
			expect(onRun).not.toHaveBeenCalled();
		});

		it('says Copy failed with the reason when the clipboard refuses', async () => {
			vi.spyOn(console, 'error').mockImplementation(() => undefined);
			writeText.mockRejectedValue(new Error('permission denied'));
			render(<NoticeRow summary="S" details="D" command="x" />);
			fireEvent.click(screen.getByRole('button', { name: 'Copy fix' }));
			expect((await screen.findByRole('alert')).textContent).toBe('Copy failed: permission denied');
		});

		it('takes the button texts from copyLabel and copiedLabel', async () => {
			render(<NoticeRow summary="S" details="D" command="x" copyLabel="Copier" copiedLabel="Copié" />);
			fireEvent.click(screen.getByRole('button', { name: 'Copier' }));
			await waitFor(() => expect(screen.getByRole('button', { name: 'Copié' })).toBeTruthy());
		});
	});

	describe('action', () => {
		it('draws one more button that calls onRun', () => {
			const onRun = vi.fn();
			render(<NoticeRow summary="S" details="D" action={{ label: 'Open settings', onRun }} />);
			fireEvent.click(screen.getByRole('button', { name: 'Open settings' }));
			expect(onRun).toHaveBeenCalledTimes(1);
		});

		it('is reported, and not drawn, without a label or without onRun', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<NoticeRow summary="S" details="D" action={{ label: 'Go' } as never} />);
			expect(screen.queryByRole('button', { name: 'Go' })).toBeNull();
			expect(warn.mock.calls.flat().join('\n')).toMatch(/NoticeRow.*action.*onRun/);
		});
	});

	describe('dismiss', () => {
		it('is an icon button named "Dismiss <summary>" that calls onDismiss', () => {
			const onDismiss = vi.fn();
			render(<NoticeRow summary="Disk full" details="D" onDismiss={onDismiss} />);
			fireEvent.click(screen.getByRole('button', { name: 'Dismiss Disk full' }));
			expect(onDismiss).toHaveBeenCalledTimes(1);
		});

		it('takes the verb from dismissLabel', () => {
			render(<NoticeRow summary="Disk full" details="D" onDismiss={() => undefined} dismissLabel="Ignorer" />);
			expect(screen.getByRole('button', { name: 'Ignorer Disk full' })).toBeTruthy();
		});

		it('comes last in the tab order, after the command and the action', () => {
			render(<NoticeRow summary="S" details="D" command="x" action={{ label: 'Go', onRun: () => undefined }} onDismiss={() => undefined} />);
			expect(screen.getAllByRole('button').map(button => button.getAttribute('aria-label') ?? button.textContent)).toStrictEqual(['Copy fix', 'Go', 'Dismiss S']);
		});
	});

	describe('authoring mistakes', () => {
		it('reports a row without a summary, once, and still draws it', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<NoticeRow summary="" details="Only details" />);
			expect(warn.mock.calls.flat().join('\n')).toMatch(/NoticeRow.*summary/);
			expect(screen.getByText('Only details')).toBeTruthy();
		});

		it('reports an unknown variant and draws it as info', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<NoticeRow variant={'fatal' as never} summary="S" details="D" />);
			expect(warn.mock.calls.flat().join('\n')).toMatch(/NoticeRow.*variant "fatal"/);
			expect(screen.getByRole('group', { name: 'Info: S' })).toBeTruthy();
		});
	});
});

describe('NoticeList', () => {
	it('is a list named by ariaLabel, with a divider between rows and no card', () => {
		render(
			<NoticeList ariaLabel="Problems">
				<NoticeRow summary="A" details="a" />
				<NoticeRow summary="B" details="b" />
			</NoticeList>,
		);
		const list = screen.getByRole('list', { name: 'Problems' });
		expect(within(list).getAllByRole('listitem')).toHaveLength(2);
		expect(list).toHaveClass('divide-y', 'divide-border');
		expect(list.className).not.toMatch(/(^|\s)(rounded|shadow|border|bg-surface)(\s|$)/);
	});

	it('reports a missing ariaLabel', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(
			<NoticeList ariaLabel="">
				<NoticeRow summary="A" details="a" />
			</NoticeList>,
		);
		expect(warn.mock.calls.flat().join('\n')).toMatch(/NoticeList.*ariaLabel/);
	});
});
