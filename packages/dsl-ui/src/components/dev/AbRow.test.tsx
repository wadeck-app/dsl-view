import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AbRow } from './AbRow.js';
import type { AbTest } from './abTypes.js';

function testWith(count: number, value = 'o0', onSelect: (id: string) => void = () => {}): AbTest {
	return {
		id: 'row',
		label: 'Row test',
		summary: value,
		value,
		options: Array.from({ length: count }, (_, i) => ({ id: `o${i}`, label: `Option ${i}`, title: `Hint ${i}` })),
		onSelect,
	};
}

const group = () => screen.getByRole('group', { name: 'Row test' });

describe('AbRow', () => {
	it('marks only the current option, in class and in aria-pressed', () => {
		render(<AbRow test={testWith(3, 'o1')} onHide={() => {}} />);
		const buttons = within(group()).getAllByRole('button');
		expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false']);
		expect(buttons.map((b) => b.className.includes('bg-primary-solid'))).toEqual([false, true, false]);
	});

	it('selects an option by its id and hides the test with the eye button', () => {
		const onSelect = vi.fn();
		const onHide = vi.fn();
		render(<AbRow test={testWith(3, 'o0', onSelect)} onHide={onHide} />);
		fireEvent.click(screen.getByRole('button', { name: 'Option 2' }));
		expect(onSelect).toHaveBeenCalledWith('o2');
		fireEvent.click(screen.getByRole('button', { name: 'Hide Row test' }));
		expect(onHide).toHaveBeenCalledTimes(1);
	});

	it('gives the hint of each option as its description, not as a native title', () => {
		render(<AbRow test={testWith(2)} onHide={() => {}} />);
		const option = screen.getByRole('button', { name: 'Option 1' });
		expect(option).not.toHaveAttribute('title');
		expect(option).toHaveAccessibleDescription('Hint 1');
	});

	it.each([1, 3, 4, 10, 11, 14, 25])('keeps %i options on one line that scrolls sideways, never wrapped', (options) => {
		render(<AbRow test={testWith(options)} onHide={() => {}} />);
		const classes = group().className.split(' ');
		expect(classes).toContain('flex');
		expect(classes).toContain('overflow-x-auto');
		expect(classes).not.toContain('flex-wrap');
		expect(classes).not.toContain('grid');
		// No column count to cap: the old grid wrapped the 11th option alone onto a second line.
		expect(group().style.gridTemplateColumns).toBe('');
	});

	it.each([1, 11, 14])('gives each of %i cells its natural width (never shrunk, so none is cut inside the scroller)', (options) => {
		render(<AbRow test={testWith(options)} onHide={() => {}} />);
		const buttons = within(group()).getAllByRole('button');
		expect(buttons).toHaveLength(options);
		for (const b of buttons) {
			// The Tooltip anchor is the flex child of the scroller: it carries the sizing; the button fills it.
			expect(b.parentElement!.parentElement).toBe(group());
			const anchor = b.parentElement!.className.split(' ');
			expect(anchor).toContain('shrink-0');
			expect(anchor).toContain('min-w-14');
			const classes = b.className.split(' ');
			expect(classes).toContain('whitespace-nowrap');
			expect(classes).toContain('flex-1');
			expect(classes).not.toContain('shrink-0');
		}
	});

	it.each([
		[2, false],
		[3, false],
		[4, true],
		[11, true],
	])('with %i options the cells %s fill the spare width of the row', (options, grows) => {
		render(<AbRow test={testWith(options)} onHide={() => {}} />);
		for (const b of within(group()).getAllByRole('button')) {
			expect(b.parentElement!.className.split(' ').includes('grow')).toBe(grows);
		}
	});

	it('draws the label at text-xs and the options at text-sm with a 32px-tall target', () => {
		render(<AbRow test={testWith(2)} onHide={() => {}} />);
		const label = screen.getByText('Row test').parentElement!.parentElement!;
		expect(label.className).toContain('text-xs');
		expect(label.className).not.toContain('text-[10px]');
		for (const b of within(group()).getAllByRole('button')) {
			expect(b.className).toContain('text-sm');
			expect(b.className).toContain('py-1.5');
		}
	});

	it('describes each option by its hint without changing its name, and has no native title', () => {
		render(<AbRow test={testWith(2)} onHide={() => {}} />);
		const second = screen.getByRole('button', { name: 'Option 1' });
		expect(second).toHaveAccessibleName('Option 1');
		expect(second).toHaveAccessibleDescription('Hint 1');
		expect(second).not.toHaveAttribute('title');
		// Explicit reference to the hint.
		const describedBy = second.getAttribute('aria-describedby');
		expect(describedBy).toBeTruthy();
		expect(document.getElementById(describedBy!)).toHaveTextContent('Hint 1');
		expect(screen.getByRole('button', { name: 'Option 0' })).toHaveAccessibleDescription('Hint 0');
	});

	describe('hint tooltip', () => {
		it('has no onHint prop any more: hovering an option opens the Tooltip card, not a callback', () => {
			vi.useFakeTimers();
			render(<AbRow test={testWith(3)} onHide={() => {}} />);
			const anchor = screen.getByRole('button', { name: 'Option 2' }).parentElement!;
			fireEvent.pointerEnter(anchor, { pointerType: 'mouse' });
			act(() => {
				vi.advanceTimersByTime(300);
			});
			expect(screen.getByTestId('tooltip-card')).toHaveTextContent('Hint 2');
			fireEvent.pointerLeave(anchor);
			expect(screen.queryByTestId('tooltip-card')).not.toBeInTheDocument();
		});

		it('opens the card on keyboard focus and closes it on blur', () => {
			render(<AbRow test={testWith(3)} onHide={() => {}} />);
			const button = screen.getByRole('button', { name: 'Option 1' });
			act(() => button.focus());
			expect(screen.getByTestId('tooltip-card')).toHaveTextContent('Hint 1');
			act(() => button.blur());
			expect(screen.queryByTestId('tooltip-card')).not.toBeInTheDocument();
		});

		it('keeps the sr-only description as the only accessible description (the Tooltip adds none)', () => {
			render(<AbRow test={testWith(2)} onHide={() => {}} />);
			const option = screen.getByRole('button', { name: 'Option 1' });
			expect(option.getAttribute('aria-describedby')!.split(' ')).toHaveLength(1);
			expect(option).toHaveAccessibleDescription('Hint 1');
			// Only the label and hide tooltips describe their triggers; none repeats the option hint.
			expect(screen.getAllByRole('tooltip').map((t) => t.textContent)).not.toContain('Hint 1');
		});

		it('wraps an action button in a Tooltip with its title, and keeps its description single', () => {
			const test: AbTest = { ...testWith(2), actions: [{ id: 'reset', label: 'Reset', title: 'Reset the scenario', onClick: () => {} }] };
			render(<AbRow test={test} onHide={() => {}} />);
			const action = screen.getByRole('button', { name: 'Reset' });
			expect(action).toHaveAccessibleDescription('Reset the scenario');
			act(() => action.focus());
			expect(screen.getByTestId('tooltip-card')).toHaveTextContent('Reset the scenario');
		});
	});

	describe('scrolling the chosen option into view', () => {
		afterEach(() => {
			delete (HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView;
		});
		const stubScroll = () => {
			const spy = vi.fn();
			(HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView = spy;
			return spy;
		};

		it('scrolls the chosen option, and only it, with nearest alignment when the row mounts', () => {
			const spy = stubScroll();
			render(<AbRow test={testWith(11, 'o9')} onHide={() => {}} />);
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy).toHaveBeenCalledWith({ block: 'nearest', inline: 'nearest' });
			expect(spy.mock.contexts[0]).toBe(screen.getByRole('button', { name: 'Option 9' }));
		});

		it('scrolls again when the choice changes, to the new option', () => {
			const spy = stubScroll();
			const { rerender } = render(<AbRow test={testWith(11, 'o0')} onHide={() => {}} />);
			rerender(<AbRow test={testWith(11, 'o10')} onHide={() => {}} />);
			expect(spy).toHaveBeenCalledTimes(2);
			expect(spy.mock.contexts[1]).toBe(screen.getByRole('button', { name: 'Option 10' }));
		});

		it('does not scroll on a re-render that keeps the choice', () => {
			const spy = stubScroll();
			const { rerender } = render(<AbRow test={testWith(11, 'o3')} onHide={() => {}} />);
			rerender(<AbRow test={testWith(11, 'o3')} onHide={() => {}} />);
			expect(spy).toHaveBeenCalledTimes(1);
		});

		it('waits for the dock to be unfolded (a hidden dock has no layout), then scrolls', () => {
			const spy = stubScroll();
			const { rerender } = render(<AbRow test={testWith(11, 'o8')} onHide={() => {}} folded />);
			expect(spy).not.toHaveBeenCalled();
			rerender(<AbRow test={testWith(11, 'o8')} onHide={() => {}} folded={false} />);
			expect(spy).toHaveBeenCalledTimes(1);
		});

		it('reveals the chosen option again when the row is resized, and stops observing on unmount', () => {
			const spy = stubScroll();
			let callback: () => void = () => {};
			const disconnect = vi.fn();
			const observed: Element[] = [];
			vi.stubGlobal(
				'ResizeObserver',
				class {
					constructor(cb: () => void) {
						callback = cb;
					}
					observe(el: Element): void {
						observed.push(el);
					}
					disconnect(): void {
						disconnect();
					}
				}
			);
			const { unmount } = render(<AbRow test={testWith(11, 'o9')} onHide={() => {}} />);
			expect(observed).toEqual([group(), screen.getByRole("button", { name: "Option 9" })]);
			expect(spy).toHaveBeenCalledTimes(1);
			act(() => callback());
			expect(spy).toHaveBeenCalledTimes(2);
			expect(spy.mock.contexts[1]).toBe(screen.getByRole('button', { name: 'Option 9' }));
			unmount();
			expect(disconnect).toHaveBeenCalledTimes(1);
		});

		it('brings the chosen option back when the pointer leaves a row the user scrolled away, not before', () => {
			const spy = stubScroll();
			render(<AbRow test={testWith(11, 'o9')} onHide={() => {}} />);
			expect(spy).toHaveBeenCalledTimes(1);
			// Hovering inside the row (the user is looking around) never fights the scroll position.
			fireEvent.mouseEnter(group());
			fireEvent.mouseEnter(screen.getByRole('button', { name: 'Option 2' }));
			fireEvent.scroll(group());
			expect(spy).toHaveBeenCalledTimes(1);
			fireEvent.mouseLeave(group());
			expect(spy).toHaveBeenCalledTimes(2);
			expect(spy.mock.contexts[1]).toBe(screen.getByRole('button', { name: 'Option 9' }));
		});

		it('does not bring the option back while the keyboard focus is inside the row', () => {
			const spy = stubScroll();
			render(<AbRow test={testWith(11, 'o9')} onHide={() => {}} />);
			act(() => screen.getByRole('button', { name: 'Option 2' }).focus());
			fireEvent.mouseLeave(group());
			expect(spy).toHaveBeenCalledTimes(1);
		});

		it('does not fail where scrollIntoView does not exist', () => {
			expect((HTMLElement.prototype as { scrollIntoView?: unknown }).scrollIntoView).toBeUndefined();
			render(<AbRow test={testWith(3, 'o1')} onHide={() => {}} />);
			expect(screen.getByRole('button', { name: 'Option 1' })).toHaveAttribute('aria-pressed', 'true');
		});
	});

	it('shares the dock tracks with the other rows and shows the full label in a Tooltip', () => {
		render(<AbRow test={testWith(2)} onHide={() => {}} />);
		const row = group().parentElement!;
		expect(row.style.gridTemplateColumns).toBe('subgrid');
		expect(row.style.gridColumn).toBe('1 / -1');
		const text = screen.getByText('Row test');
		expect(text.closest('[title]')).toBeNull();
		// The wrapper is the Tooltip: its card, opened by the keyboard focus on the wrapped text, holds the whole label.
		act(() => screen.getByRole('button', { name: 'Hide Row test' }).focus());
		expect(screen.getByTestId('tooltip-card')).toHaveTextContent('Hide the "Row test" test.');
	});
});
