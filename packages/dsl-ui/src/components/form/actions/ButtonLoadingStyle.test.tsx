// While a save runs, the buttons keep their label (so the button keeps its size) and are busy, not "off".
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ActionButton } from '@dsl-ui/components/controls/buttons/ActionButton.js';
import { ButtonSave } from './ButtonSave.js';
import { ButtonSubmit } from './ButtonSubmit.js';
import { Form } from '../Form.js';

describe('ButtonSave while saving', () => {
	it('keeps its label with an animated style, and is busy', () => {
		render(<ButtonSave isPending loadingStyle="orbit" />);
		expect(screen.getByRole('button')).toHaveTextContent('Save');
		expect(screen.getByRole('button')).toHaveAttribute('aria-busy', 'true');
		expect(screen.getByRole('button')).toBeDisabled();
	});

	// The default style keeps the label (one effect for every button, never a width change).
	it('keeps its label without a style', () => {
		render(<ButtonSave isPending />);
		expect(screen.getByRole('button')).toHaveTextContent('Save');
		expect(screen.getByRole('button')).not.toHaveTextContent('Saving...');
	});

	it('draws the ring without a style, and nothing with none', () => {
		const { rerender } = render(<ButtonSave isPending />);
		expect(screen.getByRole('button').querySelector('[data-loading-ring]')).not.toBeNull();
		rerender(<ButtonSave isPending loadingStyle="none" />);
		expect(screen.getByRole('button').querySelector('[data-loading-ring]')).toBeNull();
		expect(screen.getByRole('button')).toBeDisabled();
	});

	it('is still off, with its reason, when there is nothing to save', () => {
		render(<ButtonSave hasChanges={false} loadingStyle="none" />);
		expect(screen.getByRole('button')).toBeDisabled();
		expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy');
	});
});

describe('ButtonSubmit while the form saves', () => {
	it('keeps its label with an animated style', async () => {
		render(
			<Form initialData={{}} onSubmit={() => new Promise(() => undefined)} fields={[]} actions={<ButtonSubmit label="Reserve" loadingStyle="orbit" />} />
		);
		screen.getByRole('button', { name: 'Reserve' }).click();
		expect(await screen.findByRole('button', { name: 'Reserve' })).toHaveAttribute('aria-busy', 'true');
	});
});

describe('ActionButton while its action runs', () => {
	it('keeps its icon with the ring and with none', () => {
		const { rerender } = render(<ActionButton action="a" label="Push" icon="rocket" onAction={vi.fn()} actionPending={{ a: true }} loadingStyle="orbit" />);
		expect(screen.getByRole('button', { name: 'Push' }).querySelectorAll('svg')).toHaveLength(1);
		rerender(<ActionButton action="a" label="Push" icon="rocket" onAction={vi.fn()} actionPending={{ a: true }} loadingStyle="none" />);
		expect(screen.getByRole('button', { name: 'Push' }).querySelectorAll('svg')).toHaveLength(1);
	});
});
