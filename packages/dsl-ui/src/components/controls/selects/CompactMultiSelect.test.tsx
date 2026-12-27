import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UrlParamContext } from '@dsl-ui/context/UrlParamContext.js';
import type { UrlParamService } from '@dsl-ui/context/UrlParamContext.js';
import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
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

	it('closes with Escape and gives the focus back to the trigger', async () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		open();
		fireEvent.keyDown(screen.getAllByRole('checkbox')[0]!, { key: 'Escape' });
		expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
		await waitFor(() => expect(trigger()).toHaveFocus());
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

	it('writes the comma-separated values, and removes the param (no dangling `?machine=`) when the last one is removed', () => {
		const set = withService('m2', <CompactMultiSelect urlParam="machine" value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		open();
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 3' }));
		expect(set).toHaveBeenLastCalledWith('machine', 'm2,m3', { replace: true });
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 2' }));
		expect(set).toHaveBeenLastCalledWith('machine', null, { replace: true });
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

describe('count', () => {
	const WITH_COUNT = [
		{ value: 'm1', label: 'Machine 1', count: 12 },
		{ value: 'm2', label: 'Machine 2', count: 0 },
		{ value: 'm3', label: 'Machine 3' },
	];

	it('draws the count at the end of the row and keeps the label as the checkbox name', () => {
		render(<CompactMultiSelect value={[]} options={WITH_COUNT} onChange={() => {}} ariaLabel="Machine" />);
		open();
		expect(screen.getByRole('checkbox', { name: 'Machine 1' })).toHaveAccessibleDescription('12');
		expect(screen.getByRole('checkbox', { name: 'Machine 2' })).toHaveAccessibleDescription('0');
		expect(screen.getByRole('checkbox', { name: 'Machine 3' })).not.toHaveAccessibleDescription();
		expect(screen.getByText('12')).toHaveClass('tabular-nums');
	});

	it.each([[-1], ['3'], [Number.NaN], [Infinity]])('reports %s as a count and does not draw it', bad => {
		const messages = reports(() => {
			render(<CompactMultiSelect value={[]} options={[{ value: 'm1', label: 'Machine 1', count: bad as never }]} onChange={() => {}} ariaLabel="Machine" />);
			open();
		});
		expect(screen.getByRole('checkbox', { name: 'Machine 1' })).not.toHaveAccessibleDescription();
		expect(messages.some(m => m.includes('[CompactMultiSelect]') && m.includes('count'))).toBe(true);
	});

	it('takes null as "no count", without a report', () => {
		const messages = reports(() => {
			render(<CompactMultiSelect value={[]} options={[{ value: 'm1', label: 'Machine 1', count: null as never }]} onChange={() => {}} ariaLabel="Machine" />);
			open();
		});
		expect(screen.getByRole('checkbox', { name: 'Machine 1' })).not.toHaveAccessibleDescription();
		expect(messages).toEqual([]);
	});
});

describe('searchable', () => {
	const search = () => screen.getByRole('searchbox', { name: 'Search' });
	const names = () => screen.getAllByRole('checkbox').map(box => box.closest('label')!.textContent);

	it('has no search field by default', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		open();
		expect(screen.queryByRole('searchbox')).toBeNull();
	});

	it('filters the rows by a case-insensitive substring of the label', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" searchable />);
		open();
		fireEvent.change(search(), { target: { value: 'E 2' } });
		expect(names()).toEqual(['Machine 2']);
		fireEvent.change(search(), { target: { value: 'mach' } });
		expect(names()).toHaveLength(3);
	});

	it('names the field with searchLabel', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" searchable searchLabel="Find a machine" />);
		open();
		expect(screen.getByRole('searchbox', { name: 'Find a machine' })).toBeInTheDocument();
	});

	it('keeps the chosen values chosen while their rows are hidden', () => {
		const onChange = vi.fn();
		render(<CompactMultiSelect value={['m1']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" searchable />);
		open();
		fireEvent.change(search(), { target: { value: '3' } });
		expect(names()).toEqual(['Machine 3']);
		fireEvent.click(screen.getByRole('checkbox', { name: 'Machine 3' }));
		expect(onChange).toHaveBeenCalledWith(['m1', 'm3']);
	});

	it('says "No match" when nothing matches, and not otherwise', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" searchable />);
		open();
		expect(screen.queryByText('No match')).toBeNull();
		fireEvent.change(search(), { target: { value: 'zzz' } });
		expect(screen.getByText('No match')).toBeInTheDocument();
		expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
	});

	it('forgets the text when the popover closes', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" searchable />);
		open();
		fireEvent.change(search(), { target: { value: '3' } });
		fireEvent.keyDown(search(), { key: 'Escape' });
		open();
		expect(search()).toHaveValue('');
		expect(screen.getAllByRole('checkbox')).toHaveLength(3);
	});

	it('is honoured with a single option', () => {
		render(<CompactMultiSelect value={[]} options={[OPTIONS[0]!]} onChange={() => {}} ariaLabel="Machine" searchable />);
		open();
		expect(search()).toBeInTheDocument();
	});
});

describe('selectAll', () => {
	it('has no row by default', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		open();
		expect(screen.queryByRole('checkbox', { name: 'Select all' })).toBeNull();
	});

	it('checks every option, in the order of the options, keeping an unknown value', () => {
		const onChange = vi.fn();
		render(<CompactMultiSelect value={['m3', 'gone']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" selectAll />);
		open();
		const all = screen.getByRole('checkbox', { name: 'Select all' });
		expect(all).toBePartiallyChecked();
		fireEvent.click(all);
		expect(onChange).toHaveBeenCalledWith(['m1', 'm2', 'm3', 'gone']);
	});

	it('is checked when every visible option is chosen, and a click then unchecks the visible ones', () => {
		const onChange = vi.fn();
		render(<CompactMultiSelect value={['m1', 'm2', 'm3']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" selectAll />);
		open();
		const all = screen.getByRole('checkbox', { name: 'Select all' });
		expect(all).toBeChecked();
		fireEvent.click(all);
		expect(onChange).toHaveBeenCalledWith([]);
	});

	it('applies to the visible options only while a search is active', () => {
		const onChange = vi.fn();
		render(<CompactMultiSelect value={['m1']} options={OPTIONS} onChange={onChange} ariaLabel="Machine" selectAll searchable />);
		open();
		fireEvent.change(screen.getByRole('searchbox'), { target: { value: '3' } });
		fireEvent.click(screen.getByRole('checkbox', { name: 'Select all' }));
		expect(onChange).toHaveBeenCalledWith(['m1', 'm3']);
	});

	it('uses selectAllLabel and is not drawn when nothing is visible', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" selectAll selectAllLabel="Every machine" searchable />);
		open();
		expect(screen.getByRole('checkbox', { name: 'Every machine' })).toBeInTheDocument();
		fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } });
		expect(screen.queryByRole('checkbox', { name: 'Every machine' })).toBeNull();
	});
});

