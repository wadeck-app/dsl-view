import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Dialog } from './Dialog.js';
import { Drawer } from './Drawer.js';

// The bars of a modal take little room, and the close button is a square icon sitting near the corner (a rectangular ghost button far from it looked wrong).
describe('Dialog chrome', () => {
	it('closes with a square icon button, 26px, not a rectangular text button', () => {
		render(<Dialog open title="T" onOpenChange={vi.fn()} actions={<button>Close</button>}>body</Dialog>);
		const close = screen.getByRole('button', { name: 'Close dialog' });
		expect(close.className).toContain('h-[calc(var(--leading-xs,1rem)+0.625rem)]');
		expect(close.className).toContain('w-[calc(var(--leading-xs,1rem)+0.625rem)]');
	});

	it('has a compact header and footer (px-4 py-2.5 / py-3), body aligned with the title', () => {
		render(<Dialog open title="T" onOpenChange={vi.fn()} actions={<button>Close</button>}>body</Dialog>);
		const header = screen.getByRole('heading', { name: 'T' }).parentElement as HTMLElement;
		expect(header.className).toContain('px-4');
		expect(header.className).toContain('py-2.5');
		const footer = screen.getByRole('button', { name: 'Close' }).parentElement as HTMLElement;
		expect(footer.className).toContain('px-4');
		expect(footer.className).toContain('py-3');
		expect((screen.getByText('body') as HTMLElement).className).toContain('px-4');
	});
});

// Several long buttons on a narrow dialog wrap whole onto a second line instead of running out of the footer.
describe('Dialog footer', () => {
	it('wraps its buttons', () => {
		render(<Dialog open title="T" onOpenChange={vi.fn()} actions={<button>Close</button>}>body</Dialog>);
		const footer = screen.getByRole('button', { name: 'Close' }).parentElement as HTMLElement;
		expect(footer.className).toContain('flex-wrap');
	});
});

describe('Drawer chrome', () => {
	it('uses the same square close button and compact bars', () => {
		render(<Drawer open onClose={vi.fn()} title="T" footer={<button>Done</button>}>body</Drawer>);
		const close = screen.getByRole('button', { name: 'Close drawer' });
		expect(close.className).toContain('w-[calc(var(--leading-xs,1rem)+0.625rem)]');
		const header = screen.getByRole('heading', { name: 'T' }).parentElement as HTMLElement;
		expect(header.className).toContain('px-4');
		expect(header.className).toContain('py-2.5');
	});
});
