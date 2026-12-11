import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ChipButton } from './ChipButton.js';

describe('ChipButton tone', () => {
	it('warning tints the resting chip in the warning colours and says so on data-tone', () => {
		render(<ChipButton tone="warning" onClick={() => {}}>Blocked</ChipButton>);
		const chip = screen.getByRole('button', { name: 'Blocked' });
		expect(chip).toHaveAttribute('data-tone', 'warning');
		expect(chip).toHaveClass('bg-warning-bg', 'text-warning-text');
	});

	it('danger uses the danger colours', () => {
		render(<ChipButton tone="danger" onClick={() => {}}>Failed</ChipButton>);
		expect(screen.getByRole('button', { name: 'Failed' })).toHaveClass('border-danger', 'bg-danger-bg');
	});

	it('an active chip keeps its active look (the tone is for the resting state)', () => {
		render(<ChipButton tone="warning" active onClick={() => {}}>On</ChipButton>);
		const chip = screen.getByRole('button', { name: 'On' });
		expect(chip).not.toHaveClass('bg-warning-bg');
		expect(chip).toHaveAttribute('aria-pressed', 'true');
	});

	it('has no tone by default; an unknown tone is reported and draws the default chip', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { rerender } = render(<ChipButton onClick={() => {}}>Plain</ChipButton>);
		expect(screen.getByRole('button', { name: 'Plain' })).not.toHaveAttribute('data-tone');
		rerender(<ChipButton tone={'loud' as never} onClick={() => {}}>Plain</ChipButton>);
		expect(screen.getByRole('button', { name: 'Plain' })).not.toHaveAttribute('data-tone');
		expect(warn.mock.calls.flat().join(' ')).toContain('tone');
	});
});
