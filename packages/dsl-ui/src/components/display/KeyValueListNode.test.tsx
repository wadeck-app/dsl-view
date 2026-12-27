import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { KeyValueList } from './text/KeyValueList.js';

describe('KeyValueList node', () => {
	it('shows a component as the value, with the text value left out', () => {
		render(<KeyValueList items={[{ label: 'Started', node: <time dateTime="2026-10-24">24 Oct</time> }]} />);
		const value = screen.getByText('24 Oct').closest('dd') as HTMLElement;
		expect(within(value).getByText('24 Oct').tagName).toBe('TIME');
		expect(screen.getByText('Started')).toBeInTheDocument();
	});

	it('a node wins over a text value given with it', () => {
		render(<KeyValueList items={[{ label: 'A', value: 'plain', node: <b>rich</b> }]} />);
		expect(screen.getByText('rich')).toBeInTheDocument();
		expect(screen.queryByText('plain')).toBeNull();
	});

	it('an item with neither value nor node is still dropped', () => {
		render(<KeyValueList items={[{ label: 'Kept', value: 'x' }, { label: 'Dropped' } as never]} />);
		expect(screen.getByText('Kept')).toBeInTheDocument();
		expect(screen.queryByText('Dropped')).toBeNull();
	});
});
