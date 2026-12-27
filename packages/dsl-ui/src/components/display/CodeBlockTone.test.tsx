import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CodeBlock } from './text/CodeBlock.js';

describe('CodeBlock copyLabel and tone', () => {
	it('copyLabel names the copy button (visible text and accessible name)', () => {
		render(<CodeBlock text="out" copyLabel="Copy stdout" />);
		expect(screen.getByRole('button', { name: /Copy stdout/ })).toBeInTheDocument();
	});

	it('the copy button says Copy without copyLabel', () => {
		render(<CodeBlock text="out" />);
		expect(screen.getByRole('button', { name: /Copy/ })).toBeInTheDocument();
	});

	it('tone danger marks the block as an error output: observable hook and its own colours', () => {
		const { container } = render(<CodeBlock text="boom" tone="danger" />);
		const box = container.firstElementChild as HTMLElement;
		expect(box).toHaveAttribute('data-tone', 'danger');
		expect(box).toHaveClass('border-danger');
	});

	it('has no tone hook by default and reports an unknown tone', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { container, rerender } = render(<CodeBlock text="x" />);
		expect(container.firstElementChild).not.toHaveAttribute('data-tone');
		rerender(<CodeBlock text="x" tone={'loud' as never} />);
		expect(container.firstElementChild).not.toHaveAttribute('data-tone');
		expect(warn.mock.calls.flat().join(' ')).toContain('tone');
	});
});
