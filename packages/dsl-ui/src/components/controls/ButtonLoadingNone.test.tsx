import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './buttons/_Button.js';
import { LOADING_STYLES } from './buttons/buttonLoading.js';

const button = () => screen.getByRole('button');

describe('loadingStyle none', () => {
	it('is one of the styles the registered buttons list', () => {
		expect(LOADING_STYLES).toContain('none');
	});

	it('is busy and cannot be clicked, draws no effect and adds no class: a wrapper draws its own', () => {
		render(<Button loading loadingStyle="none">Save</Button>);
		expect(button()).toBeDisabled();
		expect(button()).toHaveAttribute('aria-busy', 'true');
		expect(button().querySelector('svg')).toBeNull();
		expect(button().querySelector('[aria-hidden="true"]')).toBeNull();
		// The cursor stays the pointer of the button at rest.
		expect(button().className).not.toContain('cursor-progress');
		expect(button().className).not.toContain('cursor-not-allowed');
	});
});
