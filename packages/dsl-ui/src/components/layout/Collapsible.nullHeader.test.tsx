import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Collapsible } from './Collapsible.js';

// A page (YAML) never writes `header`: the registry passes `header={null}`, and the title must still show.
describe('Collapsible with a null header', () => {
	it('shows the title when the header is null', () => {
		render(<Collapsible title="Earlier variants" header={null}><p>body</p></Collapsible>);
		expect(screen.getByRole('button', { name: 'Earlier variants' })).toBeInTheDocument();
	});

	it('shows the title of a static row when the header is null', () => {
		render(<Collapsible title="Plain row" header={null} expandable={false}><p>body</p></Collapsible>);
		expect(screen.getByText('Plain row')).toBeInTheDocument();
	});

	it('a real header still replaces the title', () => {
		render(<Collapsible title="Ignored" header={<b>Custom head</b>}><p>body</p></Collapsible>);
		expect(screen.getByRole('button', { name: 'Custom head' })).toBeInTheDocument();
		expect(screen.queryByText('Ignored')).toBeNull();
	});
});
