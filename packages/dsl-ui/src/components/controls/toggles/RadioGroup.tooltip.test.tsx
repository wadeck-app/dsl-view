import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { RadioGroup } from './RadioGroup.js';

const options = [
	{ value: 'a', label: 'Alpha', tooltip: 'What alpha does' },
	{ value: 'b', label: 'Beta' },
];

describe('RadioGroup option tooltip', () => {
	it('keeps the label as the only visible text of the option', () => {
		render(<RadioGroup label="Host" value="a" onChange={() => undefined} options={options} />);
		expect(screen.getByRole('radio', { name: 'Alpha' }).closest('label')).toHaveTextContent(/^Alpha$/);
	});

	it('gives the option the dsl-ui tooltip, one for the one option that has a tooltip', () => {
		render(<RadioGroup label="Host" value="a" onChange={() => undefined} options={options} />);
		expect(screen.getAllByRole('tooltip')).toHaveLength(1);
		expect(screen.getByRole('tooltip')).toHaveTextContent('What alpha does');
	});

	it('describes the option with the tooltip text', () => {
		render(<RadioGroup label="Host" value="a" onChange={() => undefined} options={options} />);
		const describedBy = screen.getByRole('radio', { name: 'Alpha' }).closest('label')?.getAttribute('aria-describedby');
		expect(describedBy).toBeTruthy();
		expect(document.getElementById(describedBy ?? '')).toHaveTextContent('What alpha does');
	});

	it('an option without tooltip has none', () => {
		render(<RadioGroup label="Host" value="a" onChange={() => undefined} options={[{ value: 'b', label: 'Beta' }]} />);
		expect(screen.queryByRole('tooltip')).toBeNull();
	});
});
