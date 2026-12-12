import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Popover } from './Popover.js';

afterEach(() => {
	vi.restoreAllMocks();
});

const panel = (props: Partial<React.ComponentProps<typeof Popover>>) => {
	render(
		<Popover trigger={<button>Open</button>} open ariaLabel="Panel" {...props}>
			<p>content</p>
		</Popover>
	);
	return screen.getByTestId('popover-content');
};

describe('Popover size', () => {
	it('has the default padding and no fixed width or height', () => {
		const content = panel({});
		expect(content.className).toContain('p-4');
		expect(content.className).not.toMatch(/\bw-/);
		expect(content.className).not.toContain('max-h-');
	});

	it.each([
		['sm', 'w-72'],
		['lg', 'w-[min(520px,calc(100vw-1.5rem))]'],
		['viewport', 'w-[calc(100vw-1rem)]'],
	] as const)('width %s sets the width of the panel', (width, expected) => {
		expect(panel({ width }).className).toContain(expected);
	});

	it('maxHeight screen caps the panel under the window and scrolls its content', () => {
		const content = panel({ maxHeight: 'screen' });
		expect(content.className).toContain('max-h-[calc(100vh-12rem)]');
		expect(content.className).toContain('overflow-y-auto');
	});

	it('padded "sm" pads with half the default', () => {
		const content = panel({ padded: 'sm' });
		expect(content.className).toContain('p-2');
		expect(content.className).not.toContain('p-4');
	});

	it('padded false has no padding', () => {
		const content = panel({ padded: false });
		expect(content.className).not.toMatch(/\bp-[24]\b/);
	});

	it('an unknown width is reported and ignored', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const content = panel({ width: 'huge' as never });
		expect(content.className).not.toMatch(/\bw-/);
		expect(warn.mock.calls.flat().join(' ')).toContain('Popover');
	});
});
