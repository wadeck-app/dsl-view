import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { FieldTextarea } from './FieldTextarea.js';

function renderComposer(extra: Partial<React.ComponentProps<typeof FieldTextarea>> = {}) {
	return render(<FieldTextarea label="Message to Ada" hideLabel bare autoGrow value="hi" onChange={() => undefined} {...extra} />);
}

describe('FieldTextarea as a chat composer', () => {
	it('hideLabel keeps the label as the accessible name', () => {
		renderComposer();
		expect(screen.getByRole('textbox', { name: 'Message to Ada' })).toBeInTheDocument();
		expect(screen.getByText('Message to Ada')).toHaveClass('sr-only');
	});

	it('bare draws no border and no surface of its own (it sits inside a surface the page draws)', () => {
		renderComposer();
		const field = screen.getByRole('textbox');
		expect(field).toHaveClass('bg-transparent');
		expect(field).not.toHaveClass('border');
	});

	it('without bare it keeps the bordered look', () => {
		renderComposer({ bare: false });
		expect(screen.getByRole('textbox')).toHaveClass('border', 'bg-surface');
	});

	it('autoGrow sizes the field to its text and caps it at maxRows lines, then scrolls', () => {
		renderComposer({ maxRows: 8 });
		const field = screen.getByRole('textbox');
		expect(field).toHaveClass('[field-sizing:content]', 'overflow-y-auto');
		expect(field.style.maxHeight).toContain('8lh');
		expect(field).toHaveAttribute('rows', '1');
	});

	it('maxRows has a default and is ignored without autoGrow', () => {
		renderComposer();
		expect(screen.getByRole('textbox').style.maxHeight).toContain('8lh');
		renderComposer({ autoGrow: false, label: 'Plain' });
		expect(screen.getByRole('textbox', { name: 'Plain' }).style.maxHeight).toBe('');
	});

	it('an unusable maxRows is reported and the default is used', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		renderComposer({ maxRows: 0 });
		expect(warn.mock.calls.flat().join(' ')).toContain('maxRows');
		expect(screen.getByRole('textbox').style.maxHeight).toContain('8lh');
		warn.mockRestore();
	});

	it('hands the key and paste events to the page and the element to elementRef', () => {
		const onKeyDown = vi.fn();
		const onPaste = vi.fn();
		const elementRef = createRef<HTMLTextAreaElement>();
		renderComposer({ onKeyDown, onPaste, elementRef });
		const field = screen.getByRole('textbox');
		fireEvent.keyDown(field, { key: 'Enter' });
		fireEvent.paste(field);
		expect(onKeyDown).toHaveBeenCalledTimes(1);
		expect(onPaste).toHaveBeenCalledTimes(1);
		expect(elementRef.current).toBe(field);
	});

	it('forwards data attributes to the textarea', () => {
		renderComposer({ 'data-agent-composer': '' });
		expect(screen.getByRole('textbox')).toHaveAttribute('data-agent-composer', '');
	});

	it('readOnly and disabled still apply', () => {
		renderComposer({ readOnly: true, disabled: true });
		const field = screen.getByRole('textbox');
		expect(field).toHaveAttribute('readonly');
		expect(field).toBeDisabled();
	});
});
