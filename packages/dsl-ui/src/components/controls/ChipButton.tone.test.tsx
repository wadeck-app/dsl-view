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

	// The resting tint of each new tone: fill, ink and a border token that exists in the theme (no border-info token exists, the ink doubles as border).
	it.each([
		['neutral', ['border-border', 'bg-muted-bg', 'text-muted']],
		['info', ['border-info-text', 'bg-info-bg', 'text-info-text']],
		['success', ['border-success', 'bg-success-bg', 'text-success-text']],
		['primary', ['border-primary', 'bg-primary-light', 'text-primary']],
	] as const)('%s tints the resting chip and says so on data-tone', (tone, classes) => {
		render(<ChipButton tone={tone} onClick={() => {}}>Tinted</ChipButton>);
		const chip = screen.getByRole('button', { name: 'Tinted' });
		expect(chip).toHaveAttribute('data-tone', tone);
		expect(chip).toHaveClass(...classes);
	});

	it.each(['neutral', 'info', 'success', 'primary'] as const)('an active chip keeps its active look with tone %s', tone => {
		render(<ChipButton tone={tone} active onClick={() => {}}>On</ChipButton>);
		const chip = screen.getByRole('button', { name: 'On' });
		expect(chip).not.toHaveClass('bg-info-bg');
		expect(chip).not.toHaveClass('bg-success-bg');
		expect(chip).not.toHaveClass('bg-primary-light');
		expect(chip).toHaveClass('bg-muted-bg', 'text-content');
	});

	it('lists every tone when one is unknown', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<ChipButton tone={'loud' as never} onClick={() => {}}>Plain</ChipButton>);
		expect(warn.mock.calls.flat().join(' ')).toContain('neutral, info, success, warning, danger, primary');
	});
});
