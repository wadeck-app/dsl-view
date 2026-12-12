import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonFile } from './ButtonFile.js';

const file = (name: string) => new File(['x'], name, { type: 'image/png' });
const input = (container: HTMLElement) => container.querySelector('input[type="file"]') as HTMLInputElement;

describe('ButtonFile', () => {
	it('opens the file chooser when the button is pressed', () => {
		const { container } = render(<ButtonFile label="Attach" onFiles={vi.fn()} />);
		const click = vi.spyOn(input(container), 'click').mockImplementation(() => undefined);
		fireEvent.click(screen.getByRole('button', { name: 'Attach' }));
		expect(click).toHaveBeenCalledTimes(1);
	});

	it('hands the chosen files to onFiles and clears the input so the same file can be chosen again', () => {
		const onFiles = vi.fn();
		const { container } = render(<ButtonFile label="Attach" onFiles={onFiles} />);
		fireEvent.change(input(container), { target: { files: [file('a.png'), file('b.png')] } });
		expect(onFiles).toHaveBeenCalledTimes(1);
		expect(onFiles.mock.calls[0]![0].map((f: File) => f.name)).toEqual(['a.png', 'b.png']);
		expect(input(container).value).toBe('');
	});

	it('limits the chooser with accept and multiple, and names the hidden input', () => {
		const { container } = render(<ButtonFile label="Attach" accept={['image/png', '.jpg']} multiple inputLabel="Choose images" onFiles={vi.fn()} />);
		const field = input(container);
		expect(field).toHaveAttribute('accept', 'image/png,.jpg');
		expect(field).toHaveAttribute('multiple');
		expect(field).toHaveAttribute('aria-label', 'Choose images');
	});

	it('is single by default and has no accept without the prop', () => {
		const { container } = render(<ButtonFile label="Attach" onFiles={vi.fn()} />);
		expect(input(container)).not.toHaveAttribute('multiple');
		expect(input(container)).not.toHaveAttribute('accept');
	});

	it('does not open the chooser when the button is unavailable', () => {
		const { container } = render(<ButtonFile label="Attach" disabled onFiles={vi.fn()} />);
		const click = vi.spyOn(input(container), 'click').mockImplementation(() => undefined);
		fireEvent.click(screen.getByRole('button', { name: 'Attach' }));
		expect(click).not.toHaveBeenCalled();
	});

	it('iconOnly draws an icon button named by the label, with the count in its name', () => {
		render(<ButtonFile label="Attach images" iconOnly icon="paperclip" badge="2/5" onFiles={vi.fn()} />);
		expect(screen.getByRole('button', { name: 'Attach images, 2/5' })).toBeInTheDocument();
	});

	it('a cancelled dialog (no file) does not call onFiles', () => {
		const onFiles = vi.fn();
		const { container } = render(<ButtonFile label="Attach" onFiles={onFiles} />);
		fireEvent.change(input(container), { target: { files: [] } });
		expect(onFiles).not.toHaveBeenCalled();
	});
});
