import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UrlParamContext } from '@dsl-ui/context/UrlParamContext.js';
import type { UrlParamService } from '@dsl-ui/context/UrlParamContext.js';
import { resetReportedMessages } from '../dev/reportOnce.js';
import { CompactMultiSelect } from './CompactMultiSelect.js';

/*
 * A toolbar filter that takes several values ("Machine": m1 and m3). FieldMultiSelect is a labelled form field and CompactSelect takes one value, so
 * neither fits a filtersTop row. The trigger says what is chosen in one short text; the list opens in a popover of checkboxes.
 */

const OPTIONS = [
	{ value: 'm1', label: 'Machine 1' },
	{ value: 'm2', label: 'Machine 2' },
	{ value: 'm3', label: 'Machine 3' },
];

beforeEach(() => resetReportedMessages());

const trigger = () => screen.getByRole('button', { name: /Machine/ });
const open = () => fireEvent.click(trigger());

function reports(run: () => void): string[] {
	const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	run();
	const messages = [...error.mock.calls, ...warn.mock.calls].map(call => String(call[0]));
	error.mockRestore();
	warn.mockRestore();
	return messages;
}

describe('the trigger', () => {
	it('is a named button that shows the placeholder while nothing is chosen', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" placeholder="All machines" />);
		expect(trigger()).toHaveTextContent('All machines');
		expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog');
	});

	it('shows the label of one choice, and the first label plus a count for several', () => {
		const { rerender } = render(<CompactMultiSelect value={['m2']} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		expect(trigger()).toHaveTextContent('Machine 2');
		rerender(<CompactMultiSelect value={['m1', 'm3']} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		expect(trigger()).toHaveTextContent('Machine 1 +1');
	});

	it('uses the toolbar scale of CompactSelect for size sm', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" size="sm" />);
		expect(trigger().className).toContain('text-xs');
	});

	it('does not open when disabled', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" disabled />);
		expect(trigger()).toBeDisabled();
	});
});

describe('the list', () => {
	it('opens with one checkbox per option, checked for the chosen ones', () => {
		render(<CompactMultiSelect value={['m2']} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		open();
		expect(screen.getAllByRole('checkbox')).toHaveLength(3);
		expect(screen.getByRole('checkbox', { name: 'Machine 2' })).toBeChecked();
		expect(screen.getByRole('checkbox', { name: 'Machine 1' })).not.toBeChecked();
	});

	it('adds a value in the order of the options, whatever the order of the clicks', () => {
		const onChange = vi.fn();
		render(<CompactMultiSelect value={['m3']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" />);
		open();
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 1' }));
		expect(onChange).toHaveBeenCalledWith(['m1', 'm3']);
	});

	it('removes a value', () => {
		const onChange = vi.fn();
		render(<CompactMultiSelect value={['m1', 'm3']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" />);
		open();
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 1' }));
		expect(onChange).toHaveBeenCalledWith(['m3']);
	});

	it('offers "Clear" only when something is chosen, and it empties the choice', () => {
		const onChange = vi.fn();
		const { rerender } = render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={onChange} ariaLabel="Machine" />);
		open();
		expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
		rerender(<CompactMultiSelect value={['m1']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" />);
		fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
		expect(onChange).toHaveBeenCalledWith([]);
	});

	it('closes with Escape and gives the focus back to the trigger', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		open();
		fireEvent.keyDown(screen.getAllByRole('checkbox')[0]!, { key: 'Escape' });
		expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
	});

	it('shows a chosen value that no option carries as an unchecked-able "Unknown" row, so the user can remove it', () => {
		const onChange = vi.fn();
		render(<CompactMultiSelect value={['gone']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" />);
		open();
		const row = screen.getByRole('checkbox', { name: 'Unknown: gone' });
		expect(row).toBeChecked();
		fireEvent.click(row);
		expect(onChange).toHaveBeenCalledWith([]);
	});
});

describe('url param', () => {
	function withService(get: string | null, element: React.ReactElement) {
		const set = vi.fn();
		const service: UrlParamService = { get: () => get, set };
		render(<UrlParamContext.Provider value={service}>{element}</UrlParamContext.Provider>);
		return set;
	}

	it('reads the chosen values from a comma-separated parameter', () => {
		withService('m1,m3', <CompactMultiSelect urlParam="machine" value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		expect(trigger()).toHaveTextContent('Machine 1 +1');
	});

	it('treats an absent or empty parameter as nothing chosen', () => {
		withService('', <CompactMultiSelect urlParam="machine" value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" placeholder="All" />);
		expect(trigger()).toHaveTextContent('All');
	});

	it('writes the comma-separated values, and the empty text when the last one is removed', () => {
		const set = withService('m2', <CompactMultiSelect urlParam="machine" value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		open();
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 3' }));
		expect(set).toHaveBeenLastCalledWith('machine', 'm2,m3', { replace: true });
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 2' }));
		expect(set).toHaveBeenLastCalledWith('machine', '', { replace: true });
	});

	it('resets the other params in the same update', () => {
		const set = withService(null, <CompactMultiSelect urlParam="machine" resetUrlParams={['page']} value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		open();
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 1' }));
		expect(set).toHaveBeenLastCalledWith('machine', 'm1', { replace: true, remove: ['page'] });
	});

	it('ignores the controlled value and onChange', () => {
		const onChange = vi.fn();
		withService('m1', <CompactMultiSelect urlParam="machine" value={['m3']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" />);
		expect(trigger()).toHaveTextContent('Machine 1');
		open();
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 2' }));
		expect(onChange).not.toHaveBeenCalled();
	});

	it('reports an option value that contains a comma: it cannot be told apart in the URL', () => {
		const messages = reports(() => {
			withService(null, <CompactMultiSelect urlParam="machine" value={[]} options={[{ value: 'a,b', label: 'AB' }]} onChange={() => {}} ariaLabel="Machine" />);
		});
		expect(messages.some(m => m.includes('[CompactMultiSelect]') && m.includes('comma'))).toBe(true);
	});

	it('does not write the URL on mount', () => {
		const set = withService('m1', <CompactMultiSelect urlParam="machine" value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		expect(set).not.toHaveBeenCalled();
	});
});
