import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { SegmentedControl } from './SegmentedControl.js';

/*
 * One choice among two to five, drawn as one joined bar (a priority "After current step" / "Interrupt now", a mode). Radio semantics: the group is
 * named, one radio is checked, the arrow keys move the choice, and only the checked one is a tab stop.
 */

const OPTIONS = [
	{ value: 'after', label: 'After current step' },
	{ value: 'now', label: 'Interrupt now' },
	{ value: 'later', label: 'Later' },
];

beforeEach(() => resetReportedMessages());

function reports(run: () => void): string[] {
	const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	run();
	const messages = [...error.mock.calls, ...warn.mock.calls].map(call => String(call[0]));
	error.mockRestore();
	warn.mockRestore();
	return messages;
}

describe('semantics', () => {
	it('is a named radio group with one checked radio', () => {
		render(<SegmentedControl ariaLabel="Priority" options={OPTIONS} value="now" onChange={() => {}} />);
		expect(screen.getByRole('radiogroup', { name: 'Priority' })).toBeInTheDocument();
		expect(screen.getAllByRole('radio')).toHaveLength(3);
		expect(screen.getByRole('radio', { name: 'Interrupt now' })).toHaveAttribute('aria-checked', 'true');
		expect(screen.getByRole('radio', { name: 'Later' })).toHaveAttribute('aria-checked', 'false');
	});

	it('makes only the checked radio a tab stop', () => {
		render(<SegmentedControl ariaLabel="Priority" options={OPTIONS} value="now" onChange={() => {}} />);
		expect(screen.getByRole('radio', { name: 'Interrupt now' })).toHaveAttribute('tabindex', '0');
		expect(screen.getByRole('radio', { name: 'After current step' })).toHaveAttribute('tabindex', '-1');
	});

	it('makes the first radio the tab stop when no value matches', () => {
		const messages = reports(() => render(<SegmentedControl ariaLabel="Priority" options={OPTIONS} value="gone" onChange={() => {}} />));
		expect(screen.getByRole('radio', { name: 'After current step' })).toHaveAttribute('tabindex', '0');
		expect(messages.some(m => m.includes('[SegmentedControl]') && m.includes('"gone"'))).toBe(true);
	});
});

describe('choosing', () => {
	it('calls back with the value of the clicked option', () => {
		const onChange = vi.fn();
		render(<SegmentedControl ariaLabel="Priority" options={OPTIONS} value="after" onChange={onChange} />);
		fireEvent.click(screen.getByRole('radio', { name: 'Later' }));
		expect(onChange).toHaveBeenCalledWith('later');
	});

	it('moves the choice with the arrow keys (wrapping) and Home / End', () => {
		const onChange = vi.fn();
		render(<SegmentedControl ariaLabel="Priority" options={OPTIONS} value="later" onChange={onChange} />);
		const checked = screen.getByRole('radio', { name: 'Later' });
		fireEvent.keyDown(checked, { key: 'ArrowRight' });
		expect(onChange).toHaveBeenLastCalledWith('after');
		fireEvent.keyDown(checked, { key: 'ArrowLeft' });
		expect(onChange).toHaveBeenLastCalledWith('now');
		fireEvent.keyDown(checked, { key: 'Home' });
		expect(onChange).toHaveBeenLastCalledWith('after');
		fireEvent.keyDown(checked, { key: 'End' });
		expect(onChange).toHaveBeenLastCalledWith('later');
	});

	it('does nothing when disabled', () => {
		const onChange = vi.fn();
		render(<SegmentedControl ariaLabel="Priority" options={OPTIONS} value="after" onChange={onChange} disabled />);
		fireEvent.click(screen.getByRole('radio', { name: 'Later' }));
		expect(onChange).not.toHaveBeenCalled();
		expect(screen.getByRole('radio', { name: 'Later' })).toBeDisabled();
	});
});

describe('the look', () => {
	it('draws the checked one filled and the others as outlines, joined in one bar', () => {
		render(<SegmentedControl ariaLabel="Priority" options={OPTIONS} value="now" onChange={() => {}} />);
		expect(screen.getByRole('radio', { name: 'Interrupt now' }).getAttribute('data-dsl-button')).toBe('primary');
		expect(screen.getByRole('radio', { name: 'Later' }).getAttribute('data-dsl-button')).toBe('secondary');
		expect(screen.getByRole('radio', { name: 'Later' }).className).toContain('-ml-px');
	});
});

describe('authoring mistakes', () => {
	it('reports fewer than two or more than five options', () => {
		const few = reports(() => render(<SegmentedControl ariaLabel="A" options={[{ value: 'a', label: 'A' }]} value="a" onChange={() => {}} />));
		expect(few.some(m => m.includes('[SegmentedControl]') && m.includes('2 to 5'))).toBe(true);
		resetReportedMessages();
		const many = reports(() => render(<SegmentedControl ariaLabel="B" options={Array.from({ length: 6 }, (_, i) => ({ value: `v${i}`, label: `V${i}` }))} value="v0" onChange={() => {}} />));
		expect(many.some(m => m.includes('[SegmentedControl]') && m.includes('2 to 5'))).toBe(true);
	});

	it('reports a value used twice', () => {
		const messages = reports(() => render(<SegmentedControl ariaLabel="C" options={[{ value: 'a', label: 'A' }, { value: 'a', label: 'B' }]} value="a" onChange={() => {}} />));
		expect(messages.some(m => m.includes('[SegmentedControl]') && m.includes('"a"') && m.includes('twice'))).toBe(true);
	});
});
