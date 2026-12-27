// A banner is one line and its action; the explanation sits behind an info button, closed until the user asks.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Banner } from './feedback/Banner.js';

describe('Banner details', () => {
	it('without details there is no info button', () => {
		render(<Banner>Extension outdated</Banner>);
		expect(screen.queryByRole('button')).toBeNull();
	});

	it('details are hidden at first; the button says it controls them and is collapsed', () => {
		render(<Banner details={<p>Step 1: open chrome://extensions</p>}>Extension outdated</Banner>);
		expect(screen.queryByText(/Step 1/)).toBeNull();
		const button = screen.getByRole('button', { name: 'Show details' });
		expect(button).toHaveAttribute('aria-expanded', 'false');
	});

	it('the button opens the details under the message, and closes them again', () => {
		render(<Banner details={<p>Step 1: open chrome://extensions</p>}>Extension outdated</Banner>);
		const button = screen.getByRole('button', { name: 'Show details' });
		fireEvent.click(button);
		const details = screen.getByText(/Step 1/);
		expect(button).toHaveAttribute('aria-expanded', 'true');
		expect(button.getAttribute('aria-controls')).toBe(details.parentElement?.id);
		expect(screen.getByRole('status')).toContainElement(details);
		fireEvent.click(button);
		expect(screen.queryByText(/Step 1/)).toBeNull();
	});

	it('detailsLabel names the button; a blank one falls back to the default', () => {
		const { unmount } = render(<Banner details="x" detailsLabel="Why is it outdated?">Extension outdated</Banner>);
		expect(screen.getByRole('button', { name: 'Why is it outdated?' })).toBeTruthy();
		unmount();
		render(<Banner details="x" detailsLabel="  ">Extension outdated</Banner>);
		expect(screen.getByRole('button', { name: 'Show details' })).toBeTruthy();
	});

	it('keeps the action next to the button', () => {
		render(<Banner action={<button type="button">Update</button>} details="x">Extension outdated</Banner>);
		expect(screen.getByRole('button', { name: 'Update' })).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Show details' })).toBeTruthy();
	});

	it.each([undefined, null, false, ''])('an empty details value (%s) draws no button', details => {
		render(<Banner details={details}>Extension outdated</Banner>);
		expect(screen.queryByRole('button')).toBeNull();
	});
});