describe('controlled open', () => {
	it('keeps the state of the page: a click only asks, the page decides', () => {
		const onOpenChange = vi.fn();
		const { rerender } = render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" open={false} onOpenChange={onOpenChange} />);
		open();
		expect(onOpenChange).toHaveBeenLastCalledWith(true);
		expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
		rerender(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" open onOpenChange={onOpenChange} />);
		expect(screen.getAllByRole('checkbox')).toHaveLength(3);
		fireEvent.keyDown(screen.getAllByRole('checkbox')[0]!, { key: 'Escape' });
		expect(onOpenChange).toHaveBeenLastCalledWith(false);
		expect(screen.getAllByRole('checkbox')).toHaveLength(3);
	});

	it('calls onOpenChange in the uncontrolled mode too', () => {
		const onOpenChange = vi.fn();
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" onOpenChange={onOpenChange} />);
		open();
		expect(onOpenChange).toHaveBeenLastCalledWith(true);
		expect(screen.getAllByRole('checkbox')).toHaveLength(3);
	});

	it('reports a non-boolean open and stays uncontrolled', () => {
		const messages = reports(() => {
			render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" open={'yes' as never} />);
			open();
		});
		expect(messages.some(m => m.includes('[CompactMultiSelect]') && m.includes('open'))).toBe(true);
		expect(screen.getAllByRole('checkbox')).toHaveLength(3);
	});

	it('ignores an onOpenChange that is not a function', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" onOpenChange={'x' as never} />);
		open();
		expect(screen.getAllByRole('checkbox')).toHaveLength(3);
	});
});

describe('showSelectedCount and label', () => {
	it('shows label instead of the summary', () => {
		render(<CompactMultiSelect value={['m2']} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" label="Machines" />);
		expect(trigger()).toHaveTextContent('Machines');
		expect(trigger()).not.toHaveTextContent('Machine 2');
	});

	it('adds a count badge hidden from assistive technology, and puts the count in the name', () => {
		render(<CompactMultiSelect value={['m1', 'm3']} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" label="Machines" showSelectedCount />);
		expect(screen.getByRole('button', { name: 'Machine, 2 selected' })).toHaveTextContent('Machines2');
		expect(within(trigger()).getByText('2').closest('[aria-hidden="true"]')).not.toBeNull();
	});

	it('shows no badge and keeps the plain name while nothing is chosen', () => {
		render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" label="Machines" showSelectedCount />);
		expect(screen.getByRole('button', { name: 'Machine' })).toHaveTextContent(/^Machines$/);
	});

	it('does not touch the name without showSelectedCount', () => {
		render(<CompactMultiSelect value={['m1']} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" />);
		expect(screen.getByRole('button', { name: 'Machine' })).toBeInTheDocument();
	});

	it('counts the chosen values the options do not carry', () => {
		render(<CompactMultiSelect value={['m1', 'gone']} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" showSelectedCount />);
		expect(screen.getByRole('button', { name: 'Machine, 2 selected' })).toBeInTheDocument();
	});
});

describe('odd text props', () => {
	it.each([['label'], ['searchLabel'], ['selectAllLabel']])('reports a %s that is not text and uses the default', prop => {
		const messages = reports(() => {
			render(<CompactMultiSelect value={[]} options={OPTIONS} onChange={() => {}} ariaLabel="Machine" searchable selectAll {...{ [prop]: 5 }} />);
			open();
		});
		expect(messages.some(m => m.includes('[CompactMultiSelect]') && m.includes(prop))).toBe(true);
		expect(screen.getByRole('searchbox', { name: 'Search' })).toBeInTheDocument();
		expect(screen.getByRole('checkbox', { name: 'Select all' })).toBeInTheDocument();
		expect(trigger()).toHaveTextContent('Machine');
	});
});
