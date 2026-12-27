import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Text } from './text/Text.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Text wrap preserve', () => {
	it('keeps line breaks and spaces, still wraps and breaks long words', () => {
		const { container } = render(<Text text={'a\n  b'} wrap="preserve" />);
		expect(container.firstElementChild).toHaveClass('whitespace-pre-wrap', 'break-words');
	});

	it('with truncate it is contradictory: reported and truncate wins', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<Text text="x" wrap="preserve" truncate />);
		expect(container.innerHTML).not.toContain('whitespace-pre-wrap');
		expect(error.mock.calls.flat().join(' ')).toContain('wrap "preserve" is ignored');
	});
});
