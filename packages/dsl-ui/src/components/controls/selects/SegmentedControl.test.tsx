import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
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

describe('icon and tooltip of an option', () => {
	const noop = () => undefined;

	it('draws the icon named by the option before its label, hidden from assistive technology', () => {
		render(<SegmentedControl ariaLabel="Mode" value="a" onChange={noop} options={[{ value: 'a', label: 'Auto', icon: 'check' }, { value: 'b', label: 'Manual' }]} />);
		const auto = screen.getByRole('radio', { name: 'Auto' });
		expect(auto.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
		expect(screen.getByRole('radio', { name: 'Manual' }).querySelector('svg')).toBeNull();
	});

	it('reports an unknown icon name once, with the supported names', () => {
		const messages = reports(() => {
			render(<SegmentedControl ariaLabel="Mode" value="a" onChange={noop} options={[{ value: 'a', label: 'Auto', icon: 'no-such-icon' }, { value: 'b', label: 'Manual' }]} />);
		});
		expect(messages.some(message => message.includes('unknown icon "no-such-icon"') && message.includes('Supported icons'))).toBe(true);
	});

	it('shows the tooltip of an option as the dsl-ui tooltip, never as a native title', () => {
		render(<SegmentedControl ariaLabel="Mode" value="a" onChange={noop} options={[{ value: 'a', label: 'Auto', tooltip: 'Decides by itself' }, { value: 'b', label: 'Manual' }]} />);
		const auto = screen.getByRole('radio', { name: 'Auto' });
		expect(auto).not.toHaveAttribute('title');
		expect(screen.getByRole('tooltip')).toHaveTextContent('Decides by itself');
	});

	it('keeps an icon-only option named by its label, and uses the label as its tooltip when none is given', () => {
		render(<SegmentedControl ariaLabel="Mode" value="a" onChange={noop} options={[{ value: 'a', label: 'Auto', icon: 'check', iconOnly: true }, { value: 'b', label: 'Manual', icon: 'x', iconOnly: true, tooltip: 'By hand' }]} />);
		const auto = screen.getByRole('radio', { name: 'Auto' });
		expect(auto).toHaveTextContent('');
		expect(auto.querySelector('svg')).not.toBeNull();
		// The label is the name already: it is not announced a second time as a description.
		expect(screen.queryAllByRole('tooltip')).toHaveLength(1);
		expect(screen.getByRole('tooltip')).toHaveTextContent('By hand');
	});

	it('reports an icon-only option that has no icon', () => {
		const messages = reports(() => {
			render(<SegmentedControl ariaLabel="Mode" value="a" onChange={noop} options={[{ value: 'a', label: 'Auto', iconOnly: true }, { value: 'b', label: 'Manual' }]} />);
		});
		expect(messages.some(message => message.includes('iconOnly') && message.includes('"Auto"'))).toBe(true);
	});
});
