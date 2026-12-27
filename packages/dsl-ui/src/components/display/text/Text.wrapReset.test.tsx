import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Text } from './Text.js';

const run = (container: HTMLElement): HTMLElement => container.firstElementChild as HTMLElement;

describe('Text wrap resets an inherited no-wrap', () => {
	// A row drawn by a button (ListRow, a chip) sets white-space: nowrap on itself and every child inherits it: a run that asks for a wrap must win.
	it.each([['words'], ['anywhere'], ['fit']] as const)('wrap "%s" carries whitespace-normal', (wrap) => {
		const { container } = render(<Text text="a long description that has to wrap" wrap={wrap} />);
		expect(run(container)).toHaveClass('whitespace-normal');
	});

	it('wrap "never" and "preserve" keep their own white-space', () => {
		const never = render(<Text text="one line" wrap="never" />);
		expect(run(never.container)).toHaveClass('whitespace-nowrap');
		expect(run(never.container)).not.toHaveClass('whitespace-normal');
		const preserve = render(<Text text="a\nb" wrap="preserve" />);
		expect(run(preserve.container)).toHaveClass('whitespace-pre-wrap');
		expect(run(preserve.container)).not.toHaveClass('whitespace-normal');
	});

	it('a run with no wrap carries no white-space class', () => {
		const { container } = render(<Text text="plain" />);
		expect(run(container).className).not.toMatch(/whitespace-/);
	});
});
