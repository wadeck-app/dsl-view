import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';

import { FieldText } from './FieldText.js';

beforeEach(() => {
	resetReportedMessages();
});
afterEach(() => {
	vi.restoreAllMocks();
});

const base = { label: 'Name', value: '', onChange: () => undefined };

describe('FieldText keyboard, data, a11y and combobox props', () => {
	it('passes onKeyDown and onBlur to the input', () => {
		const onKeyDown = vi.fn();
		const onBlur = vi.fn();
		render(<FieldText {...base} onKeyDown={onKeyDown} onBlur={onBlur} />);
		const input = screen.getByRole('textbox', { name: 'Name' });
		fireEvent.keyDown(input, { key: 'ArrowDown' });
		fireEvent.blur(input);
		expect(onKeyDown).toHaveBeenCalledTimes(1);
		expect(onBlur).toHaveBeenCalledTimes(1);
	});

	it('writes data attributes on the input and reports a bad key', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<FieldText {...base} data={{ 'field-id': 'f1', 'Bad Key': 'x' }} />);
		const input = screen.getByRole('textbox', { name: 'Name' });
		expect(input).toHaveAttribute('data-field-id', 'f1');
		expect(input.getAttributeNames()).not.toContain('data-Bad Key');
		expect(warn.mock.calls.map(call => String(call[0])).join('\n')).toMatch(/FieldText.*Bad Key/);
	});

	it('ariaDescribedBy is combined with the ids the field already writes', () => {
		render(<FieldText {...base} helpText="Format" error="Required" ariaDescribedBy="mine" />);
		const ids = (screen.getByRole('textbox', { name: 'Name' }).getAttribute('aria-describedby') ?? '').split(' ');
		expect(ids).toContain('mine');
		expect(ids.length).toBeGreaterThan(1);
	});

	it('ariaDescribedBy alone is the description', () => {
		render(<FieldText {...base} ariaDescribedBy="mine" />);
		expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('aria-describedby', 'mine');
	});

	it('invalid sets aria-invalid and the danger border without drawing a message', () => {
		render(<FieldText {...base} invalid />);
		const input = screen.getByRole('textbox', { name: 'Name' });
		expect(input).toHaveAttribute('aria-invalid', 'true');
		expect(input).toHaveClass('border-danger');
		expect(input.className).not.toMatch(/\bborder-border\b/);
		expect(screen.queryByRole('alert')).toBeNull();
	});

	it('error still draws its message and marks the input invalid', () => {
		render(<FieldText {...base} error="Required" />);
		expect(screen.getByText('Required')).toBeInTheDocument();
		expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('aria-invalid', 'true');
	});

	it('spellCheck and autoComplete reach the input; nothing is written by default', () => {
		const { rerender } = render(<FieldText {...base} />);
		const plain = screen.getByRole('textbox', { name: 'Name' });
		expect(plain).not.toHaveAttribute('spellcheck');
		expect(plain).not.toHaveAttribute('autocomplete');
		rerender(<FieldText {...base} spellCheck={false} autoComplete="off" />);
		const input = screen.getByRole('textbox', { name: 'Name' });
		expect(input).toHaveAttribute('spellcheck', 'false');
		expect(input).toHaveAttribute('autocomplete', 'off');
	});

	it('combobox writes the role and the aria state on the input', () => {
		render(<FieldText {...base} combobox={{ expanded: true, controls: 'list-1', activeDescendant: 'opt-2', autocomplete: 'list' }} />);
		const input = screen.getByRole('combobox', { name: 'Name' });
		expect(input).toHaveAttribute('aria-expanded', 'true');
		expect(input).toHaveAttribute('aria-controls', 'list-1');
		expect(input).toHaveAttribute('aria-activedescendant', 'opt-2');
		expect(input).toHaveAttribute('aria-autocomplete', 'list');
	});

	it('combobox without activeDescendant and autocomplete writes neither; collapsed says false', () => {
		render(<FieldText {...base} combobox={{ expanded: false, controls: 'list-1' }} />);
		const input = screen.getByRole('combobox', { name: 'Name' });
		expect(input).toHaveAttribute('aria-expanded', 'false');
		expect(input).not.toHaveAttribute('aria-activedescendant');
		expect(input).not.toHaveAttribute('aria-autocomplete');
	});
});
