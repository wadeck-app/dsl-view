import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ButtonAction } from './buttons/ButtonAction.js';

// The last crumb of a path bar is the page you are on: a screen reader announces it as the current one.
describe('ButtonAction current', () => {
	it('is aria-current="page" for current="page"', () => {
		render(<ButtonAction label="alpha" variant="ghost" current="page" />);
		expect(screen.getByRole('button', { name: 'alpha' })).toHaveAttribute('aria-current', 'page');
	});

	it('is aria-current="true" for current=true', () => {
		render(<ButtonAction label="alpha" variant="ghost" current />);
		expect(screen.getByRole('button', { name: 'alpha' })).toHaveAttribute('aria-current', 'true');
	});

	it('writes no aria-current when it is left out or false', () => {
		render(
			<>
				<ButtonAction label="left-out" variant="ghost" />
				<ButtonAction label="off" variant="ghost" current={false} />
			</>,
		);
		expect(screen.getByRole('button', { name: 'left-out' })).not.toHaveAttribute('aria-current');
		expect(screen.getByRole('button', { name: 'off' })).not.toHaveAttribute('aria-current');
	});
});
