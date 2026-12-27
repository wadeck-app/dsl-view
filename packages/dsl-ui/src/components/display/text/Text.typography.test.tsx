import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';
import { Text } from './Text.js';

const run = (container: HTMLElement) => container.firstElementChild as HTMLElement;

describe('Text size steps', () => {
	it.each([
		['xs', 'text-xs'],
		['sm', 'text-sm'],
		['base', 'text-base'],
		['lg', 'text-lg'],
	] as const)('size %s is %s', (size, cls) => {
		const { container } = render(<Text text="x" size={size} />);
		expect(run(container)).toHaveClass(cls);
	});

	it('inherit (the default) sets no size class', () => {
		const { container } = render(<Text text="x" />);
		expect(run(container).className).not.toMatch(/text-(xs|sm|base|lg)/);
	});
});

describe('Text weight', () => {
	it.each([
		['medium', 'font-medium'],
		['semibold', 'font-semibold'],
		['bold', 'font-bold'],
	] as const)('weight %s is %s', (weight, cls) => {
		const { container } = render(<Text text="x" weight={weight} />);
		expect(run(container)).toHaveClass(cls);
	});

	it('has no weight class by default: the weight is inherited', () => {
		const { container } = render(<Text text="x" />);
		expect(run(container).className).not.toContain('font-medium');
		expect(run(container).className).not.toContain('font-semibold');
		expect(run(container).className).not.toContain('font-bold');
	});

	it('does not touch mono: font-mono and a weight go together', () => {
		const { container } = render(<Text text="x" mono weight="bold" />);
		expect(run(container)).toHaveClass('font-mono', 'font-bold');
	});

	it('an unknown weight is reported once with the allowed values and applies no weight', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container, rerender } = render(<Text text="x" weight={'heavy' as never} />);
		rerender(<Text text="x" weight={'heavy' as never} />);
		expect(run(container).className).not.toContain('undefined');
		expect(run(container).className).not.toContain('heavy');
		expect(warn).toHaveBeenCalledTimes(1);
		const message = String(warn.mock.calls[0]![0]);
		expect(message).toContain('[Text] unknown weight "heavy"');
		expect(message).toContain('Allowed values: medium, semibold, bold.');
	});

	it('null is no value and says nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Text text="x" weight={null as never} wrap={null as never} />);
		expect(warn).not.toHaveBeenCalled();
	});
});

describe('Text wrap', () => {
	it.each([
		['words', 'break-words'],
		['anywhere', 'break-all'],
		['never', 'whitespace-nowrap'],
	] as const)('wrap %s is %s', (wrap, cls) => {
		const { container } = render(<Text text="x" wrap={wrap} />);
		expect(run(container)).toHaveClass(cls);
	});

	it('has no wrap class by default: the browser behaviour of today', () => {
		const { container } = render(<Text text="x" />);
		expect(run(container).className).not.toMatch(/break-|whitespace-/);
	});

	it('an unknown wrap is reported once with the allowed values and applies no wrap', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<Text text="x" wrap={'all' as never} />);
		expect(run(container).className).not.toMatch(/break-|whitespace-|undefined|all/);
		expect(warn).toHaveBeenCalledTimes(1);
		const message = String(warn.mock.calls[0]![0]);
		expect(message).toContain('[Text] unknown wrap "all"');
		expect(message).toContain('Allowed values: words, anywhere, fit, never, preserve.');
	});

	it('with truncate a wrap is contradictory: reported, truncate wins and no wrap class is applied', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<Text text="a long sentence" truncate wrap="anywhere" />);
		const truncated = container.querySelector('.truncate') as HTMLElement;
		expect(truncated).not.toBeNull();
		expect(truncated.className).not.toMatch(/break-|whitespace-/);
		expect(error).toHaveBeenCalledTimes(1);
		const message = String(error.mock.calls[0]![0]);
		expect(message).toContain('[Text] wrap "anywhere" is ignored');
		expect(message).toContain('truncate');
	});

	it('truncate without a wrap says nothing about wrap', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Text text="a long sentence" truncate />);
		expect(error).not.toHaveBeenCalled();
	});
});

describe('Text as a command line (the machine CommandLine fork)', () => {
	it('mono + size lg + weight bold + wrap anywhere carries every class of the fork, and the default tone', () => {
		const { container } = render(<Text text="rm -rf /tmp/some/very/long/path" mono size="lg" weight="bold" wrap="anywhere" />);
		expect(run(container)).toHaveClass('font-mono', 'text-lg', 'font-bold', 'break-all', 'text-content');
	});
});

describe('Text under a Tooltip', () => {
	// The Tooltip points its single child at the card text with aria-describedby through cloneElement: a Text child must keep it.
	it('puts the Tooltip description on the run, so the tooltip text is its accessible description', () => {
		render(
			<Tooltip content="Why this value">
				<Text text="value" />
			</Tooltip>,
		);
		const run = screen.getByText('value');
		const describedBy = run.getAttribute('aria-describedby');
		expect(describedBy).toBeTruthy();
		const card = document.getElementById(describedBy!.split(' ')[0]!);
		expect(card).toHaveTextContent('Why this value');
	});

	it('has no aria-describedby of its own outside a Tooltip', () => {
		const { container } = render(<Text text="x" />);
		expect(run(container)).not.toHaveAttribute('aria-describedby');
	});
});
