import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Text } from './Text.js';

describe('Text tone warning', () => {
	it('uses the warning text colour, which is readable on the surface in both themes (theme.test.ts)', () => {
		const { container } = render(<Text text="Check this" tone="warning" />);
		expect(container.firstElementChild).toHaveClass('text-warning-text');
	});
});
