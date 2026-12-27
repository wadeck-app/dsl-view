// A host with a CSP `style-src 'self'` blocks every <style> element a dependency injects. The modals of dsl-ui lock the page scroll through the CSSOM
// (their own `ModalBackdrop`), not through react-remove-scroll (which inserts a <style> as soon as a Radix modal is open). Each test here fails if that
// regresses, and the ones on focus and aria-hidden hold what Radix keeps doing without its overlay.
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ImageGallery } from '../display/images/ImageGallery.js';
import { ConfirmDialog } from './ConfirmDialog.js';
import { Dialog } from './Dialog.js';
import { Drawer } from './Drawer.js';

const styleElements = () => document.querySelectorAll('style').length;

beforeEach(() => {
	document.body.style.overflow = '';
	document.body.style.paddingRight = '';
});

afterEach(() => {
	document.querySelectorAll('style').forEach(node => node.remove());
});

describe('an open modal inserts no <style> element and locks the page scroll through the CSSOM', () => {
	it('Dialog', () => {
		const before = styleElements();
		const { unmount } = render(<Dialog title="Edit" open>body</Dialog>);
		expect(styleElements()).toBe(before);
		expect(document.body.style.overflow).toBe('hidden');
		unmount();
		expect(document.body.style.overflow).toBe('');
	});

	it('Drawer: locked while open, released as it slides out, no <style>', () => {
		const before = styleElements();
		const { rerender, unmount } = render(<Drawer open title="Panel" onClose={() => {}}>body</Drawer>);
		expect(styleElements()).toBe(before);
		expect(document.body.style.overflow).toBe('hidden');
		rerender(<Drawer open={false} title="Panel" onClose={() => {}}>body</Drawer>);
		expect(document.body.style.overflow).toBe('');
		unmount();
	});

	it('ConfirmDialog', () => {
		const before = styleElements();
		const { unmount } = render(<ConfirmDialog open title="Delete?" message="This cannot be undone." onOpenChange={() => {}} onConfirm={() => {}} />);
		expect(styleElements()).toBe(before);
		expect(document.body.style.overflow).toBe('hidden');
		unmount();
		expect(document.body.style.overflow).toBe('');
	});

	it('the image lightbox', () => {
		const before = styleElements();
		render(<ImageGallery label="Photos" items={[{ src: '/a.png', alt: 'A' }, { src: '/b.png', alt: 'B' }]} />);
		fireEvent.click(screen.getAllByRole('button')[0]);
		expect(screen.getByTestId('image-lightbox-backdrop')).toBeTruthy();
		expect(styleElements()).toBe(before);
		expect(document.body.style.overflow).toBe('hidden');
	});

	it('nested modals share the lock: the page scrolls again only when the last one closes, with its own overflow restored', () => {
		document.body.style.overflow = 'auto';
		const outer = render(<Dialog title="Outer" open>x</Dialog>);
		const inner = render(<Dialog title="Inner" open>y</Dialog>);
		expect(document.body.style.overflow).toBe('hidden');
		inner.unmount();
		expect(document.body.style.overflow).toBe('hidden');
		outer.unmount();
		expect(document.body.style.overflow).toBe('auto');
	});
});

describe('what Radix keeps doing without its overlay', () => {
	function Harness() {
		const [open, setOpen] = useState(false);
		return (
			<>
				<button type="button" onClick={() => setOpen(true)}>Open</button>
				<p>Page behind</p>
				<Dialog title="Edit" open={open} onOpenChange={setOpen} actions={<button type="button">Save</button>}>
					<input aria-label="Name" />
				</Dialog>
			</>
		);
	}

	it('hides the page behind from assistive tech while open (aria-hidden), and shows it again after', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		expect(screen.getByText('Page behind').closest('[aria-hidden="true"]')).not.toBeNull();
		await user.keyboard('{Escape}');
		expect(screen.getByText('Page behind').closest('[aria-hidden="true"]')).toBeNull();
	});

	it('traps Tab inside the dialog (it wraps from the last control to the first) and keeps focus there', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		const dialog = screen.getByRole('dialog');
		const stops = () => Array.from(dialog.querySelectorAll<HTMLElement>("button, input")).filter(node => node.tabIndex !== -1);
		for (let i = 0; i < stops().length * 2 + 1; i += 1) {
			await user.tab();
			expect(dialog.contains(document.activeElement)).toBe(true);
		}
		await user.tab({ shift: true });
		expect(dialog.contains(document.activeElement)).toBe(true);
	});

	it('Escape closes it and focus returns to the button that opened it', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		const opener = screen.getByRole('button', { name: 'Open' });
		await user.click(opener);
		expect(screen.getByRole('dialog')).toBeTruthy();
		await user.keyboard('{Escape}');
		expect(screen.queryByRole('dialog')).toBeNull();
		expect(document.activeElement).toBe(opener);
	});

	it('a press on the backdrop closes it', async () => {
		const user = userEvent.setup();
		render(<Harness />);
		await user.click(screen.getByRole('button', { name: 'Open' }));
		await user.click(screen.getByTestId('dialog-backdrop'));
		expect(screen.queryByRole('dialog')).toBeNull();
	});
});
