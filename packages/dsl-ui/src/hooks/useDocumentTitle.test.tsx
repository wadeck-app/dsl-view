import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useDocumentTitle } from './useDocumentTitle.js';

function Page({ title }: { title: string | null | undefined }) {
	useDocumentTitle(title);
	return null;
}

beforeEach(() => {
	document.title = 'Shell';
});
afterEach(() => {
	document.title = '';
});

describe('useDocumentTitle', () => {
	it('sets the title while mounted and gives the previous one back on unmount', () => {
		const { unmount } = render(<Page title="Invoice 1042" />);
		expect(document.title).toBe('Invoice 1042');
		unmount();
		expect(document.title).toBe('Shell');
	});

	it('trims the title', () => {
		render(<Page title="  Invoice  " />);
		expect(document.title).toBe('Invoice');
	});

	it.each([[null], [undefined], [''], ['   ']])('leaves the tab alone for %j and touches nothing on unmount', (title) => {
		const { unmount } = render(<Page title={title} />);
		expect(document.title).toBe('Shell');
		unmount();
		expect(document.title).toBe('Shell');
	});

	it('follows a changed title and restores the original one, not the intermediate one', () => {
		const { rerender, unmount } = render(<Page title="One" />);
		rerender(<Page title="Two" />);
		expect(document.title).toBe('Two');
		unmount();
		expect(document.title).toBe('Shell');
	});

	it('goes back to the original title when the new title is empty', () => {
		const { rerender } = render(<Page title="One" />);
		rerender(<Page title={null} />);
		expect(document.title).toBe('Shell');
	});
});
