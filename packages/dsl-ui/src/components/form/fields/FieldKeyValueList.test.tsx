import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FieldKeyValueList } from './FieldKeyValueList.js';
import type { FieldKeyValueListProps } from './FieldKeyValueList.js';

const base = (over: Partial<FieldKeyValueListProps> = {}): FieldKeyValueListProps => ({
	label: 'Environment',
	rows: [],
	onChange: vi.fn(),
	keyLabel: 'Name',
	valueLabel: 'Value',
	keyPlaceholder: 'NAME',
	valuePlaceholder: 'value',
	addLabel: 'Add variable',
	removeLabel: n => `Remove variable ${n}`,
	...over,
});

afterEach(() => vi.restoreAllMocks());

describe('FieldKeyValueList', () => {
	it('shows only the add button with no row', () => {
		render(<FieldKeyValueList {...base()} />);
		expect(screen.getByRole('button', { name: 'Add variable' })).toBeInTheDocument();
		expect(screen.queryAllByRole('textbox')).toHaveLength(0);
	});

	it('names the group, and the boxes and remove button of each row', () => {
		render(<FieldKeyValueList {...base({ rows: [{ key: 'A', value: '1' }, { key: 'B', value: '2' }] })} />);
		const group = screen.getByRole('region', { name: 'Environment' });
		expect(within(group).getAllByRole('textbox', { name: 'Name' })).toHaveLength(2);
		expect(within(group).getAllByRole('textbox', { name: 'Value' })).toHaveLength(2);
		expect(screen.getByRole('button', { name: 'Remove variable 1' })).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Remove variable 2' })).toBeInTheDocument();
	});

	it('add appends an empty row', () => {
		const onChange = vi.fn();
		render(<FieldKeyValueList {...base({ rows: [{ key: 'A', value: '1' }], onChange })} />);
		fireEvent.click(screen.getByRole('button', { name: 'Add variable' }));
		expect(onChange).toHaveBeenCalledWith([{ key: 'A', value: '1' }, { key: '', value: '' }]);
	});

	it('remove drops only that row', () => {
		const onChange = vi.fn();
		render(<FieldKeyValueList {...base({ rows: [{ key: 'A', value: '1' }, { key: 'B', value: '2' }], onChange })} />);
		fireEvent.click(screen.getByRole('button', { name: 'Remove variable 1' }));
		expect(onChange).toHaveBeenCalledWith([{ key: 'B', value: '2' }]);
	});

	it('editing a key or a value changes only that field of that row', () => {
		const onChange = vi.fn();
		render(<FieldKeyValueList {...base({ rows: [{ key: 'A', value: '1' }, { key: 'B', value: '2' }], onChange })} />);
		fireEvent.change(screen.getAllByRole('textbox', { name: 'Value' })[1], { target: { value: '9' } });
		expect(onChange).toHaveBeenLastCalledWith([{ key: 'A', value: '1' }, { key: 'B', value: '9' }]);
		fireEvent.change(screen.getAllByRole('textbox', { name: 'Name' })[0], { target: { value: 'Z' } });
		expect(onChange).toHaveBeenLastCalledWith([{ key: 'Z', value: '1' }, { key: 'B', value: '2' }]);
	});

	it('keeps duplicate keys as typed', () => {
		const onChange = vi.fn();
		render(<FieldKeyValueList {...base({ rows: [{ key: 'A', value: '1' }, { key: 'B', value: '2' }], onChange })} />);
		fireEvent.change(screen.getAllByRole('textbox', { name: 'Name' })[1], { target: { value: 'A' } });
		expect(onChange).toHaveBeenLastCalledWith([{ key: 'A', value: '1' }, { key: 'A', value: '2' }]);
	});

	it('keyType number gives the key boxes a numeric input', () => {
		render(<FieldKeyValueList {...base({ keyType: 'number', rows: [{ key: '1', value: 'a' }] })} />);
		expect(screen.getByRole('spinbutton', { name: 'Name' })).toBeInTheDocument();
		expect(screen.getByRole('textbox', { name: 'Value' })).toBeInTheDocument();
	});

	it('a locked list locks every box and button', () => {
		render(<FieldKeyValueList {...base({ disabled: true, rows: [{ key: 'A', value: '1' }] })} />);
		expect(screen.getByRole('textbox', { name: 'Name' })).toBeDisabled();
		expect(screen.getByRole('textbox', { name: 'Value' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Remove variable 1' })).toBeDisabled();
		expect(screen.getByRole('button', { name: 'Add variable' })).toBeDisabled();
	});

	it('shows the description under the label', () => {
		render(<FieldKeyValueList {...base({ description: 'Passed to the job.' })} />);
		expect(screen.getByText('Passed to the job.')).toBeInTheDocument();
	});

	describe('authoring mistakes are reported loudly', () => {
		const cases: Array<[string, Partial<FieldKeyValueListProps>, RegExp]> = [
			['empty label', { label: '' }, /`label` is empty/],
			['empty keyLabel', { keyLabel: '' }, /`keyLabel` and `valueLabel`/],
			['empty valueLabel', { valueLabel: '' }, /`keyLabel` and `valueLabel`/],
			['empty addLabel', { addLabel: '' }, /`addLabel` is empty/],
			['removeLabel not a function', { removeLabel: 'x' as unknown as FieldKeyValueListProps['removeLabel'] }, /`removeLabel` must be a function/],
			['rows not an array', { rows: 'x' as unknown as FieldKeyValueListProps['rows'] }, /`rows` must be an array/],
			['onChange not a function', { onChange: undefined as unknown as FieldKeyValueListProps['onChange'] }, /`onChange` is not a function/],
		];
		it.each(cases)('%s', (_name, over, pattern) => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
			render(<FieldKeyValueList {...base(over)} />);
			expect(warn.mock.calls.map(c => String(c[0])).join('\n')).toMatch(pattern);
		});

		it('still renders with a bad rows and a bad removeLabel', () => {
			vi.spyOn(console, 'warn').mockImplementation(() => {});
			render(<FieldKeyValueList {...base({ rows: null as unknown as FieldKeyValueListProps['rows'], removeLabel: undefined as unknown as FieldKeyValueListProps['removeLabel'] })} />);
			expect(screen.getByRole('button', { name: 'Add variable' })).toBeInTheDocument();
		});
	});
});
