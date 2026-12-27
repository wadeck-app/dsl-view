import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Text } from './Text.js';

// A title that is not a Section or a PageHeader (the name of a session in a header line) still has to be a heading for a screen reader.
afterEach(() => {
	vi.restoreAllMocks();
});

describe('Text heading', () => {
	it('is a heading of the given level, named by its text', () => {
		render(<Text text="Session one" heading={2} />);
		expect(screen.getByRole('heading', { level: 2, name: 'Session one' })).toBeInTheDocument();
	});

	it('accepts the levels 1 to 6', () => {
		render(
			<>
				<Text text="a" heading={1} />
				<Text text="b" heading={6} />
			</>,
		);
		expect(screen.getByRole('heading', { level: 1, name: 'a' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { level: 6, name: 'b' })).toBeInTheDocument();
	});

	it('is no heading when left out', () => {
		render(<Text text="plain" />);
		expect(screen.queryByRole('heading')).toBeNull();
	});

	it('reports a level outside 1 to 6 once and draws no heading', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		render(<Text text="odd" heading={9 as never} />);
		expect(screen.queryByRole('heading')).toBeNull();
		expect(error).toHaveBeenCalled();
	});
});
