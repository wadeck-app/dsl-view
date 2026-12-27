import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { dataAttributes } from '@dsl-ui/utils/stack/dataAttributes.js';
import { Badge } from '../labels/Badge.js';
import { Text } from './Text.js';

describe('Text data', () => {
	it('writes each entry as a data-* attribute on the run, values as text', () => {
		const { container } = render(<Text text="job-1" data={{ kind: 'job', count: 3, failed: false }} />);
		const run = container.firstElementChild!;

		expect(run).toHaveAttribute('data-kind', 'job');
		expect(run).toHaveAttribute('data-count', '3');
		expect(run).toHaveAttribute('data-failed', 'false');
	});

	it('writes nothing without data', () => {
		const { container } = render(<Text text="job-1" />);

		expect(container.firstElementChild!.getAttributeNames().filter(name => name.startsWith('data-'))).toEqual([]);
	});

	it('stays on the run with children', () => {
		const { container } = render(
			<Text text="Could not reach " data={{ part: 'lead' }}>
				<Text text="machine-1" mono data={{ part: 'child' }} />
			</Text>,
		);
		const [outer, inner] = [container.firstElementChild!, container.querySelector('span span')!];

		expect(outer).toHaveAttribute('data-part', 'lead');
		expect(inner).toHaveAttribute('data-part', 'child');
	});

	it('stays on the run with live', () => {
		render(<Text text="Refreshed" live data={{ id: 'status-line' }} />);

		expect(screen.getByRole('status')).toHaveAttribute('data-id', 'status-line');
	});

	it('stays on the run with truncate', () => {
		const { container } = render(<Text text="a-very-long-identifier" truncate maxWidth="4xs" data={{ id: 'cell' }} />);

		expect(container.querySelector('.truncate')).toHaveAttribute('data-id', 'cell');
	});
});

// One implementation behind Text and Badge: the same data gives the same attributes.
describe('dataAttributes', () => {
	it('prefixes every key and stringifies every value', () => {
		expect(dataAttributes({ kind: 'host', n: 2, on: true })).toEqual({ 'data-kind': 'host', 'data-n': '2', 'data-on': 'true' });
	});

	it('is empty without data', () => {
		expect(dataAttributes(undefined)).toEqual({});
	});

	it('gives Badge and Text the same attributes', () => {
		const data = { kind: 'host', n: 2 };
		const badge = render(<Badge label="b" data={data} />).container.firstElementChild!;
		const text = render(<Text text="t" data={data} />).container.firstElementChild!;

		expect(badge).toHaveAttribute('data-kind', 'host');
		expect(text).toHaveAttribute('data-kind', 'host');
		expect(badge).toHaveAttribute('data-n', '2');
		expect(text).toHaveAttribute('data-n', '2');
	});
});
