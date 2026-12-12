import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Checkbox } from './Checkbox.js';

function renderInRow(props: Record<string, unknown>) {
	const onClick = vi.fn();
	const onKeyDown = vi.fn();
	render(
		<div data-testid="row" onClick={onClick} onKeyDown={onKeyDown}>
			<Checkbox aria-label="pick" onChange={() => undefined} {...props} />
		</div>,
	);
	return { onClick, onKeyDown, box: screen.getByRole('checkbox', { name: 'pick' }) };
}

describe('Checkbox isolate', () => {
	it('by default a click and a key reach the ancestor and nothing is wrapped', () => {
		const { onClick, onKeyDown, box } = renderInRow({});
		fireEvent.click(box);
		fireEvent.keyDown(box, { key: ' ' });
		expect(onClick).toHaveBeenCalledTimes(1);
		expect(onKeyDown).toHaveBeenCalledTimes(1);
		expect(screen.getByTestId('row').children).toHaveLength(1);
		expect(box.closest('[data-checkbox-isolate]')).toBeNull();
	});

	it('isolate stops the click and the key at the checkbox, and the box still toggles', () => {
		const onChange = vi.fn();
		const { onClick, onKeyDown, box } = renderInRow({ isolate: true, onChange });
		fireEvent.click(box);
		fireEvent.keyDown(box, { key: ' ' });
		expect(onClick).not.toHaveBeenCalled();
		expect(onKeyDown).not.toHaveBeenCalled();
		expect(onChange).toHaveBeenCalledTimes(1);
	});

	it('isolate wraps the box in a 1.75rem inline-flex centered non-shrinking span', () => {
		const { box } = renderInRow({ isolate: true });
		const wrapper = box.closest('[data-checkbox-isolate]');
		expect(wrapper).toHaveClass('inline-flex', 'items-center', 'shrink-0', 'h-7');
	});

	it('isolate also covers a click on the label', () => {
		const onClick = vi.fn();
		render(
			<div onClick={onClick}>
				<Checkbox label="Pick me" isolate onChange={() => undefined} />
			</div>,
		);
		fireEvent.click(screen.getByText('Pick me'));
		expect(onClick).not.toHaveBeenCalled();
	});

	it('tabIndex reaches the box and ref is the box element', () => {
		const ref = { current: null as HTMLButtonElement | null };
		renderInRow({ tabIndex: -1, ref });
		expect(screen.getByRole('checkbox', { name: 'pick' })).toHaveAttribute('tabindex', '-1');
		expect(ref.current).toBe(screen.getByRole('checkbox', { name: 'pick' }));
	});
});
