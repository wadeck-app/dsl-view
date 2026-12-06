import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../components/dev/reportOnce.js';
import { useDocumentTitle } from './useDocumentTitle.js';

function Title({ value }: { value: string | null | undefined }) {
	useDocumentTitle(value);
	return null;
}

beforeEach(() => {
	resetReportedMessages();
	document.title = 'Original';
});

describe('useDocumentTitle', () => {
	it('sets the title while mounted and brings the previous one back on unmount', () => {
		const { unmount } = render(<Title value="Jobs" />);
		expect(document.title).toBe('Jobs');
		unmount();
		expect(document.title).toBe('Original');
	});

	it('follows a changing title and restores the original at the end', () => {
		const { rerender, unmount } = render(<Title value="A" />);
		rerender(<Title value="B" />);
		expect(document.title).toBe('B');
		unmount();
		expect(document.title).toBe('Original');
	});

	it.each([null, undefined, '', '   '])('leaves the tab as it is for the title %s', value => {
		render(<Title value={value} />);
		expect(document.title).toBe('Original');
	});

	it('gives the title to the one under it when the newest unmounts', () => {
		const first = render(<Title value="First" />);
		const second = render(<Title value="Second" />);
		expect(document.title).toBe('Second');
		second.unmount();
		expect(document.title).toBe('First');
		first.unmount();
		expect(document.title).toBe('Original');
	});

	it('never restores a stale title when components unmount out of order', () => {
		const first = render(<Title value="First" />);
		const second = render(<Title value="Second" />);
		first.unmount();
		expect(document.title).toBe('Second');
		second.unmount();
		expect(document.title).toBe('Original');
	});

	it('reports a title that is not a text once and leaves the tab as it is', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Title value={42 as never} />);
		expect(document.title).toBe('Original');
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('the title must be a text'))).toBe(true);
		error.mockRestore();
		warn.mockRestore();
	});
});
