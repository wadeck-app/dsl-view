import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FieldTags } from './FieldTags.js';

// Labels of a task: the page owns the list, each add and each remove runs a page action, a failure stays on the field.
describe('FieldTags addAction and removeAction', () => {
	const base = { label: 'Labels', value: ['bug', 'ui'] };

	it('adding runs addAction with the tag and the given params, and does not call onChange', async () => {
		const onAction = vi.fn(async () => {});
		const onChange = vi.fn();
		render(<FieldTags {...base} onChange={onChange} addAction="addLabel" actionParams={{ task: 7 }} onAction={onAction} />);
		await userEvent.type(screen.getByRole('textbox', { name: 'Labels' }), 'ops{Enter}');
		expect(onAction).toHaveBeenCalledWith('addLabel', { task: 7, tag: 'ops' });
		expect(onChange).not.toHaveBeenCalled();
	});

	it('removing runs removeAction with the tag', async () => {
		const onAction = vi.fn(async () => {});
		const onChange = vi.fn();
		render(<FieldTags {...base} onChange={onChange} removeAction="removeLabel" actionParams={{ task: 7 }} onAction={onAction} />);
		await userEvent.click(screen.getByRole('button', { name: 'Remove ui' }));
		expect(onAction).toHaveBeenCalledWith('removeLabel', { task: 7, tag: 'ui' });
		expect(onChange).not.toHaveBeenCalled();
	});

	it('an add without addAction still goes through onChange (one side can be wired alone)', async () => {
		const onAction = vi.fn(async () => {});
		const onChange = vi.fn();
		render(<FieldTags {...base} onChange={onChange} removeAction="removeLabel" onAction={onAction} />);
		await userEvent.type(screen.getByRole('textbox', { name: 'Labels' }), 'ops{Enter}');
		expect(onChange).toHaveBeenCalledWith(['bug', 'ui', 'ops']);
		expect(onAction).not.toHaveBeenCalled();
	});

	it('the value stays the page value: nothing is added locally', async () => {
		render(<FieldTags {...base} onChange={vi.fn()} addAction="addLabel" onAction={vi.fn(async () => {})} />);
		await userEvent.type(screen.getByRole('textbox', { name: 'Labels' }), 'ops{Enter}');
		expect(screen.queryByText('ops', { selector: 'span' })).toBeNull();
	});

	it('is busy and refuses a second change while an action runs', async () => {
		let release: () => void = () => {};
		const onAction = vi.fn(() => new Promise<void>(resolve => { release = resolve; }));
		const { container } = render(<FieldTags {...base} onChange={vi.fn()} removeAction="removeLabel" onAction={onAction} />);
		await userEvent.click(screen.getByRole('button', { name: 'Remove ui' }));
		expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
		expect(screen.getByRole('button', { name: 'Remove bug' })).toBeDisabled();
		release();
		await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).toBeNull());
		expect(screen.getByRole('button', { name: 'Remove bug' })).toBeEnabled();
	});

	it('a rejected action is shown on the field as an alert and cleared by the next success', async () => {
		const onAction = vi.fn().mockRejectedValueOnce(new Error('Server said no')).mockResolvedValue(undefined);
		render(<FieldTags {...base} onChange={vi.fn()} removeAction="removeLabel" onAction={onAction} />);
		await userEvent.click(screen.getByRole('button', { name: 'Remove ui' }));
		expect(await screen.findByRole('alert')).toHaveTextContent('Server said no');
		await userEvent.click(screen.getByRole('button', { name: 'Remove bug' }));
		await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
	});

	it('an action without a handler is reported', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const onChange = vi.fn();
		render(<FieldTags {...base} onChange={onChange} addAction="addLabel" />);
		expect(error.mock.calls.flat().join(' ')).toContain('[FieldTags]');
		expect(error.mock.calls.flat().join(' ')).toContain('addLabel');
	});

	it('an action name that is not a text is reported and ignored', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const onChange = vi.fn();
		render(<FieldTags {...base} onChange={onChange} addAction={42 as never} onAction={vi.fn()} />);
		await userEvent.type(screen.getByRole('textbox', { name: 'Labels' }), 'ops{Enter}');
		expect(onChange).toHaveBeenCalledWith(['bug', 'ui', 'ops']);
		expect([...error.mock.calls, ...warn.mock.calls].flat().join(' ')).toContain('addAction');
	});

	it('uses the page pending flag of the action as busy too', () => {
		const { container } = render(<FieldTags {...base} onChange={vi.fn()} removeAction="removeLabel" onAction={vi.fn()} actionPending={{ removeLabel: true }} />);
		expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
	});
});
