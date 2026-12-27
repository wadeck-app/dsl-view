import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Card } from './Card.js';

const VALUES = ['viewport', 'viewport-3/4', 'viewport-1/2'] as const;

const root = (container: HTMLElement) => container.firstElementChild as HTMLElement;
const body = (container: HTMLElement) => container.querySelector('[data-testid="child"]')!.parentElement as HTMLElement;
const header = (container: HTMLElement) => container.querySelector('[data-testid="head"]')!.parentElement as HTMLElement;
const footer = (container: HTMLElement) => container.querySelector('[data-testid="foot"]')!.parentElement as HTMLElement;

const full = (maxHeight?: string) => (
	<Card maxHeight={maxHeight as never} header={<h2 data-testid="head">H</h2>} footer={<p data-testid="foot">F</p>}>
		<p data-testid="child">a</p>
	</Card>
);

// A long step rail in a sticky Card: the card is capped and ONLY its body scrolls, so header and footer stay visible.
describe('Card maxHeight', () => {
	it.each(VALUES)('%s: the card is a flex column and the body is the one scroll container', value => {
		const { container } = render(full(value));

		expect(root(container)).toHaveClass('flex', 'flex-col');
		expect(body(container)).toHaveClass('overflow-y-auto', 'min-h-0');
		expect(root(container)).not.toHaveClass('overflow-y-auto');
		expect(header(container)).not.toHaveClass('overflow-y-auto');
		expect(footer(container)).not.toHaveClass('overflow-y-auto');
	});

	it.each(VALUES)('%s: header and footer keep their height instead of being squeezed', value => {
		const { container } = render(full(value));

		expect(header(container)).toHaveClass('shrink-0');
		expect(footer(container)).toHaveClass('shrink-0');
	});

	it('each value caps the card differently', () => {
		const caps = VALUES.map(value => {
			const { container, unmount } = render(full(value));
			const cap = root(container).className;
			unmount();
			return cap;
		});

		expect(new Set(caps).size).toBe(3);
	});

	it('the three values are ordered: 3/4 and 1/2 name their fraction', () => {
		const { container: c34 } = render(full('viewport-3/4'));
		const { container: c12 } = render(full('viewport-1/2'));

		expect(root(c34).className).toContain('75');
		expect(root(c12).className).toContain('50');
	});

	it('with sticky, the cap counts the room under the shell bar and its sub-bar', () => {
		const { container } = render(<Card sticky maxHeight="viewport"><p>a</p></Card>);

		expect(root(container).className).toContain('--app-shell-bar-height');
		expect(root(container).className).toContain('--app-shell-subbar-height');
	});

	it('without sticky, the cap is plain viewport height: no shell variable', () => {
		const { container } = render(<Card maxHeight="viewport"><p>a</p></Card>);

		expect(root(container).className).not.toContain('--app-shell');
	});

	it('works with the other layout props: fill and padding none keep a scrolling body', () => {
		const { container } = render(<Card maxHeight="viewport-1/2" padding="none" fill><p data-testid="child">a</p></Card>);

		expect(body(container)).toHaveClass('overflow-y-auto', 'min-h-0', 'flex-1');
	});

	it('without the prop nothing changes: no flex column, no scroll container', () => {
		const { container } = render(full());

		expect(root(container)).not.toHaveClass('flex');
		expect(body(container)).not.toHaveClass('overflow-y-auto');
		expect(header(container)).not.toHaveClass('shrink-0');
		expect(footer(container)).not.toHaveClass('shrink-0');
	});

	it.each([undefined, null])('%s means no value: no cap and no report', value => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<Card maxHeight={value as never}><p data-testid="child">a</p></Card>);

		expect(body(container)).not.toHaveClass('overflow-y-auto');
		expect(warn).not.toHaveBeenCalled();
	});

	it.each(['huge', '75vh', '', 3, true])('invalid value %j is reported once and applies no cap', value => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container, rerender } = render(<Card maxHeight={value as never}><p data-testid="child">a</p></Card>);
		rerender(<Card maxHeight={value as never}><p data-testid="child">a</p></Card>);

		expect(warn).toHaveBeenCalledTimes(1);
		const message = String(warn.mock.calls[0]?.[0]);
		expect(message).toContain('[Card]');
		expect(message).toContain('maxHeight');
		for (const allowed of VALUES) {
			expect(message).toContain(allowed);
		}
		expect(root(container)).not.toHaveClass('flex');
		expect(body(container)).not.toHaveClass('overflow-y-auto');
		// The card still renders its content.
		expect(body(container)).toHaveTextContent('a');
	});
});
