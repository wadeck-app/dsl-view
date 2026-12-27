import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Tooltip } from '../overlay/Tooltip.js';
import { ButtonAction } from './buttons/ButtonAction.js';
import { Switch } from './toggles/Switch.js';
import { ToggleButton } from './buttons/ToggleButton.js';

// A Tooltip points its single child at the card with aria-describedby: a control that drops the prop loses the description for a screen reader.
describe('aria-describedby reaches the control', () => {
	it('ButtonAction keeps the id it is given', () => {
		render(<ButtonAction label="Allow" aria-describedby="why" />);
		expect(screen.getByRole('button', { name: 'Allow' })).toHaveAttribute('aria-describedby', 'why');
	});

	it('ToggleButton keeps the id it is given', () => {
		render(<ToggleButton label="Errors" checked={false} onChange={vi.fn()} aria-describedby="why" />);
		expect(screen.getByRole('button', { name: 'Errors' })).toHaveAttribute('aria-describedby', 'why');
	});

	it('Switch keeps the id it is given', () => {
		render(<Switch checked={false} onChange={vi.fn()} label="Safer mode" aria-describedby="why" />);
		expect(screen.getByRole('switch', { name: 'Safer mode' })).toHaveAttribute('aria-describedby', 'why');
	});

	it('a Tooltip around each of them describes it', () => {
		render(
			<>
				<Tooltip content="Allow tip"><ButtonAction label="Allow" /></Tooltip>
				<Tooltip content="Toggle tip"><ToggleButton label="Errors" checked={false} onChange={vi.fn()} /></Tooltip>
				<Tooltip content="Switch tip"><Switch checked={false} onChange={vi.fn()} label="Safer mode" /></Tooltip>
			</>,
		);
		for (const [role, name, tip] of [['button', 'Allow', 'Allow tip'], ['button', 'Errors', 'Toggle tip'], ['switch', 'Safer mode', 'Switch tip']] as const) {
			const control = screen.getByRole(role, { name });
			const ids = (control.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean);
			expect(ids.length, `${name} has a description id`).toBeGreaterThan(0);
			const described = ids.map(id => document.getElementById(id)?.textContent ?? '').join(' ');
			expect(described, `${name} is described by its tooltip`).toContain(tip);
		}
	});
});
