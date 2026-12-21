import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Dialog } from './Dialog.js';

function panelOf() {
	return screen.getByRole('dialog');
}

// Below the sm breakpoint (640px) the panel can take the whole screen; from sm up it is the usual centred panel.
describe('Dialog phoneFullScreen', () => {
	it('is off by default: padded backdrop, rounded panel, no full-height class', () => {
		render(<Dialog open title="T" onOpenChange={vi.fn()}>body</Dialog>);
		const backdrop = screen.getByTestId('dialog-backdrop');
		expect(backdrop.className.split(' ')).toContain('p-4');
		expect(panelOf().className.split(' ')).toContain('rounded-lg');
		expect(panelOf().className).not.toContain('max-sm:h-full');
	});

	it('on: full height and no backdrop padding below sm, square corners, padding and rounding back from sm up', () => {
		render(<Dialog open title="T" onOpenChange={vi.fn()} phoneFullScreen>body</Dialog>);
		const backdrop = screen.getByTestId('dialog-backdrop').className.split(' ');
		expect(backdrop).toContain('p-0');
		expect(backdrop).toContain('sm:p-4');
		expect(backdrop).not.toContain('p-4');
		const panel = panelOf().className.split(' ');
		expect(panel).toContain('max-sm:h-full');
		expect(panel).toContain('max-sm:max-w-none');
		expect(panel).toContain('rounded-none');
		expect(panel).toContain('sm:rounded-lg');
		expect(panel).not.toContain('rounded-lg');
	});

	it('false is the default look', () => {
		render(<Dialog open title="T" onOpenChange={vi.fn()} phoneFullScreen={false}>body</Dialog>);
		expect(screen.getByTestId('dialog-backdrop').className.split(' ')).toContain('p-4');
	});

	it('a value that is not true or false is reported and the default look stays', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Dialog open title="T" onOpenChange={vi.fn()} {...({ phoneFullScreen: 'yes' } as object)}>body</Dialog>);
		expect(warn).toHaveBeenCalledWith(expect.stringMatching(/\[Dialog\] phoneFullScreen expects true or false \(received string\)/));
		expect(screen.getByTestId('dialog-backdrop').className.split(' ')).toContain('p-4');
		expect(panelOf().className.split(' ')).toContain('rounded-lg');
	});
});

// A danger strip between the scrolling body and the footer: it stays visible while the body scrolls.
describe('Dialog alert', () => {
	it('draws the text in a role=alert strip after the scrolling body and before the footer', () => {
		render(<Dialog open title="T" onOpenChange={vi.fn()} alert="Saving failed: name taken" actions={<button>Save</button>}><input aria-label="Name" /></Dialog>);
		const strip = screen.getByRole('alert');
		expect(strip).toHaveTextContent('Saving failed: name taken');
		const body = screen.getByLabelText('Name').parentElement as HTMLElement;
		const footer = screen.getByRole('button', { name: 'Save' }).parentElement as HTMLElement;
		// Outside the scroll area, so it never scrolls away with the body.
		expect(body.contains(strip)).toBe(false);
		expect(body.className).toContain('overflow-y-auto');
		expect(body.compareDocumentPosition(strip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(strip.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	// The pair is measured in theme.test.ts (the danger chip tone: --color-danger on --color-danger-bg, light and dark).
	it('uses the danger pair that theme.test.ts guards', () => {
		render(<Dialog open title="T" onOpenChange={vi.fn()} alert="Oops">body</Dialog>);
		const classes = screen.getByRole('alert').className.split(' ');
		expect(classes).toContain('bg-danger-bg');
		expect(classes).toContain('text-danger');
	});

	it.each([undefined, ''])('%j draws nothing', value => {
		render(<Dialog open title="T" onOpenChange={vi.fn()} alert={value}>body</Dialog>);
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('null draws nothing and is not reported (no value)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Dialog open title="T" onOpenChange={vi.fn()} {...({ alert: null } as object)}>body</Dialog>);
		expect(screen.queryByRole('alert')).toBeNull();
		expect(warn).not.toHaveBeenCalled();
	});

	it.each([[42, 'number'], [{ a: 1 }, 'object'], [['x'], 'a list'], [true, 'boolean']])('%j is reported and draws nothing', (value, kind) => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Dialog open title="T" onOpenChange={vi.fn()} {...({ alert: value } as object)}>body</Dialog>);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining(`[Dialog] alert expects a text but received ${kind}`));
		expect(screen.queryByRole('alert')).toBeNull();
	});
});
