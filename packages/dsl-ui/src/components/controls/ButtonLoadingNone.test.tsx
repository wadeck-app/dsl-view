import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Button } from './_Button.js';
import { LOADING_STYLES } from './buttonLoading.js';

const button = () => screen.getByRole('button');

describe('loadingStyle none', () => {
	it('is one of the styles the registered buttons list', () => {
		expect(LOADING_STYLES).toContain('none');
	});

	it('is busy and cannot be clicked, draws no effect and adds no class: a wrapper draws its own', () => {
		const rest = render(<Button loadingStyle="none">Save</Button>);
		const restTokens = button().className.split(' ');
		rest.unmount();
		render(<Button loading loadingStyle="none">Save</Button>);
		expect(button()).toBeDisabled();
		expect(button()).toHaveAttribute('aria-busy', 'true');
		expect(button().querySelector('svg')).toBeNull();
		expect(button().querySelector('[aria-hidden="true"]')).toBeNull();
		// Only the progress cursor replaces the pointer one.
		const added = button().className.split(' ').filter(token => !restTokens.includes(token));
		expect(added.every(token => token.includes('cursor-progress'))).toBe(true);
	});
});
