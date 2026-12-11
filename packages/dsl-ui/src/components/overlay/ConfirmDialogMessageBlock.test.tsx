import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ConfirmDialog } from './ConfirmDialog.js';

describe('ConfirmDialog message wrapper', () => {
	it('accepts block content (a list, a paragraph) without nesting it in a <p>', () => {
		const message = (
			<>
				<p>These will be removed:</p>
				<ul>
					<li>alpha</li>
					<li>beta</li>
				</ul>
			</>
		);
		render(<ConfirmDialog open title="Delete" message={message} onOpenChange={vi.fn()} onConfirm={vi.fn()} />);
		const list = screen.getByRole('list');
		// A <ul> inside a <p> is invalid HTML: the wrapper of the message is a block container.
		expect(list.closest('p')).toBeNull();
		expect(screen.getByText('alpha').closest('div')).not.toBeNull();
	});

	it('still names the dialog description by the message wrapper', () => {
		render(<ConfirmDialog open title="Delete" message="Gone for good." onOpenChange={vi.fn()} onConfirm={vi.fn()} />);
		const dialog = screen.getByRole('dialog');
		const describedBy = dialog.getAttribute('aria-describedby');
		expect(describedBy).toBeTruthy();
		expect(document.getElementById(describedBy as string)?.tagName).toBe('DIV');
	});
});
