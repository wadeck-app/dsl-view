import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Text } from './Text.js';

describe('Text inlineCode', () => {
	it('renders backtick pieces as monospace code when inlineCode is set', () => {
		const { container } = render(<Text text="Run `ls` first" inlineCode />);
		expect(container.querySelector('code')?.textContent).toBe('ls');
	});

	it('keeps backticks as written by default', () => {
		const { container } = render(<Text text="Run `ls` first" />);
		expect(container.querySelector('code')).toBeNull();
		expect(container.textContent).toBe('Run `ls` first');
	});
});
