import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RadioGroup } from './RadioGroup.js';

describe('RadioGroup option icon', () => {
	it('draws the icon of an option before its label, hidden from assistive technology', () => {
		render(<RadioGroup label="Host" value="a" onChange={() => undefined} options={[{ value: 'a', label: 'Alpha', icon: 'check' }, { value: 'b', label: 'Beta' }]} />);
		const label = screen.getByText('Alpha').closest('label');
		expect(label?.querySelector('[data-radio-option-icon] svg')).not.toBeNull();
		expect(label?.querySelector('[data-radio-option-icon]')).toHaveAttribute('aria-hidden', 'true');
		expect(screen.getByRole('radio', { name: 'Alpha' })).toBeInTheDocument();
	});

	it('an option without icon draws none', () => {
		render(<RadioGroup label="Host" value="a" onChange={() => undefined} options={[{ value: 'a', label: 'Alpha' }]} />);
		expect(document.querySelector('[data-radio-option-icon]')).toBeNull();
	});

	it('an icon that is not an icon name is reported', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<RadioGroup label="Host" value="a" onChange={() => undefined} options={[{ value: 'a', label: 'Alpha', icon: 'no-such-icon' }]} />);
		expect(error.mock.calls.flat().join(' ')).toContain('no-such-icon');
		error.mockRestore();
	});
});
