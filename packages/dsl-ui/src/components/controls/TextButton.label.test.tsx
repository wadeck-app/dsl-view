import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TextButton } from './TextButton.js';

const noop = () => undefined;

// A YAML page cannot pass plain text as children (`items` become elements), so `label` is the text a page writes.
describe('TextButton label', () => {
	it('shows the label and is named by it, without a report', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<TextButton label="Edit title" onClick={noop} />);
		expect(screen.getByRole('button', { name: 'Edit title' })).toHaveTextContent('Edit title');
		expect(warn).not.toHaveBeenCalled();
	});

	it('an ariaLabel still overrides the accessible name, the label stays the visible text', () => {
		render(<TextButton label="Edit" ariaLabel="Edit the title" onClick={noop} />);
		expect(screen.getByRole('button', { name: 'Edit the title' })).toHaveTextContent('Edit');
	});

	it('a label with children is reported: the label wins, the children are not drawn', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<TextButton label="Shown" onClick={noop}><b>Hidden</b></TextButton>);
		expect(screen.getByRole('button', { name: 'Shown' })).toHaveTextContent('Shown');
		expect(screen.queryByText('Hidden')).toBeNull();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] label and children are both given: the label is drawn, the children are ignored'));
	});

	it('children without a label keep working as before (rich content needs an ariaLabel)', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<TextButton onClick={noop}><b>Bold</b></TextButton>);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('needs an ariaLabel'));
	});

	it('reports a button with neither a label nor children', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<TextButton onClick={noop} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] has no label and no children: the button is empty'));
	});

	it('reports a label that is not a text', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<TextButton label={3 as never} onClick={noop} />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] label expects a text'));
	});

	it('names the label in the report of a disabled button without a reason', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<TextButton label="Rename" onClick={noop} disabled />);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[TextButton] "Rename" is off without a disabledReason'));
	});
});
