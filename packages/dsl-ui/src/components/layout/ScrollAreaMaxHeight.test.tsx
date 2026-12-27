import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScrollArea } from './split/ScrollArea.js';

afterEach(() => vi.restoreAllMocks());

describe('ScrollArea maxHeight', () => {
	it.each([
		['sm', 'max-h-40'],
		['md', 'max-h-64'],
		['lg', 'max-h-96'],
	] as const)('%s caps the height with %s and keeps scrolling vertically', (step, cls) => {
		const { container } = render(<ScrollArea maxHeight={step} data-testid="pane">content</ScrollArea>);
		const pane = container.firstElementChild as HTMLElement;
		expect(pane).toHaveClass(cls, 'overflow-y-auto', 'min-h-0');
	});

	it('has no cap by default: the pane grows with its content', () => {
		const pane = render(<ScrollArea>content</ScrollArea>).container.firstElementChild as HTMLElement;
		expect(pane.className).not.toMatch(/max-h-/);
	});

	it('reports a step it does not know and draws no cap', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const pane = render(<ScrollArea maxHeight={'huge' as unknown as 'sm'}>content</ScrollArea>).container.firstElementChild as HTMLElement;
		expect(pane.className).not.toMatch(/max-h-/);
		expect(warn.mock.calls.flat().join(' ')).toContain('unknown maxHeight "huge"');
	});

	it('reports maxHeight together with fill and lets fill win', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const pane = render(<ScrollArea maxHeight="sm" fill>content</ScrollArea>).container.firstElementChild as HTMLElement;
		expect(pane.className).not.toMatch(/max-h-/);
		expect(warn.mock.calls.flat().join(' ')).toContain('[ScrollArea] maxHeight and fill together');
	});
});
