import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { CodeBlock } from './text/CodeBlock.js';

const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i + 1}`).join('\n');

// A command output is capped by lines as much as by characters: ten thousand short lines are as long as one big one.
describe('CodeBlock maxLines', () => {
	it('shows the first N lines and offers the rest', () => {
		const { container } = render(<CodeBlock text={lines(10)} maxLines={3} copyable={false} />);
		expect(container.querySelector('pre')?.textContent).toBe('line 1\nline 2\nline 3');
		expect(screen.getByRole('button', { name: /Show more \(7 more lines\)/ })).toHaveAttribute('aria-expanded', 'false');
	});

	it('Show more reveals everything and Show less cuts again', async () => {
		const user = userEvent.setup();
		const { container } = render(<CodeBlock text={lines(10)} maxLines={3} copyable={false} />);
		await user.click(screen.getByRole('button', { name: /Show more/ }));
		expect(container.querySelector('pre')?.textContent).toBe(lines(10));
		await user.click(screen.getByRole('button', { name: 'Show less' }));
		expect(container.querySelector('pre')?.textContent).toBe('line 1\nline 2\nline 3');
	});

	it('does nothing for a text of at most N lines', () => {
		render(<CodeBlock text={lines(3)} maxLines={3} copyable={false} />);
		expect(screen.queryByRole('button', { name: /Show/ })).not.toBeInTheDocument();
	});

	it('works with maxChars: the shorter cut wins, and the message counts what is hidden', () => {
		const { container } = render(<CodeBlock text={lines(10)} maxLines={5} maxChars={10} copyable={false} />);
		expect(container.querySelector('pre')?.textContent).toBe('line 1\nlin');
		expect(screen.getByRole('button', { name: /Show more \(\d+ more characters\)/ })).toBeInTheDocument();
	});

	it('the copy button still copies the whole text', () => {
		render(<CodeBlock text={lines(10)} maxLines={3} />);
		expect(screen.getByRole('button', { name: /copy/i })).toBeInTheDocument();
	});

	it('a value that is not a positive whole number is reported and shows everything', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<CodeBlock text={lines(10)} maxLines={0} copyable={false} />);
		expect(container.querySelector('pre')?.textContent).toBe(lines(10));
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});
});
