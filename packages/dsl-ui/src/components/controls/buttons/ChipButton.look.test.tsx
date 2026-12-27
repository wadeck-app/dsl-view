import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonAction } from './ButtonAction.js';
import { ChipButton } from './ChipButton.js';

const noop = () => undefined;

describe('ChipButton look', () => {
	it('chip (default) keeps the chip look: border, rounded-full, tone and colour apply', () => {
		render(<ChipButton onClick={noop}>Go</ChipButton>);
		const chip = screen.getByRole('button', { name: 'Go' });
		expect(chip).toHaveClass('rounded-full', 'border-border');
		expect(chip).not.toHaveClass('!justify-between');
		expect(chip).not.toHaveClass('border-transparent');
	});

	it('row: transparent border at rest, border on hover, text on the left with the trailing icon at the far end, no pill', () => {
		render(<ChipButton look="row" trailingIcon="chevron-down" onClick={noop}>Go</ChipButton>);
		const row = screen.getByRole('button', { name: 'Go' });
		expect(row).toHaveClass('border-transparent', 'hover:border-border', 'text-left');
		// Important modifier: Button's own justify-center would win by CSS order otherwise.
		expect(row).toHaveClass('!justify-between');
		expect(row).not.toHaveClass('rounded-full');
		expect(row).not.toHaveAttribute('data-tone');
	});

	it('row: an active row keeps its pressed state and active look', () => {
		render(<ChipButton look="row" active onClick={noop}>Go</ChipButton>);
		const row = screen.getByRole('button', { name: 'Go' });
		expect(row).toHaveAttribute('aria-pressed', 'true');
		expect(row).toHaveClass('bg-muted-bg');
	});

	it('row: a tone is reported and ignored (no tint, no data-tone)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ChipButton look="row" tone="danger" onClick={noop}>Go</ChipButton>);
		const row = screen.getByRole('button', { name: 'Go' });
		expect(row).not.toHaveClass('bg-danger-bg');
		expect(row).not.toHaveAttribute('data-tone');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[ChipButton] look "row" has no tint: tone is ignored'));
	});

	it('row: a colour is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ChipButton look="row" color="green" onClick={noop}>Go</ChipButton>);
		const row = screen.getByRole('button', { name: 'Go' });
		expect(row.className).not.toContain('green');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[ChipButton] look "row" has no tint: color is ignored'));
	});

	it('an unknown look is reported with the allowed values and draws the chip', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ChipButton look={'flat' as never} onClick={noop}>Go</ChipButton>);
		expect(screen.getByRole('button', { name: 'Go' })).toHaveClass('rounded-full');
		expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[ChipButton\] unknown look "flat".*chip, row/));
	});

	it('chip with a tone writes no look report', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<ChipButton look="chip" tone="info" onClick={noop}>Go</ChipButton>);
		expect(warn).not.toHaveBeenCalled();
	});
});

// ButtonAction and ChipButton share fullWidth: the button AND the tooltip wrapper fill the row.
describe.each([
	{ name: 'ButtonAction', make: (extras: object) => <ButtonAction label="Go" tooltip="Does it" {...extras} />, plain: (extras: object) => <ButtonAction label="Go" {...extras} /> },
	{ name: 'ChipButton', make: (extras: object) => <ChipButton onClick={noop} title="Does it" {...extras}>Go</ChipButton>, plain: (extras: object) => <ChipButton onClick={noop} {...extras}>Go</ChipButton> },
])('$name fullWidth', ({ name, make, plain }) => {
	it('writes w-full on the button', () => {
		render(plain({ fullWidth: true }));
		expect(screen.getByRole('button')).toHaveClass('w-full');
	});

	it('writes no w-full without it, or with false', () => {
		const { rerender } = render(plain({}));
		expect(screen.getByRole('button')).not.toHaveClass('w-full');
		rerender(plain({ fullWidth: false }));
		expect(screen.getByRole('button')).not.toHaveClass('w-full');
	});

	it('sizes the tooltip wrapper too', () => {
		render(make({ fullWidth: true }));
		const button = screen.getByRole('button');
		expect(button).toHaveClass('w-full');
		expect(button.parentElement).toHaveClass('w-full');
	});

	it('leaves the tooltip wrapper alone without fullWidth', () => {
		render(make({}));
		expect(screen.getByRole('button').parentElement).not.toHaveClass('w-full');
	});

	it.each(['yes', 1, {}])('reports %j and does not widen the button', value => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(plain({ fullWidth: value }));
		expect(screen.getByRole('button')).not.toHaveClass('w-full');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining(`[${name}] fullWidth expects true or false`));
	});
});
