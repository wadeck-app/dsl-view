import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Checkbox } from './Checkbox.js';

describe('Checkbox', () => {
	it('renders a bare box when no label is given', () => {
		const { container } = render(<Checkbox />);
		expect(container.querySelector('label')).toBeNull();
		expect(screen.getByRole('checkbox')).toBeInTheDocument();
	});

	it('associates the label text with the input', () => {
		render(<Checkbox label="Remember me" />);
		expect(screen.getByLabelText('Remember me')).toBe(screen.getByRole('checkbox'));
	});

	it('toggles when the label text is clicked', () => {
		const onChange = vi.fn();
		render(<Checkbox label="Remember me" checked={false} onChange={onChange} />);
		fireEvent.click(screen.getByText('Remember me'));
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it('reports the new checked state in the event, in both directions', () => {
		const seen: boolean[] = [];
		const { rerender } = render(<Checkbox label="Remember me" checked={false} onChange={e => seen.push(e.target.checked)} />);
		fireEvent.click(screen.getByRole('checkbox'));
		rerender(<Checkbox label="Remember me" checked onChange={e => seen.push(e.target.checked)} />);
		fireEvent.click(screen.getByRole('checkbox'));
		expect(seen).toEqual([true, false]);
	});

	it('reflects the controlled checked prop', () => {
		const { rerender } = render(<Checkbox label="Remember me" checked={false} onChange={vi.fn()} />);
		expect(screen.getByRole('checkbox')).not.toBeChecked();
		rerender(<Checkbox label="Remember me" checked onChange={vi.fn()} />);
		expect(screen.getByRole('checkbox')).toBeChecked();
	});

	// userEvent follows the browser (a disabled control gets no click, not even through its label);
	// fireEvent.click would still activate it in jsdom.
	it('disabled blocks a click on the box and on the label text', async () => {
		const onChange = vi.fn();
		render(<Checkbox label="Remember me" checked={false} disabled onChange={onChange} />);
		const user = userEvent.setup();
		await user.click(screen.getByRole('checkbox'));
		await user.click(screen.getByText('Remember me'));
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByRole('checkbox')).toBeDisabled();
	});

	it('a consumer className is added to the box, not replacing its base styling', () => {
		render(<Checkbox className="ml-2" />);
		const classes = screen.getByRole('checkbox').parentElement!.className.split(' ');
		expect(classes).toContain('ml-2');
		expect(classes).toContain('relative');
	});

	// One icon per state, no CSS-drawn box: the Radix button is invisible on top, the icons follow its data-state by CSS.
	it('draws one icon per state: Square, SquareCheck (checked) and SquareMinus (mixed), all hidden from a screen reader', () => {
		render(<Checkbox />);
		const icons = Array.from(screen.getByRole('checkbox').parentElement!.querySelectorAll('svg'));
		expect(icons.map(i => i.getAttribute('class')!.match(/lucide-[a-z-]+/)![0])).toStrictEqual(['lucide-square', 'lucide-square-check', 'lucide-square-minus']);
		expect(icons.every(i => i.getAttribute('aria-hidden') === 'true')).toBe(true);
	});

	it('shows the icon of the state by CSS: Square unless checked or mixed, SquareCheck only when checked and not mixed, SquareMinus when mixed', () => {
		render(<Checkbox />);
		const [off, on, mixed] = Array.from(screen.getByRole('checkbox').parentElement!.querySelectorAll('svg'));
		expect(off).toHaveClass('block', 'peer-data-[state=checked]:hidden', 'peer-data-[state=indeterminate]:hidden');
		expect(on).toHaveClass('hidden', 'peer-data-[state=checked]:block');
		expect(mixed).toHaveClass('hidden', 'peer-data-[state=indeterminate]:block');
	});

	it('is a 20px box (the line height of the label text); the button covers it and reaches 2px further on every side (24x24px hit area, layout unchanged)', () => {
		render(<Checkbox />);
		const box = screen.getByRole('checkbox').parentElement!;
		expect(box).toHaveClass('h-5', 'w-5');
		expect(screen.getByRole('checkbox')).toHaveClass('absolute', '-inset-0.5', 'h-6', 'w-6', 'opacity-0');
	});

	it('the labelled row is at least 24px tall to hit, with no visible change: padding cancelled by a negative margin', () => {
		render(<Checkbox label="Remember me" />);
		expect(screen.getByText('Remember me').parentElement).toHaveClass('py-0.5', '-my-0.5');
	});

	it('the unchecked box is drawn in the muted token, never a palette class', () => {
		render(<Checkbox />);
		const off = screen.getByRole('checkbox').parentElement!.querySelector('svg')!;
		expect(off).toHaveClass('text-muted');
		expect(off.getAttribute('class')).not.toMatch(/\b(?:text|border)-(?:slate|gray|zinc|neutral|stone)-/);
	});

	describe('indeterminate', () => {
		it('gives the checkbox the mixed state for assistive technology (aria-checked="mixed")', () => {
			render(<Checkbox label="All" checked={false} indeterminate />);
			const box = screen.getByRole('checkbox');
			expect(box).toHaveAttribute('aria-checked', 'mixed');
			expect(box).toBePartiallyChecked();
		});

		it('is off by default', () => {
			render(<Checkbox label="All" />);
			expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
		});

		it('follows the prop when it changes, in both directions', () => {
			const { rerender } = render(<Checkbox label="All" checked={false} indeterminate />);
			rerender(<Checkbox label="All" checked={false} indeterminate={false} />);
			expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
			rerender(<Checkbox label="All" checked={false} indeterminate />);
			expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'mixed');
		});

		it('only the boolean true switches it on: a YAML string must not half-apply it', () => {
			render(<Checkbox label="All" checked={false} indeterminate={'false' as unknown as boolean} />);
			expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'false');
		});

		it('is not leaked to the DOM as an attribute', () => {
			render(<Checkbox indeterminate />);
			expect(screen.getByRole('checkbox')).not.toHaveAttribute('indeterminate');
		});

		it('stays mixed after a click while the host still says mixed, and reports the click as checked', () => {
			const seen: boolean[] = [];
			render(<Checkbox label="All" checked={false} indeterminate onChange={e => seen.push(e.target.checked)} />);
			fireEvent.click(screen.getByRole('checkbox'));
			expect(seen).toEqual([true]);
			expect(screen.getByRole('checkbox')).toHaveAttribute('aria-checked', 'mixed');
		});

		it('still forwards the ref (object and callback)', () => {
			const objectRef = React.createRef<HTMLButtonElement>();
			const seen: Array<HTMLButtonElement | null> = [];
			render(<><Checkbox label="a" indeterminate ref={objectRef} /><Checkbox label="b" indeterminate ref={el => { seen.push(el); }} /></>);
			expect(objectRef.current).toBe(screen.getByLabelText('a'));
			expect(seen[0]).toBe(screen.getByLabelText('b'));
		});
	});

	it('draws the focus ring on its own element, on keyboard focus only', () => {
		render(<Checkbox />);
		const ring = screen.getByRole('checkbox').parentElement!.lastElementChild!;
		expect(ring).toHaveClass('peer-focus-visible:ring-2');
		expect(ring).toHaveAttribute('aria-hidden', 'true');
	});

	it('dims the icons when disabled', () => {
		render(<Checkbox disabled />);
		for (const icon of Array.from(screen.getByRole('checkbox').parentElement!.querySelectorAll('svg'))) {
			expect(icon).toHaveClass('peer-disabled:opacity-50');
		}
	});

	it('passes aria and data attributes through to the button', () => {
		render(<Checkbox aria-label="Accept terms" aria-describedby="hint" data-testid="t" />);
		const box = screen.getByRole('checkbox', { name: 'Accept terms' });
		expect(box).toHaveAttribute('aria-describedby', 'hint');
		expect(box).toHaveAttribute('data-testid', 't');
	});

	// Radix renders a hidden input only inside a form: that input carries name, value, required and the checked state to the submit.
	describe('in a native form', () => {
		const submitted = (form: HTMLFormElement): Array<[string, string]> => {
			const pairs: Array<[string, string]> = [];
			new FormData(form).forEach((value, key) => pairs.push([key, String(value)]));
			return pairs;
		};

		it('submits name=value when checked, nothing when unchecked', () => {
			const { container, rerender } = render(<form><Checkbox name="terms" value="yes" checked onChange={vi.fn()} aria-label="Accept" /></form>);
			const form = container.querySelector('form')!;
			expect(submitted(form)).toEqual([['terms', 'yes']]);
			rerender(<form><Checkbox name="terms" value="yes" checked={false} onChange={vi.fn()} aria-label="Accept" /></form>);
			expect(submitted(form)).toEqual([]);
		});

		it('a click then submits the value (uncontrolled)', () => {
			const { container } = render(<form><Checkbox name="terms" value="yes" aria-label="Accept" /></form>);
			fireEvent.click(screen.getByRole('checkbox'));
			expect(submitted(container.querySelector('form')!)).toEqual([['terms', 'yes']]);
		});

		it('required reaches the hidden input, so the form is invalid while unchecked', () => {
			const { container } = render(<form><Checkbox name="terms" required aria-label="Accept" /></form>);
			expect(container.querySelector('form')!.checkValidity()).toBe(false);
			fireEvent.click(screen.getByRole('checkbox'));
			expect(container.querySelector('form')!.checkValidity()).toBe(true);
		});

		it('the form attribute links a box outside the form', () => {
			const { container } = render(<><form id="f" /><Checkbox name="terms" form="f" checked onChange={vi.fn()} aria-label="Accept" /></>);
			expect(submitted(container.querySelector('form')!)).toEqual([['terms', 'on']]);
		});
	});

	it('Space toggles the box', async () => {
		const seen: boolean[] = [];
		render(<Checkbox label="x" checked={false} onChange={e => seen.push(e.target.checked)} />);
		await userEvent.setup().tab();
		await userEvent.keyboard(' ');
		expect(seen).toEqual([true]);
	});

	it('an uncontrolled box toggles by itself and starts from defaultChecked', () => {
		render(<Checkbox label="x" defaultChecked />);
		expect(screen.getByRole('checkbox')).toBeChecked();
		fireEvent.click(screen.getByRole('checkbox'));
		expect(screen.getByRole('checkbox')).not.toBeChecked();
	});

	it('a controlled box does not change until the host does', () => {
		render(<Checkbox label="x" checked={false} onChange={vi.fn()} />);
		fireEvent.click(screen.getByRole('checkbox'));
		expect(screen.getByRole('checkbox')).not.toBeChecked();
	});

	it('forwards the ref to the button', () => {
		const ref = React.createRef<HTMLButtonElement>();
		render(<Checkbox label="x" ref={ref} />);
		expect(ref.current).toBe(screen.getByRole('checkbox'));
	});
});
